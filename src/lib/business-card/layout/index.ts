import { CHAINS, type FaceId } from '../fonts/faces';
import { leastSize } from '../fonts/fine';
import type { Faces, Fonts, Request } from '../fonts/store';
import { BLACK, INKS, OWN_INK, WHITE, isPale, type InkId } from '../inks';
import { understand, type Lines } from '../lines';
import { MOST_ON_A_SEAL } from '../lines/seal';
import type { PostalSlice } from '../postal/slices';
import { differences } from '../proof';
import { codeOf, makeQr } from '../qr';
import type { Char } from '../text';
import { PT } from '../typeset';
import type { Card, Field, Person, Problem, Side, StyleId } from '../types';
import { STEPS, Sheet, TypeCase, labelsOf, type Step } from './sheet';
import { STYLES, sealSize, type Style } from './styles';
import { FIELDS, wordsOf, type Said, type Wording, type Words } from './words';

export interface CardOptions extends Wording {
  style: StyleId;
  side: Side;
  /** Leave out for the style's own colour. */
  ink?: InkId;
  qr?: boolean;
  /** Japan Post's list around the postcode. With it the back has the address in English. */
  postal?: PostalSlice | null;
  /** What was hidden or rewritten on the other side: some designs match it. */
  other?: Wording;
}

/** What to leave out first when a card says too much. */
const DROP_FIRST: readonly Field[] = [
  ...(['fax', 'url', 'addr', 'yomi', 'mobile', 'tel'] as const),
  ...(['sns', 'dept', 'title', 'company', 'mail', 'name'] as const),
];
/** Longer than any line that fits on a card. Laying one out would take seconds. */
const LONGEST = 200;

/** The styles that suit someone: vertical type makes no sense without Japanese. */
export function stylesFor(person: Person): StyleId[] {
  const { latin } = wordsOf(understand(person), 'front');
  return (Object.keys(STYLES) as StyleId[]).filter((id) => !(STYLES[id].upright && latin));
}

/** The typefaces a style is set in, as long as they have every letter. */
export function facesOf(id: StyleId): FaceId[] {
  const roles = ['text' as const, ...Object.values(STYLES[id].roles(false))];
  return [...new Set(roles.flatMap((role) => [CHAINS[role].latin[0], CHAINS[role].cjk[0]]))];
}

/** What is needed before the first line is placed. Some designs look at the other side as well. */
const prepareAll = (lines: Lines, options: CardOptions, fonts: Fonts) =>
  Promise.all([
    prepare(lines, options.side, options, options, fonts),
    STYLES[options.style].matches
      ? prepare(
          lines,
          options.side === 'front' ? 'back' : 'front',
          options.other ?? {},
          options,
          fonts
        )
      : undefined,
  ]);

/** Load the letters of what was typed. They are known before the list of postcodes is there. */
export async function lettersFor(person: Person, options: CardOptions, fonts: Fonts) {
  await prepareAll(understand(person, options.postal), options, fonts);
}

/** Lay out one side of a card. Loads the letters it needs the first time they appear. */
export async function makeCard(person: Person, options: CardOptions, fonts: Fonts): Promise<Card> {
  const { style: id, side } = options;
  const lines = understand(person, options.postal);
  const [mine, theirs] = await prepareAll(lines, options, fonts);
  const { said, tooLong, faces } = mine;

  const edge = theirs && commonEdge(mine, theirs);
  const sheet = mine.attempt([], edge);
  const fields = FIELDS.filter((f) => sheet.bad.has(f) || tooLong.includes(f));
  const problems: Problem[] = [];
  if (fields.length) {
    // best what also keeps the colour of both sides at one height
    const drop =
      (theirs && leaveOut(said.words, tooLong, (d) => commonEdge(mine, theirs, d) !== undefined)) ??
      leaveOut(said.words, tooLong, (d) => !mine.attempt(d).bad.size);
    problems.push({ kind: 'overflow', fields, drop: drop ?? [] });
  }
  if (sheet.isSealFull || (said.words.seal?.length ?? 0) > MOST_ON_A_SEAL)
    problems.push({ kind: 'overflow', fields: ['seal'], drop: [] });
  for (const field of FIELDS) {
    const { missing = [] } = faces[field] ?? {};
    // with another name there would be another seal
    const isOfName = field === 'seal' && said.lines.seal?.isOfName && faces.name?.missing.length;
    if (missing.length && !isOfName) problems.push({ kind: 'missing', field, chars: missing });
  }
  if (mine.code && !mine.hasCode) problems.push({ kind: 'qr' });
  if (!FIELDS.some((f) => said.words[f])) problems.push({ kind: 'empty' });

  // where the family name ends matters only to a seal that shows it
  const isSealed = !!said.words.seal && !!said.lines.seal?.isOfName;
  const unclear = said.unclear.filter(({ ask }) => ask !== 'family' || isSealed);
  const card: Card = {
    ...{ style: id, side, width: sheet.width, height: sheet.height },
    ...{ shapes: sheet.shapes(), problems },
    ...{ guessed: said.guessed, untranslated: said.untranslated, unclear },
    ...(said.left.length && { left: said.left }),
    ...(options.qr && (mine.code ? { code: mine.code } : { noCode: true as const })),
  };
  // the last word: is this really what was typed?
  for (const field of differences(person, card, options)) problems.push({ kind: 'differs', field });
  return card;
}

interface Prepared {
  said: Said;
  /** Lines that are not even tried. */
  tooLong: Field[];
  faces: Partial<Record<Field, Faces>>;
  /** What the QR code says. */
  code?: string;
  /** It isn't too fine to scan. */
  hasCode: boolean;
  /** The best setting without some of the lines, and with the edge of a field of colour given. */
  attempt(without?: readonly Field[], edge?: number): Sheet;
  /** Where each setting would end its field of colour by itself. */
  edges(without?: readonly Field[]): number[];
}

