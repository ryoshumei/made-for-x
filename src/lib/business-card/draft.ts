/**
 * What somebody pasted, and what they said and corrected afterwards.
 *
 * The pasted text is never rewritten. A correction remembers what it replaced
 * and holds as long as the text still says that; once the text is changed in
 * this place, the text has the last word.
 *
 * Facts change on both sides of the card (./drafts/facts), words on the side
 * they are written for, and then the other side is a question (./drafts/pairs).
 */
import { agree, agreeOn, outOfDate } from './drafts/pairs';
import {
  correctAccounts,
  correctAddress,
  correctEnglishAddress,
  correctPhone,
  type Correction,
} from './drafts/facts';
import {
  BOTH,
  EMPTY,
  fieldOf,
  hide,
  isFact,
  keyTo,
  partOf,
  subjectOf,
  type Draft,
  type Input,
  type Resolved,
} from './drafts/state';
import { understand } from './lines';
import { readName } from './lines/name';
import { sealOf } from './lines/seal';
import type { PostalSlice } from './postal/slices';
import { onlyWhole } from './proofs/pasted';
import {
  isInChinese,
  readSignature,
  type Choice,
  type Piece,
  type Reading,
  type Span,
} from './signature';
import { familyIn } from './signature/names';
import { clean, isJapanese } from './text';
import type { Field, Part, Person, Side } from './types';

export {
  EMPTY,
  hasOwnEnglish,
  hide,
  isSure,
  keyTo,
  partOf,
  reachOf,
  show,
  type Draft,
  type Input,
  type Reach,
  type Resolved,
} from './drafts/state';

/** Parts of which a card has only one. More of any other are joined. */
const isSingle = (part: Part): boolean => /^(?:name|yomi|roma|zip)$/.test(part);
const join = (part: Part, before: string, piece: string): string =>
  before + (isFact(part) ? ' / ' : ' ') + piece;

/** One correction asks for the same text several times, before and after it. */
const readings = new Map<string, Reading>();
function readingOf({ text, answers }: Draft): Reading {
  const key = JSON.stringify([text, answers]);
  const known = readings.get(key);
  if (known) return known;
  if (readings.size > 3) readings.delete(readings.keys().next().value!);
  const reading = onlyWhole(text, readSignature(text, answers));
  readings.set(key, reading);
  return reading;
}

type Said = Omit<Resolved, 'wording'>;

const without = <T extends object>(all: T, key: keyof T): T => {
  const others = { ...all };
  delete others[key];
  return others;
};

/** What the text says, with the pieces the person placed in it. */
function read(draft: Draft): Said {
  const { text, placed } = draft;
  const reading = readingOf(draft);
  const [person, at] = [{ ...reading.person }, { ...reading.at }];
  const spare: Span[] = [];
  const rest = reading.rest.filter((piece) => {
    const part = Object.hasOwn(placed, piece.text) ? placed[piece.text] : undefined;
    if (!part) return true;
    const before = person[part];
    if (before && isSingle(part)) spare.push(...(at[part] ?? []));
    const isMore = before && !isSingle(part);
    person[part] = isMore ? join(part, before, piece.text) : piece.text;
    at[part] = [...(isMore ? (at[part] ?? []) : []), piece.at];
    return false;
  });
  const asks = reading.asks.filter(({ about }) => !about || !Object.hasOwn(placed, about));
  return { person, at, corrected: [], rest: withMore(text, rest, offCard(at, spare)), asks };
}

/** Of places in the text whose line says something else now: those that no other part shows. */
const offCard = (at: Reading['at'], spans: readonly Span[]): Span[] =>
  spans.filter(
    ([from]) =>
      !Object.values(at).some((shown) => shown.some(([start, end]) => from >= start && from < end))
  );
const withMore = (text: string, rest: readonly Piece[], spans: readonly Span[]): Piece[] =>
  [...rest, ...spans.map((at) => ({ text: text.slice(...at), at }))].sort(
    (a, b) => a.at[0] - b.at[0]
  );

/** What the seal shows of a name by itself. */
const onSeal = ({ name, roma, yomi, family }: Person): string =>
  name || roma ? sealOf(readName(name || roma!, roma, yomi, family)).front : '';

/** What the text and the corrections say together. */
function say(draft: Draft): Said {
  const said = read(draft);
  const { person, at } = said;
  const [corrected, gone]: Span[][] = [[], []];
  for (const [key, { from, to }] of Object.entries(draft.fixes)) {
    const part = key as Part;
    if (part === 'seal' || from !== (person[part] ?? '')) continue;
    if (to) person[part] = to;
    else delete person[part];
    (to ? corrected : gone).push(...(at[part] ?? []));
    delete at[part];
  }
  if (draft.country) person.country = draft.country;
  const family = familyIn(person.name ?? '', isInChinese(draft.text));
  if (family) person.family = family;
  // what somebody wrote on the seal stays as long as the name would show the same there
  const { seal } = draft.fixes;
  if (seal && seal.from === onSeal(person)) person.seal = seal.to;
  const rest = withMore(draft.text, said.rest, offCard(at, gone));
  return { ...said, corrected: offCard(at, corrected), rest };
}

