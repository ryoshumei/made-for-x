/** Finds the QR code among painted outlines and reads it as a phone would. */
import jsQR from 'jsqr';
import type { Box, Mark, Point } from './read';

export interface Code {
  marks: Mark[];
  box: Box;
  /** Squares per side, and the side of one in mm. */
  modules: number;
  unit: number;
  /** What it says, or null when it can't be read. */
  content: string | null;
  /** Somewhere two dark squares were painted side by side instead of as one area. */
  seams: boolean;
  /** Every square is dark or light all over. */
  clean: boolean;
}

/**
 * The marks that make up a code: one path of many areas, or, from a careless
 * program, hundreds of little rectangles close together.
 */
export function findCode(marks: readonly Mark[]): Mark[] {
  const square = marks.filter((m) => m.paint === 'fill' && isSquare(m));
  const areas = (m: Mark) => m.path.filter((s) => s[0] === 'M').length;
  // the three corner marks alone are nine areas; no character has that many and no curve
  const whole = square.filter((m) => areas(m) >= 12);
  if (whole.length) return whole;
  const small = square.filter((m) => areas(m) === 1 && m.box[2] - m.box[0] < 6);
  if (small.length < 100) return [];
  const centre = (m: Mark, axis: 0 | 1) => (m.box[axis] + m.box[axis + 2]) / 2;
  const middle = ([0, 1] as const).map(
    (axis) => small.map((m) => centre(m, axis)).sort((a, b) => a - b)[small.length >> 1]
  );
  return small.filter((m) =>
    ([0, 1] as const).every((i) => Math.abs(centre(m, i) - middle[i]) < 9)
  );
}

/** Paths made of level and upright lines only. */
const isSquare = ({ path }: Mark): boolean => {
  let pen: Point = [0, 0];
  return path.every((step) => {
    if (step[0] === 'C') return false;
    if (step[0] === 'Z') return true;
    const [x, y] = step[1];
    const ok = step[0] === 'M' || Math.abs(x - pen[0]) < 1e-3 || Math.abs(y - pen[1]) < 1e-3;
    pen = step[1];
    return ok;
  });
};

export function readQr(marks: Mark[]): Code | null {
  if (!marks.length) return null;
  const box: Box = [
    Math.min(...marks.map((m) => m.box[0])),
    Math.min(...marks.map((m) => m.box[1])),
    Math.max(...marks.map((m) => m.box[2])),
    Math.max(...marks.map((m) => m.box[3])),
  ];
  const edges = marks.flatMap(sides);
  const size = box[2] - box[0];
  const shortest = Math.min(
    ...edges.map((e) => Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]))
  );
  // a code has 17 + 4n squares a side, and somewhere a single one
  const modules = 17 + 4 * Math.round((size / shortest - 17) / 4);
  const unit = size / modules;

  // along each of three lines through a row of squares: where the paint starts and stops
  const upright = edges.filter((e) => Math.abs(e.from[0] - e.to[0]) < 1e-3);
  const look = (y: number): boolean[][] => {
    const crossed = upright.filter(
      ({ from, to }) => Math.min(from[1], to[1]) < y && Math.max(from[1], to[1]) > y
    );
    return Array.from({ length: modules }, (_, c) =>
      [0.1, 0.5, 0.9].map((dx) => {
        const x = box[0] + (c + dx) * unit;
        let winding = 0;
        for (const { from, to } of crossed) if (from[0] > x) winding += to[1] > from[1] ? 1 : -1;
        return winding !== 0;
      })
    );
  };
  let clean = true;
  const rows = Array.from({ length: modules }, (_, r) => {
    const lines = [0.1, 0.5, 0.9].map((dy) => look(box[3] - (r + dy) * unit));
    return lines[1].map(([, middle], c) => {
      if (lines.some((line) => line[c].some((v) => v !== middle))) clean = false;
      return middle;
    });
  });

  // the same stretch of edge twice means two areas that touch along it
  const met = new Set<string>();
  let seams = false;
  for (const { from, to } of edges) {
    const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / unit));
    for (let i = 0; i < n; i++) {
      const middle = [0, 1].map((k) => from[k] + ((i + 0.5) / n) * (to[k] - from[k]) - box[k]);
      const key = middle.map((v) => Math.round((2 * v) / unit)).join();
      if (met.has(key)) seams = true;
      met.add(key);
    }
  }
  return { marks, box, modules, unit, content: decode(rows), seams, clean };
}

function sides({ path }: Mark): { from: Point; to: Point }[] {
  const out: { from: Point; to: Point }[] = [];
  let pen: Point = [0, 0];
  let start: Point = [0, 0];
  for (const step of path) {
    const to = step[0] === 'Z' ? start : (step[step.length - 1] as Point);
    if (step[0] === 'M') start = to;
    else if (Math.hypot(to[0] - pen[0], to[1] - pen[1]) > 1e-3) out.push({ from: pen, to });
    pen = to;
  }
  return out;
}

/** With the white border the code has on the card. */
function decode(rows: boolean[][]): string | null {
  const [scale, border] = [4, 4];
  const side = (rows.length + 2 * border) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++)
      if (rows[Math.floor(y / scale) - border]?.[Math.floor(x / scale) - border])
        pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
  const code = jsQR(pixels, side, side);
  return code && new TextDecoder().decode(Uint8Array.from(code.binaryData));
}