/** Everything that happens before the first line is placed: words, typefaces, the code. */
async function prepare(
  lines: Lines,
  side: Side,
  wording: Wording,
  { style: id, ink, qr: isAsked }: CardOptions,
  fonts: Fonts
): Promise<Prepared> {
  const style = STYLES[id];
  const said = wordsOf(lines, side, wording);
  const roles = style.roles(said.latin);
  // the name and its seal go together
  if (!roles.seal || !said.words.name) delete said.words.seal;
  const tooLong = FIELDS.filter((f) => f !== 'seal' && (said.words[f]?.length ?? 0) > LONGEST);
  const words = without(said.words, tooLong);
  if (words.seal) words.seal = words.seal.slice(0, MOST_ON_A_SEAL);
  const faces = await pickFaces({ ...said, words }, roles, fonts);
  const code = isAsked ? codeOf(said.lines, side) : undefined;
  const qr = code ? makeQr(code) : null;

  const colour = INKS[ink ?? OWN_INK[id]];
  const [accent, onColour] = isPale(colour) ? [BLACK, BLACK] : [colour, WHITE];
  const look = { colour, accent, onColour, qr, type: new TypeCase(fonts, faces) };
  const [width, height] = style.upright ? [55, 91] : [91, 55];
  const set = (step: Step, drop: readonly Field[] = [], edge?: number): Sheet => {
    const rest = { ...said, words: without(words, drop) };
    const sheet = new Sheet(width, height, rest, step, { ...look, edge });
    style.draw(sheet);
    sheet.check();
    return sheet;
  };
  return {
    ...{ said, tooLong, faces },
    ...(code && { code }),
    hasCode: !!qr,
    attempt(drop, edge) {
      const tried: Sheet[] = [];
      for (const step of STEPS) {
        const sheet = set(step, drop, edge);
        if (!sheet.bad.size && !sheet.cramped) return sheet;
        tried.push(sheet);
      }
      // a small name that fits is better than anything that doesn't
      const [best] = tried.filter((s) => !s.bad.size).sort((a, b) => a.cramped - b.cramped);
      return best ?? tried[tried.length - 1];
    },
    edges: (drop) => STEPS.map((step) => set(step, drop).edge ?? 0),
  };
}

function without(words: Words, fields: readonly Field[]): Words {
  const rest = { ...words };
  for (const f of fields) delete rest[f];
  return rest;
}

/**
 * One height for a field of colour on both sides of the card, of which one may
 * leave lines out: the height that lets both keep the calmest setting. If there
 * is none, each keeps its own.
 */
function commonEdge(
  mine: Prepared,
  theirs: Prepared,
  drop: readonly Field[] = []
): number | undefined {
  const wishes = [...new Set([...mine.edges(drop), ...theirs.edges()])].sort((a, b) => b - a);
  let best: { edge: number; worst: number } | undefined;
  for (const edge of wishes) {
    const sheets = [mine.attempt(drop, edge), theirs.attempt([], edge)];
    if (sheets.some((sheet) => sheet.bad.size)) continue;
    const worst = Math.max(...sheets.map((sheet) => STEPS.indexOf(sheet.step)));
    if (!best || worst < best.worst) best = { edge, worst };
  }
  return best?.edge;
}

/** The fewest lines to leave out so that the rest fits, tried and not guessed. */
function leaveOut(
  words: Words,
  tooLong: readonly Field[],
  fits: (without: readonly Field[]) => boolean
): Field[] | undefined {
  const there = DROP_FIRST.filter((f) => words[f] && !tooLong.includes(f));
  // nothing but this line on the card: only a shorter one helps
  if (!there.length || (there.length === 1 && !tooLong.length)) return undefined;
  if (tooLong.length && fits([])) return [...tooLong];
  const one = there.find((f) => there.length > 1 && fits([f]));
  if (one) return [...tooLong, one];
  let drop: Field[] = [];
  for (const f of there.slice(0, -1)) {
    drop = [...drop, f];
    if (fits(drop)) break;
  }
  if (!fits(drop)) return undefined;
  // some of them went before it was clear which one is in the way
  for (const f of [...drop]) {
    const fewer = drop.filter((other) => other !== f);
    if (fewer.length && fits(fewer)) drop = fewer;
  }
  return [...tooLong, ...drop];
}

async function pickFaces(
  { words, latin }: Said,
  roles: ReturnType<Style['roles']>,
  fonts: Fonts
): Promise<Prepared['faces']> {
  const ask = (field: Field, chars: readonly Char[]): Request => ({
    chain: CHAINS[roles[field] ?? 'text'],
    chars,
  });
  const large = (['name', 'seal'] as const).filter((f) => words[f]);
  const small = FIELDS.filter((f) => f !== 'name' && f !== 'seal' && words[f]);
  // the small type is one group, so it doesn't mix families; the name stands by itself, and
  // so does the seal, which has to look the same on both sides
  const picked = await fonts.pick([
    small.map((f) => ask(f, [...words[f]!, ...labelsOf(f, latin)])),
    ...large.map((f) => [ask(f, words[f]!)]),
  ]);
  const faces: Prepared['faces'] = Object.fromEntries(
    [...small, ...large].map((f, i) => [f, picked.flat()[i]])
  );
  // ink would fill in the finest strokes of a mincho, white and this small: a bold gothic has none
  const letters = words.seal?.map(({ text }) => text) ?? [];
  if (faces.seal && leastSize(faces.seal.cjk, letters) * PT > sealSize(letters.length))
    [[faces.seal]] = await fonts.pick([[{ chain: CHAINS.bold, chars: words.seal! }]]);
  return faces;
}
