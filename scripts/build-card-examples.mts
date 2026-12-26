/**
 * Postinstall: draw the example cards that the empty business card page shows,
 * with the tool's own code, under public/card-example. They are small pictures
 * made of outlines; the output is not in git.
 *
 * Needs the slices from build-card-fonts.mts. Without the pictures the page
 * works all the same and shows blank paper instead.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXAMPLES } from '../src/components/BusinessCard/examples';
import { Fonts, cardSvg, makeCard, stylesFor } from '../src/lib/business-card';
import { EMPTY, resolve, retype } from '../src/lib/business-card/draft';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public/card-example');
const started = performance.now();

const fonts = await Fonts.open(async (path) =>
  JSON.parse(readFileSync(join(root, 'public/card-fonts', path), 'utf8'))
);
const { person } = resolve(retype(EMPTY, EXAMPLES[0].text));

mkdirSync(out, { recursive: true });
let bytes = 0;
const styles = stylesFor(person);
for (const style of styles) {
  const card = await makeCard(person, { style, side: 'front' }, fonts);
  if (card.problems.length) throw new Error(`The example doesn't fit: ${style}`);
  const svg = cardSvg(card, { grid: 100 });
  writeFileSync(join(out, `${style}.svg`), svg);
  bytes += svg.length;
}
const ms = Math.round(performance.now() - started);
console.log(`[card-examples] ${styles.length} cards, ${Math.round(bytes / 1024)} KB, ${ms} ms`);
