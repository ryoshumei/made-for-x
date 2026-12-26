/** Makes cards for the tests, in Node, from the same font slices the site serves. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { FIELDS, Fonts, cardPdf, cardSvg, makeCard, stylesFor, textOn } from '../..';
import type { CardOptions } from '../..';
import type { Card, Field, Person, Side } from '../../types';
import type { Says } from '../people';
import { check, furthest, type Fault, type Wanted } from './check';
import { readPdf, type Point, type Step } from './read';

// the first card of a file waits for the font slices, and other files may be doing the same.
// Scripts make cards with this file as well, and they have no time limit
if (typeof jest !== 'undefined') jest.setTimeout(20_000);

const SIDES = ['front', 'back'] as const;
const folder = join(process.cwd(), 'public/card-fonts');
let fonts: Promise<Fonts> | undefined;
export const openFonts = (): Promise<Fonts> =>
  (fonts ??= Fonts.open(async (path) => JSON.parse(await readFile(join(folder, path), 'utf8'))));

export const make = async (person: Person, options: CardOptions): Promise<Card> =>
  makeCard(person, options, await openFonts());

/** What the page lists before the download, line by line. */
const listed = (card: Card): Partial<Record<Field, string>> =>
  Object.fromEntries(
    FIELDS.map((field) => [field, textOn(card, field)]).filter(([, text]) => text)
  );
/** The name of the row says what kind of number it is. */
const withoutLabel = (text: string): string =>
  text.replace(/^(?:TEL|FAX|携帯|Tel|Fax|Mobile) (?=[+\d])/, '');

/**
 * Every style, with and without the code: each side that is ready must pass
 * the print check, the screen must show the very outlines that print, and the
 * list before the download must say what is found in the file.
 */
export function describePrinting(
  who: string,
  person: Person,
  says: Record<Side, Says>,
  { mayOverflow = false } = {}
): void {
  describe(who, () => {
    const cases = stylesFor(person).flatMap((style) =>
      [false, true].map((qr) => [`${style}${qr ? ' with a QR code' : ''}`, style, qr] as const)
    );
    test.each(cases)('%s', async (_, style, qr) => {
      // too much for this style: the card says which lines to leave out, and that is enough
      const hide: Record<Side, Field[]> = { front: [], back: [] };
      for (const side of SIDES) {
        const card = await make(person, { style, side, qr });
        if (!mayOverflow || !card.problems.length) continue;
        await expect(cardPdf([card])).rejects.toThrow('overflow');
        expect(card.problems).toEqual([
          { kind: 'overflow', fields: expect.any(Array), drop: expect.any(Array) },
        ]);
        const [problem] = card.problems;
        hide[side] = problem.kind === 'overflow' ? problem.drop : [];
        expect(hide[side].length).toBeGreaterThan(0);
      }
      const cards: Card[] = [];
      const wanted: Wanted[] = [];
      for (const [i, side] of SIDES.entries()) {
        const other = { hide: hide[SIDES[1 - i]] };
        const card = await make(person, { style, side, qr, hide: hide[side], other });
        expect(card.problems).toEqual([]);
        cards.push(card);
        const lines = { ...says[side].lines };
        for (const field of hide[side]) delete lines[field];
        const seal = style === 'in' && lines.name ? says[side].family : undefined;
        wanted.push({
          ...{ texts: Object.values(lines), qr: qr ? says[side].qr : undefined },
          ...{ seal, plan: card },
        });
        const rows = Object.entries(lines).map(([field, text]) => [field, withoutLabel(text)]);
        expect(listed(card)).toEqual({ ...Object.fromEntries(rows), ...(seal && { seal }) });
      }
      const pdf = await cardPdf(cards);
      expect(await check(pdf, wanted)).toEqual([]);
      const { pages } = await readPdf(pdf);
      pages.forEach(({ marks }, i) => {
        const height = cards[i].height + 6;
        const screen = steps(cardSvg(cards[i])).map(([x, y]): Point => [x + 3, height - (y + 3)]);
        const print = marks.flatMap((m) => m.path).flatMap(points);
        expect(furthest(screen, print)).toBeLessThan(0.002);
      });
    });
  });
}

const points = (step: Step): Point[] => step.slice(1) as Point[];

/** Every point of an SVG card's paths except its white paper, curves raised to cubic ones. */
export function steps(svg: string): Point[] {
  const out: Point[] = [];
  const paths = [...svg.matchAll(/<path fill="#[0-9a-f]+" d="([^"]*)"/g)].slice(1);
  for (const [, d] of paths) {
    let [x, y] = [0, 0];
    let start = [0, 0];
    for (const [, command, rest] of d.matchAll(/([Mlqcz])([^Mlqcz]*)/g)) {
      const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
      if (command === 'z') [x, y] = start;
      else if (command === 'M') {
        [x, y] = n;
        start = [x, y];
        out.push([x, y]);
      } else if (command === 'q') {
        const [cx, cy, ex, ey] = n;
        const near = (from: number, control: number) => from + (2 / 3) * (control - from);
        out.push([x + near(0, cx), y + near(0, cy)], [x + near(ex, cx), y + near(ey, cy)]);
        out.push([(x += ex), (y += ey)]);
      } else {
        for (let i = 0; i + 1 < n.length; i += 2) out.push([x + n[i], y + n[i + 1]]);
        [x, y] = out[out.length - 1];
      }
    }
  }
  return out;
}

/** The rules a file breaks, without repeats. */
export const broken = (faults: Fault[]): string[] => [...new Set(faults.map((f) => f.rule))].sort();
