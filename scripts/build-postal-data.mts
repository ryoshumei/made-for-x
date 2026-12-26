/**
 * Postinstall: turn Japan Post's list of postal codes with romanised place names
 * into one small file for each first three digits, under public/card-postal, so
 * the business-card tool can write an address in English without asking anyone
 * but this site. A second list has the codes that large offices have for
 * themselves; of those only the code and the town are taken, no names.
 *
 * Japan Post claims no copyright on either list and lets everyone pass them on:
 * https://www.post.japanpost.jp/service/search/zipcode/download/readme.html
 * https://www.post.japanpost.jp/service/search/zipcode/download/office/readme.html
 *
 * The downloads are kept in node_modules/.cache. When the first can't be had,
 * the build goes on without any: the page then asks for the English address
 * instead of suggesting one. Without the second, the page asks whether the code
 * of an office is right.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { postalSlices } from '../src/lib/business-card/postal/slices';

const SOURCE = 'https://www.post.japanpost.jp/service/search/zipcode/download/';
/** The towns change once a year, the offices a little every month. */
const FRESH = 30 * 24 * 60 * 60 * 1000;
const MAX_BYTES = 64e6;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, 'node_modules/.cache/card-postal');
const out = join(root, 'public/card-postal');
const versionFile = join(out, 'version.txt');
const started = performance.now();

/** The one file inside a zip archive. */
function unzip(zip: Buffer): Buffer {
  const end = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (end < 0) throw new Error('not a zip archive');
  const entry = zip.readUInt32LE(end + 16);
  if (zip.readUInt32LE(entry) !== 0x02014b50) throw new Error('the archive has no list of files');
  const method = zip.readUInt16LE(entry + 10);
  const size = zip.readUInt32LE(entry + 20);
  const file = zip.readUInt32LE(entry + 42);
  const start = file + 30 + zip.readUInt16LE(file + 26) + zip.readUInt16LE(file + 28);
  const data = zip.subarray(start, start + size);
  if (method === 0) return data;
  if (method !== 8) throw new Error(`packed with method ${method}`);
  return inflateRawSync(data, { maxOutputLength: MAX_BYTES });
}

interface List {
  zip: Buffer;
  csv: string;
}
interface Source {
  path: string;
  /** At least so many places are in it, and this one. */
  least: number;
  sample: RegExp;
}
const TOWNS: Source = {
  path: 'roman/KEN_ALL_ROME.zip',
  least: 100_000,
  sample: /^"1500041","東京都","渋谷区","神南","TOKYO TO","SHIBUYA KU","JINNAN"/m,
};
const OFFICES: Source = {
  path: 'office/zip/jigyosyo.zip',
  least: 15_000,
  sample: /,"東京都","新宿区","西新宿","[^"]*","1638001",/,
};

/** What the archive says. Throws when it isn't what it should be. */
function read(zip: Buffer, { least, sample }: Source): List {
  const csv = new TextDecoder('shift_jis', { fatal: true }).decode(unzip(zip));
  const count = csv.match(/^"?\d/gm)?.length ?? 0;
  if (count < least || !sample.test(csv)) throw new Error(`only ${count} places in it`);
  return { zip, csv };
}

async function download(source: Source): Promise<List> {
  const response = await fetch(SOURCE + source.path, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`status ${response.status}`);
  return read(Buffer.from(await response.arrayBuffer()), source);
}

function keptCopy(file: string, source: Source): List | null {
  if (!existsSync(file)) return null;
  try {
    return read(readFileSync(file), source);
  } catch (error) {
    console.warn(`[card-postal] the kept copy is damaged: ${(error as Error).message}`);
    return null;
  }
}

/** The newest list there is, or null. */
async function latest(source: Source): Promise<List | null> {
  const file = join(cache, basename(source.path));
  const kept = keptCopy(file, source);
  if (kept && Date.now() - statSync(file).mtimeMs < FRESH) return kept;
  for (const attempt of [1, 2]) {
    try {
      const list = await download(source);
      mkdirSync(cache, { recursive: true });
      writeFileSync(file, list.zip);
      return list;
    } catch (error) {
      const { message } = error as Error;
      console.warn(`[card-postal] ${source.path}, download ${attempt} failed: ${message}`);
    }
  }
  return kept;
}

const [towns, offices] = await Promise.all([latest(TOWNS), latest(OFFICES)]);
if (!towns) {
  const before = existsSync(versionFile);
  console.warn(
    `[card-postal] WARNING: no list of postal codes. ${
      before
        ? 'The files of the last build stay in place.'
        : 'Business cards will ask for the English address instead of suggesting it.'
    }`
  );
  process.exit(0);
}

if (!offices)
  console.warn(
    '[card-postal] WARNING: no list of offices. Business cards will ask whether their codes are right.'
  );

const hash = createHash('sha256').update(towns.zip);
if (offices) hash.update(offices.zip);
for (const f of [
  'scripts/build-postal-data.mts',
  'src/lib/business-card/postal/address.ts',
  'src/lib/business-card/postal/slices.ts',
  'src/lib/business-card/postal/romaji.ts',
])
  hash.update(readFileSync(join(root, f)));
const version = hash.digest('hex').slice(0, 10);
if (existsSync(versionFile) && readFileSync(versionFile, 'utf8') === version) {
  console.log(`[card-postal] ${version} is up to date`);
  process.exit(0);
}

const slices = postalSlices(towns.csv, offices?.csv);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let bytes = 0;
// all thousand, so that a missing file always means that there was no list
for (let i = 0; i < 1000; i++) {
  const area = String(i).padStart(3, '0');
  const text = JSON.stringify(slices.get(area) ?? { cities: [], codes: {} });
  writeFileSync(join(out, `${area}.json`), text);
  bytes += Buffer.byteLength(text);
}
writeFileSync(versionFile, version);
console.log(
  `[card-postal] ${version}: ${slices.size} of 1000 areas, ${(bytes / 1e6).toFixed(1)} MB, ` +
    `${((performance.now() - started) / 1000).toFixed(1)} s`
);
