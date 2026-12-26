/**
 * Which letters have strokes so fine that ink fills them in when they are
 * printed white on a colour, and how large each of them has to be. Writes the
 * list in src/lib/business-card/fonts/fine.ts. Run it when a typeface changes:
 *
 *   npx tsx scripts/measure-white-strokes.mts
 *
 * It measures every letter of four faces under public/card-fonts, in a minute or two.
 */
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { flatten } from '../src/lib/business-card/__tests__/print/flow';
import { asSteps } from '../src/lib/business-card/__tests__/print/read';
import { isFiner } from '../src/lib/business-card/__tests__/print/strokes';
import { decodeGlyph, type Glyph } from '../src/lib/business-card/fonts/codec';
import { emOf, type FaceId } from '../src/lib/business-card/fonts/faces';
import { FINEST, FROM } from '../src/lib/business-card/fonts/fine';
import type { Cmd } from '../src/lib/business-card/types';

/** No letter needs to be larger than this, in points, and how closely it is looked for. */
const [TO, STEP] = [20, 0.25];
/** A letter that passes at all of these passes in between as well. */
const SAMPLES = [8.75, 10.5, 12.75, 14, 17];
/** Signs that nobody puts on a card: arrows, frames, letters in circles and squares. */
const NEVER =
  /[\u2190-\u2660\u2670-\u2fff\u3003-\u3004\u3018-\u3020\u3030-\u303f\u3200-\u33ff\ufffd-\uffff\u{1f100}-\u{1f2ff}]/u;

const here = fileURLToPath(import.meta.url);
const root = join(dirname(here), '..');
const fonts = join(root, 'public/card-fonts');
const PT = 25.4 / 72;

function isTooFine({ path }: Glyph, size: number, em: number): boolean {
  const k = (size * PT) / em;
  const outline = path.map((s): Cmd => {
    if (s[0] === 'Z') return s;
    if (s[0] === 'Q') return ['Q', s[1] * k, -s[2] * k, s[3] * k, -s[4] * k];
    return [s[0], s[1] * k, -s[2] * k];
  });
  return isFiner(flatten(asSteps(outline)), FINEST);
}

/** The letters of a face that need more than its usual size, and the least size they need. */
function measure(face: FaceId, from: number): [size: number, letter: string][] {
  const { version } = JSON.parse(readFileSync(join(fonts, 'index.json'), 'utf8'));
  const folder = join(fonts, version, face);
  const found: [number, string][] = [];
  for (const file of readdirSync(folder)) {
    const { glyphs } = JSON.parse(readFileSync(join(folder, file), 'utf8'));
    for (const [letter, code] of Object.entries<string>(glyphs)) {
      const glyph = decodeGlyph(code);
      if (!glyph.box || letter.endsWith('|') || NEVER.test(letter)) continue;
      const isBad = (size: number) => isTooFine(glyph, size, emOf(face));
      if (![from, ...SAMPLES.filter((size) => size > from)].some(isBad)) continue;
      let size = TO;
      while (size > from && !isBad(size - STEP)) size -= STEP;
      if (size > from) found.push([size, letter]);
    }
  }
  return found;
}

const [only] = process.argv.slice(2) as FaceId[];
if (only) console.log(JSON.stringify(measure(only, FROM[only]!)));
else {
  const lines = await Promise.all(
    Object.keys(FROM).map(async (face) => {
      const { stdout } = await promisify(execFile)('npx', ['tsx', here, face], { cwd: root });
      const found: [number, string][] = JSON.parse(stdout);
      const sizes = [...new Set(found.map(([size]) => size))].sort((a, b) => a - b);
      const list = sizes.map((size) => {
        const letters = found.filter(([own]) => own === size).map(([, letter]) => letter);
        return `${size} ${letters.sort().join('')}`;
      });
      console.log(`${face}: ${found.length} letters`);
      return `  '${face}':\n    '${list.join(' ')}',\n`;
    })
  );
  const file = join(root, 'src/lib/business-card/fonts/fine.ts');
  const list = /(const FINE[^=]*= \{\n)[^]*?(\};\n)/;
  writeFileSync(
    file,
    readFileSync(file, 'utf8').replace(list, (_, a, b) => a + lines.join('') + b)
  );
}
