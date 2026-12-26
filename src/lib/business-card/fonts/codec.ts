/**
 * How one letter's outline is stored in a font slice.
 *
 * A slice is plain JSON, so the CDN compresses it and the browser needs no
 * font parser. Each outline is one string: the advance width, then every
 * contour as steps from the point before. A step is one or two printable
 * characters, `~` marks a curve's control point, `|` ends a contour. Compared
 * with SVG path text this is half the size raw and a fifth smaller compressed.
 *
 * Coordinates are the font's own whole numbers, so nothing is lost: the
 * outline that prints is the outline the type designer drew.
 */

/** An outline step in font units, y up. Curves are TrueType's quadratic ones. */
export type Seg =
  | readonly ['M', number, number]
  | readonly ['L', number, number]
  | readonly ['Q', number, number, number, number]
  | readonly ['Z'];

export interface Point {
  x: number;
  y: number;
  /** false: a control point the curve bends towards but does not touch. */
  on: boolean;
}

export interface Glyph {
  advance: number;
  path: Seg[];
  /** Ink box in font units, y up: left, bottom, right, top. Empty for a space. */
  box: readonly [number, number, number, number] | null;
}

// Printable ASCII without the two characters JSON escapes and our two marks.
const DIGITS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  .filter((c) => !'"\\~|'.includes(c))
  .join('');
const BASE = DIGITS.length; // 91
const ONE = 64; // values below this take one character
const TWO = BASE - 1 - ONE; // first characters left for two-character values
const VALUE = new Map([...DIGITS].map((c, i) => [c, i]));

function encodeNumber(n: number): string {
  const z = n < 0 ? -2 * n - 1 : 2 * n;
  if (z < ONE) return DIGITS[z];
  const rest = z - ONE;
  if (rest < TWO * BASE) return DIGITS[ONE + Math.floor(rest / BASE)] + DIGITS[rest % BASE];
  if (z >= BASE * BASE) throw new Error(`step too long for the slice format: ${n}`);
  return DIGITS[BASE - 1] + DIGITS[Math.floor(z / BASE)] + DIGITS[z % BASE];
}

export function encodeGlyph(advance: number, contours: Point[][]): string {
  let out = encodeNumber(advance);
  let px = 0;
  let py = 0;
  for (const contour of contours) {
    for (const p of contour) {
      out += (p.on ? '' : '~') + encodeNumber(p.x - px) + encodeNumber(p.y - py);
      px = p.x;
      py = p.y;
    }
    out += '|';
  }
  return out;
}

export function decodeGlyph(code: string): Glyph {
  let at = 0;
  const number = (): number => {
    const first = VALUE.get(code[at++])!;
    let z = first;
    if (first === BASE - 1) z = VALUE.get(code[at++])! * BASE + VALUE.get(code[at++])!;
    else if (first >= ONE) z = ONE + (first - ONE) * BASE + VALUE.get(code[at++])!;
    return z % 2 ? -(z + 1) / 2 : z / 2;
  };

  const advance = number();
  const path: Seg[] = [];
  let x = 0;
  let y = 0;
  while (at < code.length) {
    const points: Point[] = [];
    while (code[at] !== '|') {
      const on = code[at] !== '~';
      if (!on) at++;
      x += number();
      y += number();
      points.push({ x, y, on });
    }
    at++;
    pushContour(path, points);
  }
  return { advance, path, box: inkBox(path) };
}

/** TrueType points to drawing steps: two control points in a row imply a point halfway. */
function pushContour(path: Seg[], points: Point[]): void {
  const start = points.findIndex((p) => p.on);
  if (start < 0) return; // the build script never stores such a contour
  const first = points[start];
  path.push(['M', first.x, first.y]);
  let control: Point | null = null;
  for (let i = 1; i <= points.length; i++) {
    const p = points[(start + i) % points.length];
    if (p.on) {
      if (control) path.push(['Q', control.x, control.y, p.x, p.y]);
      else if (i < points.length) path.push(['L', p.x, p.y]);
      control = null;
    } else {
      if (control)
        path.push(['Q', control.x, control.y, (control.x + p.x) / 2, (control.y + p.y) / 2]);
      control = p;
    }
  }
  path.push(['Z']);
}

/** Exact bounds: a curve's widest point is where its slope is zero, not its control point. */
function inkBox(path: Seg[]): Glyph['box'] {
  let [l, b, r, t] = [Infinity, Infinity, -Infinity, -Infinity];
  const see = (x: number, y: number) => {
    l = Math.min(l, x);
    r = Math.max(r, x);
    b = Math.min(b, y);
    t = Math.max(t, y);
  };
  let x = 0;
  let y = 0;
  for (const s of path) {
    if (s[0] === 'Z') continue;
    if (s[0] === 'Q') {
      const [, cx, cy, ex, ey] = s;
      for (const u of [turn(x, cx, ex), turn(y, cy, ey)])
        if (u !== null) see(quad(x, cx, ex, u), quad(y, cy, ey, u));
      [x, y] = [ex, ey];
    } else [, x, y] = s;
    see(x, y);
  }
  return l === Infinity ? null : [l, b, r, t];
}

const quad = (a: number, c: number, e: number, u: number) =>
  (1 - u) * (1 - u) * a + 2 * (1 - u) * u * c + u * u * e;

function turn(a: number, c: number, e: number): number | null {
  const d = a - 2 * c + e;
  if (d === 0) return null;
  const u = (a - c) / d;
  return u > 0 && u < 1 ? u : null;
}
