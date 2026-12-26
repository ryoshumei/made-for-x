/** How thin a stroke gets: ink creeps into fine white lines, so they need a minimum. */
import type { Point } from './read';

/** Distance between two scan lines, in mm. */
const STEP = 0.02;
/** A stretch shorter than this is the tip of a stroke, not a stroke, in mm. */
const LONG = 0.5;

type Line = [Point, Point];
type Span = { from: number; to: number };

type Hit = { y: number; turn: number };

/** Where a scan line runs through paint. Overlapping parts of a letter count once. */
function spans(hits: Hit[]): Span[] {
  hits.sort((a, b) => a.y - b.y);
  const out: Span[] = [];
  let turns = 0;
  for (const { y, turn } of hits) {
    if (!turns) out.push({ from: y, to: y });
    turns += turn;
    if (!turns) out[out.length - 1].to = y;
  }
  return out;
}

/** The paint under each scan line, from left to right. */
function scan(lines: readonly Line[]): Span[][] {
  const xs = lines.flat().map(([x]) => x);
  const [first, last] = [Math.min(...xs) + STEP / 2, Math.max(...xs)];
  const hits = Array.from({ length: Math.ceil((last - first) / STEP) }, (): Hit[] => []);
  for (const [a, b] of lines) {
    const [from, to] = a[0] < b[0] ? [a[0], b[0]] : [b[0], a[0]];
    for (let i = Math.max(0, Math.ceil((from - first) / STEP)); i < hits.length; i++) {
      const x = first + i * STEP;
      if (x >= to) break;
      const y = a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
      hits[i].push({ y, turn: b[0] > a[0] ? 1 : -1 });
    }
  }
  return hits.map(spans);
}

/** Whether a stroke that runs from left to right is no thicker than this, in mm. */
function hasStroke(columns: readonly Span[][], most: number): boolean {
  // how far each thin span continues what the scan line before it had
  let live: (Span & { length: number })[] = [];
  return columns.some((column) => {
    live = column
      .filter(({ from, to }) => to - from <= most)
      .map((span) => ({
        ...span,
        length:
          STEP +
          Math.max(
            0,
            ...live.filter((l) => l.from < span.to && l.to > span.from).map((l) => l.length)
          ),
      }));
    return live.some(({ length }) => length >= LONG);
  });
}

/** The least thickness, in mm, of strokes that run from left to right. */
function across(columns: readonly Span[][]): number {
  for (let most = 0.05; most < 0.6; most += 0.005) if (hasStroke(columns, most)) return most;
  return Infinity;
}

const turned = (lines: readonly Line[]) =>
  lines.map((line) => line.map(([x, y]): Point => [y, x]) as Line);

/** The thinnest stroke of an outline, in mm. */
export const thinnest = (lines: readonly Line[]): number =>
  Math.min(across(scan(lines)), across(scan(turned(lines))));

/** Whether an outline has a stroke thinner than this, in mm. The same answer, much sooner. */
export const isFiner = (lines: readonly Line[], than: number): boolean =>
  [lines, turned(lines)].some((way) => hasStroke(scan(way), than - 0.0026));
