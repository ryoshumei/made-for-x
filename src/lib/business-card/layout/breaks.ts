import { ROW } from '../lines/pauses';
import type { Char } from '../text';

/**
 * Break a line into rows so that every one fits, in as few rows as possible,
 * at the places that hurt least. If a part can't be broken it stays too wide,
 * and the caller sees that when it measures.
 */
export function breakLines(
  chars: readonly Char[],
  max: number,
  measure: (part: readonly Char[]) => number
): Char[][] {
  if (measure(chars) <= max) return [[...chars]];
  const stops = [0, ...chars.flatMap((c, i) => (i && c.pause < Infinity ? [i] : [])), chars.length];
  const row = (from: number, to: number) => trimmed(chars.slice(stops[from], stops[to]));

  // best[i]: the best way to set everything before stop i. Too wide weighs most, then the
  // number of rows, then where the breaks fall, then how even the rows are.
  type Way = { score: number; from: number };
  const best: Way[] = [{ score: 0, from: -1 }];
  for (let to = 1; to < stops.length; to++) {
    best[to] = { score: Infinity, from: 0 };
    const pause = stops[to] < chars.length ? chars[stops[to]].pause : 0;
    for (let from = to - 1; from >= 0; from--) {
      const width = measure(row(from, to));
      const excess = Math.max(0, width - max);
      const score =
        best[from].score +
        excess * 1000 +
        (excess ? 1000 : 0) +
        ROW +
        pause +
        (width / max) ** 2 * 2;
      if (score < best[to].score) best[to] = { score, from };
      if (width > max * 1.6 && from < to - 1) break;
    }
  }
  const rows: Char[][] = [];
  for (let to = stops.length - 1; to > 0; to = best[to].from) rows.unshift(row(best[to].from, to));
  return rows;
}

/** Without the space a break fell on. */
export function trimmed(chars: readonly Char[]): Char[] {
  const from = chars.findIndex((c) => c.script !== 'space');
  const to = chars.findLastIndex((c) => c.script !== 'space');
  return chars.slice(from, to + 1);
}
