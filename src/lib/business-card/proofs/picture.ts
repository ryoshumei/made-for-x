/**
 * The drawing itself: whether somebody who holds the card can read what the
 * letters say. It looks at the outlines that are printed, and not at what the
 * layout wrote down about them.
 */
import { SAFE, SMALLEST } from '../layout/sheet';
import { makeQr } from '../qr';
import type { Box, Card, Cmd, Field, Ink, Shape } from '../types';
import { PT } from '../typeset';

/** What the numbers in a drawing are rounded by, in mm. */
const TOUCH = 0.02;

/** How far a curve goes along one axis, when that is further than its ends. */
function peak(from: number, handle: number, to: number): number {
  const t = (from - handle) / (from - 2 * handle + to);
  return t > 0 && t < 1 ? (1 - t) ** 2 * from + 2 * t * (1 - t) * handle + t * t * to : to;
}

/** The edges of these outlines, or nothing when there is no ink. */
function edges(outlines: readonly (readonly Cmd[])[]): Box | undefined {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  const reach = (x: number, y: number) => {
    if (x < l) l = x;
    if (x > r) r = x;
    if (y < t) t = y;
    if (y > b) b = y;
  };
  for (const outline of outlines) {
    let [x, y] = [0, 0];
    for (const step of outline) {
      if (step[0] === 'Z') continue;
      if (step[0] === 'Q') reach(peak(x, step[1], step[3]), peak(y, step[2], step[4]));
      // only the corners of a seal are drawn like this, and their handles lie on its edges
      if (step[0] === 'C') [1, 3].forEach((i) => reach(step[i] as number, step[i + 1] as number));
      [x, y] = step.slice(-2) as [number, number];
      reach(x, y);
    }
  }
  return r > l || b > t ? [l, t, r, b] : undefined;
}

interface Seen {
  shape: Shape;
  /** Where its ink is. */
  box: Box;
  /** The same for each letter. */
  letters: (Box | undefined)[];
}
const look = (shape: Shape): Seen[] => {
  const letters = shape.letters ? shape.outlines.map((outline) => edges([outline])) : [];
  const box = edges(shape.outlines);
  return box ? [{ shape, box, letters }] : [];
};
const middle = ([l, t, r, b]: Box): readonly [x: number, y: number] => [(l + r) / 2, (t + b) / 2];
const meets = (a: Box, b: Box): boolean =>
  a[0] < b[2] - TOUCH && b[0] < a[2] - TOUCH && a[1] < b[3] - TOUCH && b[1] < a[3] - TOUCH;

/** Clear of the cut, as the shop asks. */
function isInside([l, t, r, b]: Box, { width, height }: Card): boolean {
  const [sx, sy] = height > width ? [SAFE.short, SAFE.long] : [SAFE.long, SAFE.short];
  return l > sx - TOUCH && t > sy - TOUCH && r < width - sx + TOUCH && b < height - sy + TOUCH;
}

// ---- letters

/** Whether a line runs down, as on a traditional card: its last letter stands below its first. */
function runsDown({ shape, letters }: Seen): boolean {
  const [first, last] = [letters[0], letters[letters.length - 1]];
  if (!first || !last) return false;
  const [[x0, y0], [x1, y1]] = [middle(first), middle(last)];
  // the dot of l. is as far below as beside it, and that is a row
  const isDot = letters.length === 2 && /^[^\p{L}\p{N}]$/u.test(shape.letters![1]);
  return y1 - y0 > Math.abs(x1 - x0) && !(isDot && last[1] < first[3]);
}

/** One letter after the other, in the direction one reads. */
function isInOrder(seen: Seen): boolean {
  const down = runsDown(seen);
  return seen.letters.every((box, i) => {
    const before = seen.letters[i - 1];
    if (!box || (i && !before)) return false;
    if (!before) return true;
    const [[x0, y0], [x1, y1]] = [middle(before), middle(box)];
    // two digits stand side by side in a column
    return down ? y1 > y0 + 0.01 || (x1 > x0 + 0.1 && Math.abs(y1 - y0) < 0.2) : x1 > x0 + 0.01;
  });
}

