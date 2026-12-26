/**
 * What was understood of a pasted text, against the text itself. Every piece of
 * it is on the card whole, or it is a label or a frame, or it stands in the
 * list of what is on no line. How the text was read plays no part here: this
 * only looks at where each part is said to stand, and at what stands around it.
 */
import { SERVICES, accountIn, servicesIn } from '../lines/handles';
import {
  directIn,
  isExtension,
  kindsIn,
  kindsListed,
  labelBefore,
  startOfDigits,
  type PhoneField,
} from '../lines/phone';
import { isForAll, saysKind } from '../lines/phone-words';
import type { Piece, Reading, Span } from '../signature';
import { closed, isSign } from '../signature/cut';
import { isSite } from '../signature/kinds';
import { announced, isLabelOfFact } from '../signature/labels';
import { kindsLed } from '../signature/leads';
import { isPartOf } from '../signature/names';
import { clean, fold, isJapanese } from '../text';
import type { Part } from '../types';

/** A vowel that stands above or below its letter is a part of the word, and what makes a sign colourful is not. */
const LETTERS = /[\p{L}\p{N}]|(?![\uFE00-\uFE0F\u20E3])\p{M}/u;
/** ﾟ･*:.｡. .｡.:*･ﾟ: these letters are only an ornament where they stand alone. */
const ORNAMENT = /(?<!\p{L})[ﾞﾟ゛゜]/gu;
/** What holds one word together. A link has more of them. */
const INSIDE = /[\p{L}\p{M}\p{N}.+_'’&=%@~#-]/u;
const INSIDE_LINK = /[\p{L}\p{M}\p{N}.+_'’&=%@~#/:?-]/u;
const BRACKETS = ['()', '（）', '[]', '【】', '「」', '『』', '〔〕'];

const plain = (text: string): string => fold(clean(text));
const solid = (text: string): string => plain(text).replace(/ /g, '');
const digits = (text: string): string => text.replace(/\D/g, '');
const wordsOf = (text: string): string[] =>
  plain(text)
    .split(' ')
    .filter((word) => LETTERS.test(word));

// ---- labels

/** Whether a word only says what stands beside it: 氏名, TEL, 本社. */
const isLabel = (word: string): boolean => {
  const bare = plain(word).replace(/[.:]+$/, '');
  return !!announced(bare) || isLabelOfFact(bare) || isSite(bare) === 'only';
};
/** Nothing but labels, one after the other, also in letters set apart. */
function isOnlyLabels(words: readonly string[]): boolean {
  if (!words.length) return true;
  return words.some((_, i) => {
    const [first, rest] = [words.slice(0, i + 1), words.slice(i + 1)];
    return (isLabel(first.join(' ')) || (i > 0 && isLabel(first.join('')))) && isOnlyLabels(rest);
  });
}
/** TEL03-…, 電話03-…, メールsato@…, web:example.jp: a label needs no space in front of what is clearly no more of it. */
const isLabelOn = (word: string, next: string): boolean =>
  isLabel(fold(word).replace(/(?:[-=…‥~〜_/]|[.･]{2,})+$/, '')) &&
  (/^[\d+(〒]/.test(fold(next)) ||
    /[:=…‥~〜_/]$|[.･]{2}$/.test(fold(word)) ||
    (isJapanese(word) && !isJapanese(next[0])));

// ---- one piece

interface Place {
  part: Part;
  span: Span;
  piece: string;
  /** The rest of its line, on both sides, without the words of another number. */
  front: string;
  back: string;
  value: string;
}

/** F A X, 電　話: letters set apart are one word. */
const joined = (text: string): string =>
  text.replace(/(?<!\p{L})\p{L}(?: +\p{L})+(?!\p{L})/gu, (word) => word.replace(/ /g, ''));

/** The number that is meant, what it is called, and the remark in front of it. */
function numberOf({ front, piece, back }: Place) {
  const typed = plain(piece);
  if (isExtension(typed)) return { kinds: [], note: undefined, ways: [solid(piece)] };
  const number = typed.slice(startOfDigits(typed));
  // ﾌｧｯｸｽ 03-…: the label is read in the same letters as the number
  const line = plain(front + piece);
  const words = line.slice(0, line.length - number.length);
  const label = labelBefore(words) ?? labelBefore(joined(words));
  // Fax - London: +44 …, Fax - office: +44 …
  const isExplicit = !!label && kindsIn(words.slice(label.from)).length > 0;
  const lead = isExplicit ? [] : kindsLed(/(?:[^\d|]|\d(?!\d))*$/.exec(words)![0]);
  // 携帯 behind the number is what the design says in front of it
  const inside = /\(([^()]*)\)$/.exec(number) ?? [];
  const behind =
    inside[1] ??
    /^ ?(?:\(([^()]*)\)|,? ?([\p{L} ]+?)[ .,;/|]*$)/u.exec(plain(back))?.slice(1).join('') ??
    '';
  const other = behind ? labelBefore(behind) : undefined;
  const isKind = other?.from === 0 && !!other.kinds.length && !other.note;
  // Direct: +44 20 …, the second number of a line, stands there as +44 20 … (Direct)
  const direct = [
    ...(label?.isDirect ? [directIn(words.slice(label.from))] : []),
    ...(isKind && other.isDirect ? [directIn(behind)] : []),
  ][0];
  return {
    kinds: [...(lead.length ? lead : (label?.kinds ?? [])), ...(isKind ? other.kinds : [])],
    note: label?.note,
    /** As it can stand on the card. */
    ways: [number, ...(isKind && inside[0] ? [number.slice(0, -inside[0].length)] : [])]
      .flatMap((way) => [...(direct ? [`${way}(${direct})`] : []), way])
      .map(solid),
  };
}

/** Whether a label puts the number on this line. A phone in somebody's pocket may well be called TEL. */
const isOnLine = (part: PhoneField, kinds: readonly PhoneField[]): boolean =>
  part === 'fax' ? kinds.includes('fax') : !kinds.length || kinds.some((kind) => kind !== 'fax');

/** The words the card has for this piece, in one of the ways it may write it, or nothing. */
function saidOf(place: Place): string | undefined {
  const { part, piece, value, front } = place;
  const [typed, said] = [solid(piece), solid(value)];
  switch (part) {
    case 'tel':
    case 'mobile':
    case 'fax': {
      const { ways, note } = numberOf(place);
      return ways
        .flatMap((way) => (note ? [`${way}(${note})`, way] : [way]))
        .find((way) => (note && !way.includes(note) ? false : said.includes(way)));
    }
    case 'mail':
    case 'url':
      return typed === said ? said : undefined;
    case 'zip':
      return digits(typed) === digits(said) ? said : undefined;
    case 'sns':
      return isSameAccount(front, piece, value) ? said : undefined;
    default: {
      const words = typed.replace(/[/|・,、]+$/, '');
      if (said.includes(words)) return words;
      // Sato, Kenichi and Kenichi Sato
      const [a, b] = [piece, value].map((one) =>
        plain(one).replace(/,/g, ' ').split(' ').filter(Boolean).sort().join(' ')
      );
      if (part !== 'roma' && part !== 'name') return undefined;
      // Nora, signed above Nora Winslow: the line says that, and more
      return a === b ? said : isPartOf(plain(piece), plain(value)) ? '' : undefined;
    }
  }
}

/** Instagram: @mihon, or the address of the same account. */
function isSameAccount(front: string, piece: string, value: string): boolean {
  const [label] = /[^|/、,]*$/.exec(plain(front))!;
  const named = accountIn(`${label.trim()} ${plain(piece)}`.trim()) ?? accountIn(plain(piece));
  if (named) return named.said === plain(value);
  const [, service, handle] = /^(\S+) @(\S+)$/.exec(plain(value)) ?? [];
  const [, ...path] = plain(piece)
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '')
    .split('/');
  return isPageOn(service, piece) && path.pop()?.replace('@', '') === handle;
}
/** instagram.com/mihon is a page on Instagram. */
function isPageOn(service: string | undefined, address: string): boolean {
  const [, , host] = SERVICES.find(([, title]) => title === service) ?? [];
  const [place] = plain(address)
    .replace(/^https?:\/\//i, '')
    .split('/');
  return !!host?.test(place.toLowerCase());
}

// ---- all of them

const PHONES: readonly PhoneField[] = ['tel', 'mobile', 'fax'];
const isPhone = (part: Part): part is PhoneField => PHONES.some((phone) => phone === part);
const labelledIn = (front: string): PhoneField[] => labelBefore(plain(front))?.kinds ?? [];
/** What stands on a card in words. Everything else is a number or an address of some kind. */
const WORDS: readonly Part[] = [
  ...(['company', 'companyEn', 'dept', 'deptEn', 'title', 'titleEn'] as const),
  ...(['name', 'yomi', 'roma'] as const),
];

const blank = (letter: string): string => (isSign(letter) ? ' ' : letter);

/** A piece without the space around it. */
function trimmed(text: string, from: number, to: number): Span {
  const piece = text.slice(from, to);
  return [from + piece.length - piece.trimStart().length, from + piece.trimEnd().length];
}

interface Gone {
  /** Parts that say something else than the text does. */
  wrong: Part[];
  /** Pieces that are on no line, and that nobody mentioned. */
  more: Span[];
}

/** What is wrong with a reading, piece by piece. */
export function compare(text: string, { person, at, rest, asks, numbers }: Reading): Gone {
  // 03-0000-0000（代） 090-0000-0000: the remark is no label of the second number
  const phones = numbers ?? PHONES.flatMap((part) => at[part] ?? []);
  const places = Object.entries(at).flatMap(([part, spans]) =>
    spans.map((span): Place => {
      const [start, end] = span;
      const [lineStart, lineEnd] = [
        text.lastIndexOf('\n', start - 1) + 1,
        `${text}\n`.indexOf('\n', end),
      ];
      const before = phones.map(([, to]) => to).filter((to) => to <= start);
      const after = phones.map(([from]) => from).filter((from) => from >= end && from < lineEnd);
      const front = text.slice(Math.max(lineStart, ...before), start);
      const behind = text.slice(end, Math.min(lineEnd, ...after));
      // 03-… Fax London: 03-…: words right in front of a number are its own
      const back = after.length ? behind.replace(/[\p{L}\p{M}\p{N} .:-]+$/u, '') : behind;
      const value = person[part as Part] ?? '';
      return { part: part as Part, span, front, back, piece: text.slice(...span), value };
    })
  );
  const spans = [...places.map(({ span }) => span), ...rest.map((piece) => piece.at)];

  /** Letters right beside a piece that nothing else says: then it is only a part of a word. */
  const isTorn = ({ part, span: [from, to], piece }: Place): boolean => {
    const isTaken = (i: number) =>
      spans.some(([start, end]) => i >= start && i < end && (end <= from || start >= to));
    const inside = part === 'url' || part === 'sns' ? INSIDE_LINK : INSIDE;
    const reach = (i: number, step: 1 | -1) => {
      let end = i;
      while (text[end] !== undefined && !isTaken(end) && inside.test(text[end])) end += step;
      return end;
    };
    const [start, end] = [reach(from - 1, -1) + 1, reach(to, 1)];
    const [before, after] = [text.slice(start, from), text.slice(to, end)];
    if (LETTERS.test(before) && !isLabelOn(before, piece)) return true;
    if (LETTERS.test(after) && !(isTaken(end) && isLabelOn(after, text.slice(end)))) return true;
    if (/\+$/.test(fold(before))) return true;
    // Mihon Ltd. without its dot
    if (after.startsWith('.') && !/^(?:mail|url|sns)$/.test(part)) return true;
    // ○○大学 without its first ○
    if (piece && [text[from - 1] === piece[0], text[to] === piece.at(-1)].includes(true))
      return true;
    return BRACKETS.some(([open, close]) => {
      const [opened, closed] = [open, close].map((sign) => piece.split(sign).length);
      return (
        (closed > opened && text[from - 1] === open) || (opened > closed && text[to] === close)
      );
    });
  };
  /** TEL/FAX: 03-… / 03-…: the numbers right behind this one, with nothing but signs between. */
  const nextTo = (place: Place): Place[] => {
    const next = places
      .filter(({ part, span }) => isPhone(part) && span[0] >= place.span[1])
      .sort((a, b) => a.span[0] - b.span[0])[0];
    if (!next || /[\p{L}\p{N}\n]/u.test(text.slice(place.span[1], next.span[0]))) return [];
    return [next, ...nextTo(next)];
  };
  const isAnswered = (piece: string, part: Part) =>
    asks.some(({ about, chosen }) => about === clean(piece) && chosen === part);

  const wrong = new Set<Part>();
  const more: Span[] = [];
  for (const place of places) {
    const { part, piece, span } = place;
    if (isTorn(place) || saidOf(place) === undefined) wrong.add(part);
    if (!isPhone(part)) continue;
    // 代表（24時間）：03-…: the card says 代表, and nothing of the hours
    for (const { index, 0: aside, 1: words } of piece.matchAll(/[(（]([^()（）]+)[)）]/gu)) {
      const isInFront = digits(piece.slice(index + aside.length)).length > 5;
      const isSaid = saysKind(plain(words)) || solid(place.value).includes(solid(words));
      if (isInFront && !isSaid && LETTERS.test(words))
        more.push(trimmed(text, span[0] + index + 1, span[0] + index + 1 + words.length));
    }
    const { kinds } = numberOf(place);
    // TEL/携帯/FAX: 03-… / 090-… / 03-…: one word for each
    const leads = places.filter(
      (one) => isPhone(one.part) && nextTo(one).some((next) => next.span === span)
    );
    const led = leads.flatMap(({ front }) => [...kindsListed(plain(front)), ...labelledIn(front)]);
    if (!isOnLine(part, kinds.length ? kinds : led) && !isAnswered(piece, part)) wrong.add(part);
    // TEL/FAX is one number on two lines, or two numbers
    const lines = [
      ...places.filter((other) => other.span[0] < span[1] && span[0] < other.span[1]),
      ...nextTo(place),
    ];
    const isMissing = (kind: 'tel' | 'fax') =>
      kinds.includes(kind) && !lines.some((other) => (other.part === 'fax') === (kind === 'fax'));
    const isListed = rest.some(({ at: [from, to] }) => from <= span[0] && to >= span[1]);
    if (!isListed && (isMissing('tel') || isMissing('fax'))) more.push(span);
  }

  // and nothing on a line that the text doesn't say there
  for (const part of Object.keys(at) as Part[]) {
    const others = places
      .filter((place) => place.part === part)
      .reduce((left, place) => left.replace(saidOf(place) ?? '', ''), solid(person[part] ?? ''));
    if (LETTERS.test(others)) wrong.add(part);
  }

  /** A label stands in front of what it announces: Studio before a name is a part of that name. */
  const isInPlace = (label: string, to: number): boolean => {
    const next = places
      .filter(({ span: [from] }) => from >= to && !text.slice(to, from).includes('\n'))
      .sort((a, b) => a.span[0] - b.span[0])[0];
    if (!next || !WORDS.includes(next.part)) return true;
    const isColon = /^ ?:/.test(fold(text.slice(to, to + 2)));
    return [plain(label), solid(label), ...wordsOf(label)].some((word) => {
      const known = announced(word.replace(/[.:]+$/, ''));
      // Designer at Mihon Ltd.
      return !!known && (!known.needsColon || isColon || word === 'at');
    });
  };
  /** Büro: +49 …, +1 206 … direct: beside a number, and only there, it says which one it is. */
  const isOfNumber = (start: number, end: number): boolean => {
    const isNext = (from: number, to: number) => !/[\p{L}\p{N}\n]/u.test(text.slice(from, to));
    // 代表 and 直通 are words that stay with the number
    const isLabel = (typed: string) => {
      const label = labelBefore(plain(typed).replace(/^[ ,([]*(?:[-–—] )?| [-–—]$/g, ''));
      return label?.from === 0 && !label.note;
    };
    return places.some(
      ({ part, span: [from, to] }) =>
        /^(?:tel|mobile|fax)$/.test(part) &&
        ((from >= end && isNext(end, from) && isLabel(text.slice(start, from))) ||
          (to <= start && isNext(to, start) && isLabel(text.slice(start, end))))
    );
  };
  const isBetween = (from: number, to: number) =>
    from <= to && !/[\p{L}\p{N}\n]/u.test(text.slice(from, to));
  /** Instagram @mihon names the service, and so does the address of a page there. */
  const isNamed = (service: string): boolean =>
    plain(person.sns ?? '')
      .split(' ')
      .includes(service) ||
    places.some(({ part, piece }) => /^(?:url|sns)$/.test(part) && isPageOn(service, piece)) ||
    rest.some((piece) => isPageOn(service, text.slice(...piece.at)));
  /**
   * TEL for 電話 is the same on the card. A service has to be named there, and
   * what stands behind a fact is a remark of its own.
   */
  const isOnCard = (label: string, from: number, to: number): boolean => {
    // オンラインショップ https://example.jp: the page itself says what it is
    const isLead = places.some(({ part, span: [next] }) => part === 'url' && isBetween(to, next));
    if (!isLead && servicesIn(label).some((service) => !isNamed(service))) return false;
    if (isForAll(plain(label))) return false;
    // a number reaches as far as the words that speak of it
    const reach = phones.find(([start, end]) => start <= from && to <= end);
    const behind = places.find(({ span: [start, end] }) =>
      reach ? start >= reach[0] && end <= from : isBetween(end, from)
    );
    if (!behind) return true;
    const isInBrackets =
      /[(（[［]\s*$/.test(text.slice(behind.span[1], from)) && /^\s*[)）\]］]/.test(text.slice(to));
    // TEL/FAX 03-…, with an address in front of it
    const isInFront = spans.some(([next]) => {
      const between = next < to ? '\n' : text.slice(to, next);
      return !between.includes('\n') && isOnlyLabels(wordsOf([...between].map(blank).join('')));
    });
    if (isInFront && !(reach || isInBrackets)) return true;
    return (
      solid(behind.value).includes(solid(label)) || (isPhone(behind.part) && saysKind(plain(label)))
    );
  };
  // Instagram / Threads @mihon: one of the two is on the card
  for (const { part, piece, span } of places)
    if (part === 'sns')
      for (const { index, 0: word } of piece.matchAll(/(?<![@＠].*)[^/・･(（)）|:：@＠]+/gu))
        if (servicesIn(word).some((service) => !isNamed(service)))
          more.push(trimmed(text, span[0] + index, span[0] + index + word.length));
  const seen = new Uint8Array(text.length);
  for (const span of spans) seen.fill(1, ...span);
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    const isOver = i === text.length || !!seen[i] || text[i] === '\n' || isSign(text[i]);
    if (!isOver) continue;
    const piece = text.slice(start, i);
    const isLabelled =
      (isOnlyLabels(wordsOf(piece)) && isInPlace(piece, i)) || isOfNumber(start, i);
    // 携帯（1）
    const isCounter = /^ ?[1-9①-⑨❶-❾] ?$/.test(fold(piece)) && /[(（]$/.test(text.slice(0, start));
    const isEmpty = !LETTERS.test(piece.replace(ORNAMENT, ''));
    if (!isEmpty && !isCounter && !(isLabelled && isOnCard(piece, start, i)))
      more.push(trimmed(text, start, i));
    start = i + 1;
  }
  return { wrong: [...wrong], more };
}

/**
 * The reading as far as it is true. A part that says something else than the
 * text comes off the card, and whatever is on no line then stands in the list:
 * a fact is on the card whole or not at all, and nothing is gone without a word.
 */
export function onlyWhole(text: string, read: Reading): Reading {
  const [person, at] = [{ ...read.person }, { ...read.at }];
  let gone = compare(text, read);
  while (gone.wrong.length) {
    for (const part of gone.wrong) {
      delete person[part];
      delete at[part];
    }
    gone = compare(text, { ...read, person, at });
  }
  return { ...read, person, at, rest: withMore(text, { ...read, at }, gone.more) };
}

/** What nobody mentioned goes into the list as well. Facebook：みほん工房 is one thing there, two numbers are two. */
function withMore(
  text: string,
  { rest, asks, at: shown }: Reading,
  more: readonly Span[]
): Piece[] {
  const isAsked = (piece: Piece) => asks.some(({ about }) => about === clean(piece.text));
  /** 携帯：080-…（秋山）: beside a number of the other person, and nothing else, it is about them as well. */
  const isAboutOthers = ([from, to]: Span): boolean => {
    const [start, end] = [text.lastIndexOf('\n', from - 1) + 1, `${text}\n`.indexOf('\n', to)];
    const isHere = ([other]: Span) => other >= start && other < end;
    const here = rest.filter(({ at }) => isHere(at));
    const isShown = Object.values(shown).some((spans) => spans.some(isHere));
    return !isShown && here.length > 0 && here.every(({ isOthers }) => isOthers);
  };
  const added = new Set(
    more.map(
      (at): Piece => ({ text: text.slice(...at), at, ...(isAboutOthers(at) && { isOthers: true }) })
    )
  );
  const all: Piece[] = [];
  for (const piece of [...rest, ...added].sort((a, b) => a.at[0] - b.at[0])) {
    const last = all.at(-1);
    const isBeside = !!last && !/[\p{L}\p{N}\n]/u.test(text.slice(last.at[1], piece.at[0]));
    const isLabelled =
      isBeside && [last, piece].some((one) => added.has(one) && isOnlyLabels(wordsOf(one.text)));
    if (isLabelled && !isAsked(last) && !isAsked(piece)) {
      const at = closed(text, [last.at[0], Math.max(last.at[1], piece.at[1])]);
      const isOthers = last.isOthers && piece.isOthers;
      const one: Piece = { text: text.slice(...at), at, ...(isOthers && { isOthers }) };
      if (added.has(last) && added.has(piece)) added.add(one);
      all.splice(-1, 1, one);
    } else all.push(piece);
  }
  return all;
}