/** A question about the text is no question any more when its line was corrected by hand. */
function isOpen({ kind, about, options }: Choice, { fixes }: Draft, { person }: Said): boolean {
  const isTyped = (...parts: Part[]) =>
    parts.some((part) => !!fixes[part]?.to && fixes[part].to === person[part]);
  const isFixed = (said?: string) =>
    Object.values(fixes).some(({ from, to }) => from === said && to !== from);
  if (kind === 'name') return !isTyped('name', 'roma');
  if (kind === 'place') return !isTyped('addr', 'addrEn');
  if (kind === 'what') return !isFixed(about);
  if (kind === 'whole') return !options.some(isFixed);
  return true;
}

/** What the card says: the text, the answers and the corrections that still hold. */
export function resolve(draft: Draft): Resolved {
  const said = say(draft);
  const { person } = said;
  const old = outOfDate(person, draft.agreed);
  const edits = Object.entries(draft.own)
    .filter(([field, own]) => own.of === person[field as Part])
    .map(([field, own]) => [field, own.to]);
  return {
    ...said,
    person: { ...person, ...(old.length && { old }) },
    asks: said.asks.filter((ask) => isOpen(ask, draft, said)),
    wording: {
      front: { hide: draft.hidden.front },
      back: { hide: draft.hidden.back, edits: Object.fromEntries(edits) },
    },
  };
}

/**
 * What to put into the fields that correct a line. The Japanese address has two,
 * and so has a line without English that its reading or its postcode would bring.
 * `parts` are the fields that are open already.
 */
export function inputsOf(
  draft: Draft,
  side: Side,
  field: Field,
  postal?: PostalSlice | null,
  parts?: readonly Part[]
): Input[] {
  const { person, wording } = resolve(draft);
  const own = partOf(person, side, field);
  if (field === 'seal') return [{ part: field, text: person.seal ?? onSeal(person) }];
  if (side === 'front')
    return (parts ?? (field === 'addr' ? (['zip', 'addr'] as const) : [own])).map((part) => ({
      part,
      text: person[part] ?? '',
    }));
  const lines = understand(person, postal);
  const text = wording.back.edits?.[field] ?? lines[field]?.back ?? '';
  const key = text ? undefined : keyTo(person, lines, field);
  return (parts ?? (key ? [key, own] : [own])).map((part) => ({
    part,
    text: part === 'yomi' || part === 'zip' ? (person[part] ?? '') : text,
  }));
}

// ---- what a person does

/** After every step: which halves of the card go together now. */
const settle = (before: Draft, now: Draft, isTyped = false): Draft => ({
  ...now,
  agreed: agree(before.agreed, say(before).person, say(now).person, isTyped),
});

/** The text was typed or pasted. When nothing is left of the old one, neither are its corrections. */
export function retype(draft: Draft, text: string): Draft {
  const linesOf = (s: string) =>
    s
      .split('\n')
      .map((line) => clean(line))
      .filter(Boolean);
  const before = new Set(linesOf(draft.text));
  const isOther = before.size > 0 && !linesOf(text).some((line) => before.has(line));
  return settle(isOther ? EMPTY : draft, { ...(isOther ? EMPTY : draft), text }, true);
}

/** Put a piece that is on no line into one. */
export function place(draft: Draft, piece: string, part: Part): Draft {
  const fix = draft.fixes[part];
  // a number that was taken off the card comes back
  if (fix && !fix.to && clean(fix.from) === clean(piece))
    return settle(draft, { ...draft, fixes: without(draft.fixes, part) });
  const isInText = readingOf(draft).rest.some(({ text }) => text === piece);
  if (isInText) return settle(draft, { ...draft, placed: { ...draft.placed, [piece]: part } });
  const before = say(draft).person[part];
  return change(
    draft,
    'front',
    part,
    before && !isSingle(part) ? join(part, before, piece) : piece
  );
}

/** One of the answers to a question about the text. */
export function answer(draft: Draft, choice: Choice, option: string): Draft {
  const { answers } = draft;
  const { kind, about = '', line, options } = choice;
  const next = {
    ...answers,
    ...(kind === 'what'
      ? { what: { ...answers.what, [about]: option } }
      : kind === 'whole'
        ? { whole: { ...answers.whole, [about]: { line, piece: options[0], chosen: option } } }
        : { [kind]: option }),
  };
  return settle(draft, { ...draft, answers: next as Draft['answers'] });
}

