import type { Glyph } from './fonts/codec';
import { EM_BOX, emOf, type FaceId } from './fonts/faces';
import type { Faces, Fonts } from './fonts/store';
import { adjust, clearLetters, sidesOf } from './spacing';
import { textOf, type Char } from './text';
import type { Box, Cmd } from './types';

/** One point in millimetres. */
export const PT = 25.4 / 72;
/** Between two words of Japanese, in em, unless a line asks for something else. */
export const WORD_GAP = 0.33;

export interface Type {
  faces: Faces;
  /** Extra space between characters, in em. */
  tracking?: number;
  /** Space between a family name and a given name, or any two words of Japanese, in em. */
  gap?: number;
}

interface Letter {
  /** The character, or several that are one drawing. */
  text: string;
  /** Missing when no typeface of ours has it. */
  glyph: Glyph | undefined;
  /** Font units to the em. */
  em: number;
  /** Where the character's origin sits from the line's origin, in em, y down. */
  x: number;
  y: number;
  /** Lying on its side, as long words do in vertical text. */
  turned: boolean;
}

/**
 * A line of type, measured in em so that one setting serves every size. Its
 * origin is the start of the baseline, or the top of the centre line when the
 * text runs top to bottom.
 */
export interface Line {
  text: string;
  letters: Letter[];
  /** Ink edges from the origin, in em. */
  box: Box;
}

interface Piece {
  text: string;
  cjk: boolean;
  glyph: Glyph | undefined;
  face: FaceId;
  em: number;
  /** A word space stands before this character. */
  spaced: boolean;
  /** How far the character is lifted off the baseline, in em. */
  lift: number;
}

const KANJI = /^\p{Script=Han}/u;
const DIGIT = /^\d$/;
/** Letters that may run into each other as the type designers spaced them: Ễ and Y, W and V. */
const mayTouch = (a: Piece, b: Piece): boolean =>
  [a, b].some(({ text }) => /\p{M}/u.test(text.normalize('NFD'))) ||
  [a, b].every(({ text }) => /^\p{Lu}$/u.test(text));

const boxOf = (glyph?: Glyph) => glyph?.box ?? ([0, 0, 0, 0] as const);
/** A character no face has leaves a gap of its size. */
const advanceOf = ({ glyph, em }: Pick<Piece, 'glyph' | 'em'>) => (glyph ? glyph.advance / em : 1);

function pieces(chars: readonly Char[], type: Type, fonts: Fonts, down: boolean): Piece[] {
  const out: Piece[] = [];
  let spaced = false;
  for (let i = 0; i < chars.length; i++) {
    const { text, script } = chars[i];
    if (script === 'space') {
      spaced = true;
      continue;
    }
    const cjk = script === 'cjk';
    const face = cjk ? type.faces.cjk : type.faces.latin;
    const em = emOf(face);
    // fi, ffi and the like are one drawing, unless the letters are spaced out
    const joined =
      !cjk && !type.tracking
        ? [3, 2]
            .map((n) => textOf(chars.slice(i, i + n)))
            .find((s) => /^f[a-z]+$/.test(s) && fonts.glyph(face, s))
        : undefined;
    const piece = joined ?? text;
    if (joined) i += joined.length - 1;
    const glyph = fonts.glyph(face, piece, down && cjk);
    let lift = 0;
    // a hyphen is drawn for lowercase: between digits it hangs too low
    if (
      /^[-\u2013]$/.test(piece) &&
      DIGIT.test(chars[i - 1]?.text) &&
      DIGIT.test(chars[i + 1]?.text)
    ) {
      const digit = boxOf(fonts.glyph(face, '0'));
      lift = (digit[1] + digit[3] - boxOf(glyph)[1] - boxOf(glyph)[3]) / 2 / em;
    }
    out.push({ text: piece, cjk, glyph, face, em, spaced, lift });
    spaced = false;
  }
  return out;
}

/** Kanji can stand far apart. Latin letters fall to pieces, so beside kanji they get this much. */
const LOOSEST_LATIN = 0.04;

/** （代表） / 03-…: half of a bracket's square is white, and beside a word space that is too much. */
function blank({ text, glyph, em }: Piece, side: 'before' | 'after'): number {
  const isHalf = (side === 'after' ? /^[）」』】〕、。]$/ : /^[（「『【〔]$/).test(text);
  return isHalf && glyph ? Math.max(0, Math.min(...sidesOf(glyph, em, 'row')[side]) - 0.1) : 0;
}

/** Space to add between two neighbours, in em, beyond their own widths. */
function between(a: Piece, b: Piece, type: Type, fonts: Fonts, down: boolean): number {
  const isLatin = !a.cjk && !b.cjk;
  const tracking = Math.min(type.tracking ?? 0, isLatin ? LOOSEST_LATIN : Infinity);
  if (isLatin) {
    if (b.spaced) return advanceOf({ glyph: fonts.glyph(b.face, ' '), em: b.em }) + 2 * tracking;
    // ffi is one drawing, and its neighbours see its first and its last letter
    const next = /^f[a-z]+$/.test(b.text) ? 'f' : b.text;
    const space = tracking + fonts.kern(a.face, a.text.slice(-1), next);
    if (!a.glyph || !b.glyph || !mayTouch(a, b)) return space;
    const [left, right] = [a, b].map((p) => sidesOf(p.glyph!, p.em, 'letters'));
    return space + clearLetters(left.after, right.before, space);
  }
  const space = b.spaced ? tracking + (type.gap ?? WORD_GAP) : tracking;
  if (KANJI.test(a.text) && KANJI.test(b.text)) return space;
  const mixed = a.cjk !== b.cjk;
  if (mixed && b.spaced) return space - blank(a, 'after') - blank(b, 'before');
  if (a.text === '〒') return space + 0.16;
  if (!a.glyph || !b.glyph) return space;
  const view = down ? 'column' : 'row';
  const [before, after] = [sidesOf(a.glyph, a.em, view), sidesOf(b.glyph, b.em, view)];
  const joined = a.text === '—' && b.text === '—';
  return space + adjust(before.after, after.before, mixed, joined);
}

