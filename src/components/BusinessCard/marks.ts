/** Where things are: the parts in the text, the lines on the card. Plain geometry, no page. */
import { SAFE, type Box, type Card, type Field, type Part } from '@/lib/business-card';
import type { Resolved } from '@/lib/business-card/drafts/state';

export interface Segment {
  text: string;
  /** What this piece was read as. */
  part?: Part;
  /**
   * `left`: it is on no line of the card. `old`: the card says something else
   * here, because the person corrected it there.
   */
  is?: 'left' | 'old';
}

/** The text cut at every mark, for the layer that lies behind it. */
export function segmentsOf(
  text: string,
  { at, rest, corrected }: Pick<Resolved, 'at' | 'rest' | 'corrected'>
): Segment[] {
  const marks = [
    ...Object.entries(at).flatMap(([part, spans]) =>
      spans.map(([from, to]) => ({ from, to, part: part as Part }))
    ),
    ...rest.map(({ at: [from, to] }) => ({ from, to, is: 'left' as const })),
    ...corrected.map(([from, to]) => ({ from, to, is: 'old' as const })),
  ].sort((a, b) => a.from - b.from || b.to - a.to);
  const segments: Segment[] = [];
  let done = 0;
  for (const { from, to, ...mark } of marks) {
    if (from < done || to <= from) continue; // two readings of one place: the first one is shown
    if (from > done) segments.push({ text: text.slice(done, from) });
    segments.push({ text: text.slice(from, to), ...mark });
    done = to;
  }
  if (done < text.length) segments.push({ text: text.slice(done) });
  return segments;
}

const around = (boxes: readonly Box[]): Box => [
  Math.min(...boxes.map(([left]) => left)),
  Math.min(...boxes.map(([, top]) => top)),
  Math.max(...boxes.map(([, , right]) => right)),
  Math.max(...boxes.map(([, , , bottom]) => bottom)),
];

/** The place of each line on the card in millimetres, its label included, or all of the seal. */
export function linesOn(card: Card): { field: Field; box: Box; isOnColour: boolean }[] {
  const fields = [...new Set(card.shapes.flatMap(({ field }) => field ?? []))];
  return fields.map((field) => {
    const shapes = card.shapes.filter((s) => s.field === field);
    return {
      field,
      box: around(shapes.map((s) => s.box)),
      // around the seal is paper
      isOnColour: shapes.some((s) => s.kind === 'text' && s.ink.rgb === '#ffffff'),
    };
  });
}

/** Whether this line is on the card. */
export const isOn = (card: Card | undefined, field: Field): boolean =>
  !!card?.shapes.some((shape) => shape.field === field);

/** How far from a line a tap still means it, in millimetres. A finger is wider than small type. */
const REACH = 6;

/** The line somebody means who taps here. */
export function lineAt(card: Card, x: number, y: number): Field | null {
  let best: { field: Field; away: number } | undefined;
  for (const { box, field } of card.shapes) {
    if (!field) continue;
    const [left, top, right, bottom] = box;
    const away = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
    if (away <= REACH && (!best || away < best.away)) best = { field, away };
  }
  return best?.field ?? null;
}

/** How much of the paper stays free around everything, in millimetres. */
const GAP = 1.5;

/**
 * The largest empty place on the paper, inside the line that letters keep. Every
 * such place touches something on each side: an edge, or one of the shapes.
 */
export function emptyPlaceOn({ shapes, width, height }: Card): Box {
  const [sx, sy] = height > width ? [SAFE.short, SAFE.long] : [SAFE.long, SAFE.short];
  const least: readonly number[] = [sx, sy];
  const most = [width - sx, height - sy];
  const taken = shapes.map(
    ({ box: [left, top, right, bottom] }): Box => [left - GAP, top - GAP, right + GAP, bottom + GAP]
  );
  const inside = (i: 0 | 1, values: number[]) =>
    [...new Set(values)].filter((v) => v >= least[i] && v <= most[i]).sort((a, b) => a - b);
  const rows = inside(1, [least[1], ...taken.map(([, , , bottom]) => bottom)]);
  const ends = inside(1, [most[1], ...taken.map(([, top]) => top)]);
  let best: Box = [least[0], least[1], least[0], least[1]];
  const size = ([left, top, right, bottom]: Box) => (right - left) * (bottom - top);
  for (const top of rows)
    for (const bottom of ends) {
      if (bottom <= top) continue;
      // what stands between these two heights cuts the row into free stretches
      const between = taken
        .filter(([, from, , to]) => from < bottom && to > top)
        .sort(([a], [b]) => a - b);
      let left = least[0];
      for (const [from, , to] of [...between, [most[0], 0, most[0], 0]]) {
        const place: Box = [left, top, Math.min(from, most[0]), bottom];
        if (place[2] > left && size(place) > size(best)) best = place;
        left = Math.max(left, to);
      }
    }
  return best;
}