/**
 * The same name in letters that can be printed, its reading or its Latin
 * spelling. It is no other name, so nothing about the other side is asked.
 */
export function respell(draft: Draft, part: 'yomi' | 'roma'): Draft {
  const to = say(draft).person[part];
  if (!to) return draft;
  const next = set(draft, 'name', to);
  // the reading above itself would say it twice
  const shown = part === 'yomi' ? hide(next, 'front', 'yomi') : next;
  return { ...shown, agreed: agreeOn(draft.agreed, say(shown).person, 'front', 'name') };
}

/** The country of the numbers that don't say it. */
export const locate = (draft: Draft, country: string): Draft => ({ ...draft, country });

/**
 * The line is right as it stands: it goes with the other side again, a guess in
 * English becomes the person's own words, a question about it is answered.
 */
export function confirm(
  draft: Draft,
  side: Side,
  field: Field,
  postal?: PostalSlice | null
): Draft {
  const { person } = resolve(draft);
  const line = understand(person, postal)[field];
  if (line?.old === side) return { ...draft, agreed: agreeOn(draft.agreed, person, side, field) };
  if (side === 'back' && line?.guessed && line.back) {
    const part = partOf(person, side, field);
    if (part === field) return withOwn(draft, { field, of: person[part]!, to: line.back });
    return settle(draft, set(draft, part, line.back));
  }
  return { ...draft, sure: { ...draft.sure, [field]: subjectOf(line) } };
}

/**
 * A line was corrected on one side. `draft` is how things stood before the
 * person began to type, so that half a number on the way changes nothing else.
 */
export function change(
  draft: Draft,
  side: Side,
  part: Part,
  typed: string,
  postal?: PostalSlice | null
): Draft {
  const to = clean(typed);
  // a reading given for the sake of the English doesn't have to stand on the front
  if (part === 'yomi' && side === 'back') {
    const next = set(draft, part, to);
    return settle(draft, to && !say(draft).person.yomi ? hide(next, 'front', part) : next);
  }
  if (part === 'seal') return engrave(draft, to);
  if (!to && isFact(part)) return withOwn(set(draft, part, ''), { field: part as Field, of: '' });
  if (!to && part !== 'zip') return hide(draft, side, fieldOf(part));
  const { person } = resolve(draft);
  const { parts, own } = correct(person, side, part, to, postal);
  const next = Object.entries(parts).reduce(
    (now, [one, text]) => set(now, one as Part, text),
    own ? withOwn(draft, own) : draft
  );
  return settle(draft, next);
}

/** Which parts of the person a corrected line comes to. */
function correct(
  person: Person,
  side: Side,
  part: Part,
  to: string,
  postal?: PostalSlice | null
): Correction {
  if (side === 'back') {
    if (part === 'tel' || part === 'mobile' || part === 'fax')
      return correctPhone(person, part, to);
    if (part === 'sns') return correctAccounts(person, to);
    // on the back an address and its code are one text
    if (part === 'addr') return { parts: { zip: '', addr: to } };
    if (part === 'addrEn') {
      const before = understand(person, postal).addr?.back ?? '';
      return correctEnglishAddress(person, before, to);
    }
  }
  if (part === 'zip' || part === 'addr') return correctAddress(person, part, to);
  const [japanese, english] = BOTH[fieldOf(part)] ?? [];
  const twin = part === japanese ? english : japanese;
  // Japanese typed over a name that was there in English only: now there are both
  if (part === english && side === 'front' && isJapanese(to)) return { parts: { [twin!]: to } };
  // a signature in English only: both sides say the same, and go on doing so
  const isShared = !!twin && !!person[part] && person[twin] === person[part] && !isJapanese(to);
  return { parts: { [part]: to, ...(isShared && { [twin]: to }) } };
}

/** Correct one part and nothing else. */
function set(draft: Draft, part: Part, to: string): Draft {
  const from = read(draft).person[part] ?? '';
  const others = without(draft.fixes, part);
  return { ...draft, fixes: from === to ? others : { ...others, [part]: { from, to } } };
}

/** The seal says this on both sides. With nothing on it, it shows the name again. */
function engrave(draft: Draft, to: string): Draft {
  const from = onSeal(say(draft).person);
  const others = without(draft.fixes, 'seal');
  const isOwn = !!to && to !== from;
  return { ...draft, fixes: isOwn ? { ...others, seal: { from, to } } : others };
}

/** The back has words of its own for this line, or no longer. */
function withOwn(draft: Draft, { field, of, to }: NonNullable<Correction['own']>): Draft {
  const others = without(draft.own, field);
  return { ...draft, own: to === undefined ? others : { ...others, [field]: { of, to } } };
}