/** Rows from top to bottom, columns from right to left. */
function isBehind(before: Seen, after: Seen): boolean {
  const [[x0, y0], [x1, y1]] = [middle(before.box), middle(after.box)];
  return runsDown(before) || runsDown(after) ? x1 < x0 - TOUCH : y1 > y0 + TOUCH;
}

/** These are about 0.7 em tall in every face there is, and kanji are 0.9 em tall or wide. */
const LARGE = /^(?:[\dA-Zbdfhkl]|\p{Script=Han})$/u;
/** No type is smaller than the shops ask for, and it is as large as it says. */
function isLargeEnough({ shape: { size = 0, letters = [] }, letters: boxes }: Seen): boolean {
  if (size < SMALLEST - 0.001) return false;
  return boxes.every((box, i) => {
    if (!box || !LARGE.test(letters[i])) return true;
    const long = Math.max(box[3] - box[1], box[2] - box[0]) / (size * PT);
    return long > 0.5 && long < 1.2;
  });
}

/** What a letter looks like, wherever it stands: its outline from its own corner, in em. */
const lookOf = (outline: readonly Cmd[], box: Box, size: number): number[] =>
  outline.flatMap((step) =>
    (step.slice(1) as number[]).map((v, i) => (v - box[i % 2]) / (size * PT))
  );
const isSameLook = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.004);

/** A digit that looks like another one, or two of the same that don't look alike. */
function hasOddDigits(lines: readonly Seen[]): boolean {
  const known: { digit: string; size: number; look: number[] }[] = [];
  for (const seen of lines) {
    if (runsDown(seen)) continue;
    for (const [i, digit] of seen.shape.letters!.entries()) {
      if (!/^\d$/.test(digit)) continue;
      const { size = 0, outlines } = seen.shape;
      const look = lookOf(outlines[i], seen.letters[i]!, size);
      const alike = known.filter((one) => one.size === size);
      const same = alike.find((one) => one.digit === digit);
      if (same ? !isSameLook(same.look, look) : alike.some((one) => isSameLook(one.look, look)))
        return true;
      if (!same) known.push({ digit, size, look });
    }
  }
  return false;
}

// ---- ink

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = ({ cmyk: [c, m, y, k] }: Ink): number =>
  0.2126 * linear((1 - c) * (1 - k)) +
  0.7152 * linear((1 - m) * (1 - k)) +
  0.0722 * linear((1 - y) * (1 - k));
const PAPER: Ink = { cmyk: [0, 0, 0, 0], rgb: '#ffffff' };
/** Text this large has to stand out from what is under it by three to one. */
function isReadable(ink: Ink, under: Ink): boolean {
  const [dark, light] = [luminance(ink), luminance(under)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05) > 3;
}
const holds = (outer: Box, inner: Box): boolean =>
  outer[0] <= inner[0] + TOUCH &&
  outer[1] <= inner[1] + TOUCH &&
  outer[2] >= inner[2] - TOUCH &&
  outer[3] >= inner[3] - TOUCH;

// ---- the code

/** Whether the squares that are drawn are the ones of this text. */
function isDrawnCode({ shape: { text = '', outlines }, box: [l, t, r, b] }: Seen): boolean {
  const code = makeQr(text);
  if (!code || Math.abs(r - l - (b - t)) > 0.01) return false;
  const { modules: n } = code;
  const unit = (r - l) / n;
  // where a line through the middle of a row crosses the outline, dark and light change places
  const crossings: number[][] = Array.from({ length: n }, () => []);
  for (const outline of outlines) {
    let [px, py, sx, sy] = [0, 0, 0, 0];
    for (const step of outline) {
      if (step[0] !== 'M' && step[0] !== 'L' && step[0] !== 'Z') return false;
      const [x, y] = step[0] === 'Z' ? [sx, sy] : [step[1], step[2]];
      if (step[0] === 'M') [sx, sy] = [x, y];
      else if (Math.abs(x - px) < 0.001) {
        const [from, to] = [Math.min(y, py), Math.max(y, py)].map((v) => (v - t) / unit);
        for (let row = Math.max(0, Math.ceil(from - 0.5)); row < n && row + 0.5 < to; row++)
          crossings[row].push((x - l) / unit);
      } else if (Math.abs(y - py) > 0.001) return false;
      [px, py] = [x, y];
    }
  }
  return crossings.every((all, y) => {
    all.sort((a, b) => a - b);
    for (let x = 0, seen = 0; x < n; x++) {
      while (seen < all.length && all[seen] < x + 0.5) seen++;
      if ((seen % 2 === 1) !== code.dark(x, y)) return false;
    }
    return true;
  });
}

