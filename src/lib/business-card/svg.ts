import type { Card, Cmd } from './types';

export interface SvgOptions {
  /** Show the 3 mm that gets cut off as well. */
  bleed?: boolean;
  /** Points per millimetre that outlines are rounded to: 1000, or fewer for a small picture. */
  grid?: 1000 | 100;
}

/**
 * The card as an SVG picture, drawn from the same outlines as the PDF. Each
 * line of the card is a group with its field's name in `data-f`, so a page can
 * tell which line was tapped.
 */
export function cardSvg(card: Card, { bleed = false, grid = 1000 }: SvgOptions = {}): string {
  const edge = bleed ? 3 : 0;
  const [w, h] = [card.width + 2 * edge, card.height + 2 * edge];
  let body = '';
  let open: string | undefined;
  for (const { field, ink, outlines } of card.shapes) {
    if (field !== open) {
      if (open) body += '</g>';
      if (field) body += `<g data-f="${field}">`;
      open = field;
    }
    body += `<path fill="${ink.rgb}" d="${outlines.map((outline) => toPath(outline, grid)).join('')}"/>`;
  }
  if (open) body += '</g>';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" ` +
    `viewBox="${-edge} ${-edge} ${w} ${h}">` +
    `<path fill="#fff" d="M${-edge} ${-edge}h${w}v${h}h${-w}z"/>${body}</svg>`
  );
}

/** Steps from point to point on the grid, written as short as SVG allows. */
function toPath(outline: Cmd[], grid: number): string {
  let out = '';
  let [x, y] = [0, 0];
  for (const [name, ...numbers] of outline) {
    if (name === 'Z') {
      out += 'z';
      continue;
    }
    const from = name === 'M' ? [0, 0] : [x, y];
    let text = '';
    for (let i = 0; i < numbers.length; i += 2) {
      const px = Math.round(numbers[i] * grid);
      const py = Math.round(numbers[i + 1] * grid);
      text += short((px - from[0]) / grid) + short((py - from[1]) / grid);
      [x, y] = [px, py];
    }
    out += (name === 'M' ? 'M' : name.toLowerCase()) + text.trimStart();
  }
  return out;
}

function short(mm: number): string {
  if (!mm) return ' 0';
  const s = String(mm).replace(/^(-?)0\./, '$1.');
  return s[0] === '-' ? s : ` ${s}`;
}