/** Set text left to right. */
export function setLine(chars: readonly Char[], type: Type, fonts: Fonts): Line {
  return finish(chars, inRow(pieces(chars, type, fonts, false), type, fonts).letters);
}

function inRow(row: Piece[], type: Type, fonts: Fonts): { letters: Letter[]; length: number } {
  let x = 0;
  const letters = row.map((p, i) => {
    if (i) x += between(row[i - 1], p, type, fonts, false);
    const letter = { text: p.text, glyph: p.glyph, em: p.em, x, y: -p.lift, turned: false };
    x += advanceOf(p);
    return letter;
  });
  return { letters, length: x };
}

/** In a column, the white a sign like ・ brings to the Latin word beside it, beyond a kanji's. */
function hollow(a: Piece, b: Piece): number {
  const [sign, side] = a.cjk ? ([a, 'after'] as const) : ([b, 'before'] as const);
  if (!sign.cjk || !sign.glyph || KANJI.test(sign.text)) return 0;
  return 0.75 * Math.max(0, Math.min(...sidesOf(sign.glyph, sign.em, 'column')[side]) - 0.12);
}

/** Capitals and digits are about 0.7 em tall. This much below their top is their middle. */
const HALF = 0.35;

/**
 * Set text top to bottom. One or two digits stand side by side in one square,
 * longer numbers and short abbreviations are stacked, other Latin words lie on
 * their side.
 */
export function setColumn(chars: readonly Char[], type: Type, fonts: Fonts): Line {
  const letters: Letter[] = [];
  const all = pieces(chars, type, fonts, true);
  const tracking = type.tracking ?? 0;
  let y = 0;
  let before: Piece | null = null;
  for (let i = 0; i < all.length; ) {
    let end = i + 1;
    if (!all[i].cjk) while (end < all.length && !all[end].cjk && !all[end].spaced) end++;
    const run = all.slice(i, end);
    const [first] = run;
    const word = run.map((p) => p.text).join('');
    if (before && first.cjk && before.cjk) y += between(before, first, type, fonts, true);
    else if (before)
      y += tracking + (first.spaced ? (type.gap ?? WORD_GAP) : 0.1 - hollow(before, first));
    if (first.cjk) {
      const { text, glyph, em } = first;
      // a sign like ¥ is narrower than the square
      const x = -advanceOf(first) / 2;
      letters.push({ text, glyph, em, x, y: y + EM_BOX.top, turned: false });
      y += 1;
    } else if (/^\d\d$/.test(word)) {
      const pair = inRow(run, {} as Type, fonts);
      for (const l of pair.letters)
        letters.push({ ...l, x: l.x - pair.length / 2, y: y + 2 * HALF });
      y += 2 * HALF;
    } else if (/^(\d+|[A-Z&]{1,3})$/.test(word)) {
      run.forEach(({ text, glyph, em }, n) => {
        if (n) y += 0.14 + tracking / 2;
        const [left, bottom, right] = boxOf(glyph).map((v) => v / em);
        letters.push({ text, glyph, em, x: -(left + right) / 2, y: y + 2 * HALF, turned: false });
        // J and Q have a tail below the line, and an O only seems to stand on it
        y += 2 * HALF + Math.max(0, -bottom - 0.03);
      });
    } else {
      const row = inRow(run, type, fonts);
      for (const l of row.letters) letters.push({ ...l, x: -HALF - l.y, y: y + l.x, turned: true });
      y += row.length;
    }
    before = run[run.length - 1];
    i = end;
  }
  return finish(chars, letters);
}

function finish(chars: readonly Char[], letters: Letter[]): Line {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { glyph, em, x, y, turned } of letters) {
    if (!glyph?.box) continue;
    const [gl, gb, gr, gt] = glyph.box.map((v) => v / em);
    const [x0, y0, x1, y1] = turned
      ? [x + gb, y + gl, x + gt, y + gr]
      : [x + gl, y - gt, x + gr, y - gb];
    [l, t, r, b] = [Math.min(l, x0), Math.min(t, y0), Math.max(r, x1), Math.max(b, y1)];
  }
  return { text: textOf(chars), letters, box: l === Infinity ? [0, 0, 0, 0] : [l, t, r, b] };
}

export interface Drawn {
  /** One list of commands for each character. */
  outlines: Cmd[][];
  /** Which character each of them draws. */
  letters: string[];
}

/** The line's outlines at a size, its origin at (x, y) mm. */
export function draw(line: Line, size: number, x: number, y: number): Drawn {
  const mm = size * PT;
  const drawn: Drawn = { outlines: [], letters: [] };
  for (const { text, glyph, em, x: dx, y: dy, turned } of line.letters) {
    if (!glyph?.box) continue;
    const k = mm / em;
    const [ox, oy] = [x + dx * mm, y + dy * mm];
    const at = (gx: number, gy: number): [number, number] =>
      turned ? [ox + gy * k, oy + gx * k] : [ox + gx * k, oy - gy * k];
    drawn.letters.push(text);
    drawn.outlines.push(
      glyph.path.map((s): Cmd => {
        if (s[0] === 'Z') return s;
        if (s[0] === 'Q') return ['Q', ...at(s[1], s[2]), ...at(s[3], s[4])];
        return [s[0], ...at(s[1], s[2])];
      })
    );
  }
  return drawn;
}