// ---- all of it

const LABELS: Partial<Record<Field, readonly string[]>> = {
  tel: ['TEL', 'Tel', 'T'],
  mobile: ['携帯', 'Mobile', 'M'],
  fax: ['FAX', 'Fax', 'F'],
};

/** The lines somebody can't read as they are meant, and `qr` for the code. */
export function misdrawn(card: Card): (Field | 'qr')[] {
  const wrong = new Set<Field | 'qr'>();
  const blame = ({ kind, field }: Shape) => wrong.add(kind === 'qr' ? 'qr' : (field ?? 'name'));
  const seen: Seen[] = [];
  for (const shape of card.shapes) {
    const [one] = look(shape);
    const isType = shape.kind === 'text' || !!shape.letters;
    const isWhole =
      !!one &&
      (!isType ||
        (one.letters.length > 0 &&
          one.letters.length === shape.letters?.length &&
          one.letters.every(Boolean) &&
          shape.letters.join('') === shape.text?.replace(/ /g, '')));
    if (!isWhole) blame(shape);
    else seen.push(one);
  }
  const things = seen.filter(({ shape }) => shape.kind !== 'solid');
  const type = things.filter(({ shape }) => shape.kind === 'text');
  for (const one of things) if (!isInside(one.box, card)) blame(one.shape);
  for (const one of type) if (!isInOrder(one) || !isLargeEnough(one)) blame(one.shape);
  for (const one of things) if (one.shape.kind === 'qr' && !isDrawnCode(one)) blame(one.shape);

  // nothing lies on anything but colour, which comes first
  seen.forEach((one, i) => {
    const isArea = ({ shape: { kind, letters } }: Seen) =>
      kind === 'solid' || (kind === 'seal' && !letters);
    if (isArea(one)) return;
    const under = seen.slice(0, i).filter((other) => isArea(other) && holds(other.box, one.box));
    if (!isReadable(one.shape.ink, under[under.length - 1]?.shape.ink ?? PAPER)) blame(one.shape);
    for (const other of seen.slice(i + 1))
      if (meets(one.box, other.box)) [one, other].forEach(({ shape }) => blame(shape));
  });

  const lines = type.filter(({ shape }) => !shape.isLabel);
  lines.forEach((one, i) => {
    const before = lines.slice(0, i).findLast(({ shape }) => shape.field === one.shape.field);
    if (before && !isBehind(before, one)) blame(one.shape);
  });
  const small = lines.filter(({ shape }) => LABELS[shape.field!] || shape.field === 'addr');
  if (hasOddDigits(small)) small.forEach(({ shape }) => LABELS[shape.field!] && blame(shape));

  // TEL stands right in front of the phone number, and of nothing else
  const isBeside = (a: Seen, b: Seen) =>
    a.box[1] < b.box[3] && b.box[1] < a.box[3] && a.box[2] < b.box[0] + TOUCH;
  for (const [field, words] of Object.entries(LABELS) as [Field, string[]][]) {
    const [first] = lines.filter(({ shape }) => shape.field === field);
    if (!first) continue;
    const [label] = type
      .filter((one) => one !== first && isBeside(one, first))
      .sort((a, b) => b.box[2] - a.box[2]);
    const isOurs = label?.shape.isLabel && label.shape.field === field;
    if (!isOurs || !words.includes(label.shape.text ?? '')) wrong.add(field);
  }
  return [...wrong];
}
