import type { Glyph } from './fonts/codec';
import { EM_BOX } from './fonts/faces';

/**
 * Optical spacing. Kanji fill their square and look right set edge to edge;
 * kana and punctuation don't, and the white they leave makes a line look
 * uneven. A designer closes those gaps by eye. This does it by measuring:
 * the white between two characters, slice by slice, then moving them until it
 * matches what lies between two ordinary kanji.
 */

const BANDS = 25;
/** How far into a hollow (the right of ト, under 一) white still counts, in em. */
const REACH = 0.16;

/** White on one side of a character, from the edge of its square to the ink, per band, in em. */
export type Side = readonly number[];

export interface Sides {
  before: Side;
  after: Side;
}

/** Which way to look, and how much of the character's height: accents stand above the square. */
type View = 'row' | 'column' | 'letters';
const VIEWS = {
  /** Top edge, height of one band and how many there are, in em. */
  row: { top: EM_BOX.top, band: 1 / BANDS, count: BANDS },
  column: { top: EM_BOX.top, band: 1 / BANDS, count: BANDS },
  letters: { top: 1.28, band: 0.02, count: 80 },
} as const;
const measured = {
  row: new WeakMap<Glyph, Sides>(),
  column: new WeakMap<Glyph, Sides>(),
  letters: new WeakMap<Glyph, Sides>(),
};

/** For text running top to bottom the sides are its top and bottom. */
export function sidesOf(glyph: Glyph, em: number, view: View): Sides {
  let sides = measured[view].get(glyph);
  if (!sides) measured[view].set(glyph, (sides = measure(glyph, em, view)));
  return sides;
}

function measure({ path, advance }: Glyph, em: number, view: View): Sides {
  const { top, band, count } = VIEWS[view];
  const down = view === 'column';
  const first = new Array<number>(count).fill(Infinity);
  const last = new Array<number>(count).fill(-Infinity);
  // along: where the text runs, from 0 at the start of the square; across: in em over the bands
  const at = (x: number, y: number) =>
    down ? { along: top - y / em, across: x / em } : { along: x / em, across: top - y / em };
  const length = down ? 1 : advance / em;
  const sweep = (a: { along: number; across: number }, b: { along: number; across: number }) => {
    const [from, to] = a.across <= b.across ? [a, b] : [b, a];
    const lo = Math.max(0, Math.floor(from.across / band));
    const hi = Math.min(count - 1, Math.floor(to.across / band));
    for (let i = lo; i <= hi; i++)
      for (const edge of [i * band, (i + 1) * band]) {
        const across = Math.min(Math.max(edge, from.across), to.across);
        const t = to.across > from.across ? (across - from.across) / (to.across - from.across) : 0;
        for (const along of t || to.across > from.across
          ? [from.along + t * (to.along - from.along)]
          : [from.along, to.along]) {
          first[i] = Math.min(first[i], along);
          last[i] = Math.max(last[i], along);
        }
      }
  };
  let pen = at(0, 0);
  let start = pen;
  for (const s of path) {
    if (s[0] === 'M') pen = start = at(s[1], s[2]);
    else if (s[0] === 'Z') sweep(pen, start);
    else if (s[0] === 'L') {
      const to = at(s[1], s[2]);
      sweep(pen, to);
      pen = to;
    } else {
      const [c, e] = [at(s[1], s[2]), at(s[3], s[4])];
      const from = pen;
      for (let k = 1; k <= 6; k++) {
        const u = k / 6;
        const mix = (p: number, q: number, r: number) =>
          (1 - u) * (1 - u) * p + 2 * (1 - u) * u * q + u * u * r;
        const to = {
          along: mix(from.along, c.along, e.along),
          across: mix(from.across, c.across, e.across),
        };
        sweep(pen, to);
        pen = to;
      }
    }
  }
  const edgeBefore = Math.min(...first);
  const edgeAfter = length - Math.max(...last);
  return {
    before: first.map((v) => Math.min(v, edgeBefore + REACH)),
    after: last.map((v) => Math.min(length - v, edgeAfter + REACH)),
  };
}

/** White that lies between two kanji set edge to edge, measured over the faces used here. */
const EVEN = 0.33;
/** Between a kanji and a letter or digit: a hair more. */
const MIXED = 0.4;
/** How much of any excess is taken out. The type designers' own tables come to 0.7 to 1. */
const CLOSE = 0.75;

/** Least white between two characters, in em. */
const APART = 0.04;

/**
 * What to add between two neighbours set edge to edge, in em: mostly less than nothing.
 * `joined` is for two dashes, which are one stroke.
 */
export function adjust(after: Side, before: Side, mixed: boolean, joined = false): number {
  let sum = 0;
  let closest = Infinity;
  for (let i = 0; i < BANDS; i++) {
    sum += after[i] + before[i];
    closest = Math.min(closest, after[i] + before[i]);
  }
  const wish = (mixed ? MIXED : EVEN) - sum / BANDS;
  // never so close that two strokes nearly touch
  if (mixed) return Math.max(wish < 0 ? CLOSE * wish : wish, 0.15 - closest);
  const change = Math.min(0, Math.max(CLOSE * wish, 0.07 - closest));
  // a heavy か reaches the 都 behind it all the same, and a font may draw ゛ over the kana before it
  return joined ? change : Math.max(change, APART - closest);
}

/** Least white between two capitals, or an accent and the letter beside it, in em. */
const CLEAR = 0.035;

/**
 * What to add between two Latin letters that would meet. The type designers'
 * tables space the letters themselves: in NGUYỄN they let the accent of the E
 * run into the Y, and in WV the serifs into each other.
 */
export function clearLetters(after: Side, before: Side, space: number): number {
  let more = 0;
  after.forEach((white, i) => {
    // bands further away need less room beside each other, or none
    for (const [apart, room] of [
      [0, CLEAR],
      [1, CLEAR],
      [2, Math.sqrt(CLEAR ** 2 - VIEWS.letters.band ** 2)],
    ])
      for (const other of new Set([before[i - apart], before[i + apart]]))
        if (other !== undefined) more = Math.max(more, room - white - other - space);
  });
  return more;
}
