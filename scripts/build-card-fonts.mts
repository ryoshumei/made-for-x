/**
 * Postinstall: cut the business-card fonts into small slices of outlines under
 * public/card-fonts, so a visitor loads only the characters their card needs,
 * from this site and nowhere else.
 *
 * The fonts come from pinned npm packages and the output is not in git. All of
 * them are under the SIL Open Font License 1.1: the slices are modified
 * versions, so they stay under that licence and its text is copied next to them.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fontkit from 'fontkit';
import { encodeGlyph, type Point } from '../src/lib/business-card/fonts/codec';
import {
  EM_BOX,
  FACES,
  VERTICAL,
  emOf,
  familyOf,
  isLatinFace,
  type FaceId,
} from '../src/lib/business-card/fonts/faces';
import {
  LATIN_SLICES,
  SLICE_SIZE,
  cjkSliceFinder,
  fileOf,
  filesFor,
  latinSlice,
  type SliceData,
  type SliceIndex,
} from '../src/lib/business-card/fonts/slices';
import { FONT_FILES } from './card-font-files';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modules = join(root, 'node_modules');
const out = join(root, 'public/card-fonts');
const started = performance.now();

// ---- same input as last time? then there is nothing to do
const inputs = [
  'scripts/build-card-fonts.mts',
  'scripts/card-font-files.ts',
  'scripts/card-font-order.txt',
  'src/lib/business-card/fonts/codec.ts',
  'src/lib/business-card/fonts/faces.ts',
  'src/lib/business-card/fonts/slices.ts',
];
const hash = createHash('sha256');
for (const f of inputs) hash.update(readFileSync(join(root, f)));
const packages = [...new Set(Object.values(FONT_FILES).map((f) => f.split('/', 2).join('/')))];
for (const p of packages) {
  const file = join(modules, p, 'package.json');
  if (!existsSync(file)) {
    console.error(`[card-fonts] MISSING: ${p}`);
    process.exit(1);
  }
  hash.update(`${p}@${JSON.parse(readFileSync(file, 'utf8')).version}`);
}
const version = hash.digest('hex').slice(0, 10);
const indexFile = join(out, 'index.json');
if (existsSync(indexFile) && JSON.parse(readFileSync(indexFile, 'utf8')).version === version) {
  console.log(`[card-fonts] ${version} is up to date`);
  process.exit(0);
}

// ---- the parts of fontkit used here; its own types stop short of these tables
interface Lookup {
  lookupType: number;
  subTables: SubTable[];
}
interface SubTable {
  version: number;
  extension: SubTable;
  coverage: {
    version: number;
    glyphs: number[];
    rangeRecords: { start: number; end: number; startCoverageIndex: number }[];
  };
  deltaGlyphID: number;
  substitute: Arrayish<number>;
  ligatureSets: Arrayish<{ glyph: number; components: number[] }[]>;
  pairSets: Arrayish<{ secondGlyph: number; value1: { xAdvance?: number } }[]>;
  classDef1: ClassDef;
  classDef2: ClassDef;
  classRecords: Arrayish<Arrayish<{ value1: { xAdvance?: number } }>>;
}
interface ClassDef {
  version: number;
  startGlyph: number;
  classValueArray: number[];
  classRangeRecord: { start: number; end: number; class: number }[];
}
type Arrayish<T> = T[] | { get(i: number): T };
interface Font {
  /** The font's own notice, from its name table. */
  copyright: string;
  unitsPerEm: number;
  'OS/2': { typoAscender: number; typoDescender: number };
  characterSet: number[];
  glyphForCodePoint(cp: number): { id: number };
  getGlyph(id: number): {
    advanceWidth: number;
    _getContours(): { x: number; y: number; onCurve: boolean }[][];
  };
  GSUB?: LayoutTable;
  GPOS?: LayoutTable;
  cmap: { tables: { table: { version: number; varSelectors: { toArray(): Selector[] } } }[] };
}
interface LayoutTable {
  featureList: { tag: string; feature: { lookupListIndexes: number[] } }[];
  lookupList: { get(i: number): Lookup };
}
interface Selector {
  varSelector: number;
  defaultUVS?: { startUnicodeValue: number; additionalCount: number }[];
  nonDefaultUVS?: { unicodeValue: number; glyphID: number }[];
}
const at = <T,>(a: Arrayish<T>, i: number): T => (Array.isArray(a) ? a[i] : a.get(i));

const fonts = new Map<FaceId, Font>();
for (const id of FACES) {
  const font = fontkit.create(readFileSync(join(modules, FONT_FILES[id]))) as unknown as Font;
  const em = font.unitsPerEm;
  if (em !== emOf(id)) throw new Error(`${id}: ${em} units to the em`);
  const [top, bottom] = [font['OS/2'].typoAscender / em, font['OS/2'].typoDescender / em];
  const isOff = (a: number, b: number) => Math.abs(a - b) > 0.0005;
  if (!isLatinFace(id) && (isOff(top, EM_BOX.top) || isOff(bottom, EM_BOX.bottom)))
    throw new Error(`${id}: its em box is ${bottom} to ${top}`);
  fonts.set(id, font);
}

/** Letters belong to the Latin faces; a CJK slice would only repeat them. */
const isLetter = (cp: number) =>
  cp < 0xa0 || (cp >= 0xc0 && cp < 0x2000 && cp !== 0xd7 && cp !== 0xf7);

function lookups(table: LayoutTable | undefined, tag: string): SubTable[][] {
  const ids = new Set(
    table?.featureList.filter((f) => f.tag === tag).flatMap((f) => f.feature.lookupListIndexes)
  );
  return [...ids].map((i) =>
    table!.lookupList.get(i).subTables.map((s) => (s.extension ? s.extension : s))
  );
}

function covered({ coverage: c }: SubTable): number[] {
  if (c.version === 1) return c.glyphs;
  return c.rangeRecords.flatMap((r) =>
    Array.from({ length: r.end - r.start + 1 }, (_, i) => r.start + i)
  );
}

function outline(font: Font, glyph: number): string {
  const g = font.getGlyph(glyph);
  const contours = g._getContours().map((c) => {
    const points: Point[] = c.map((p) => ({
      x: Math.round(p.x),
      y: Math.round(p.y),
      on: p.onCurve,
    }));
    if (points.length && !points.some((p) => p.on)) {
      const [a, b] = [points[points.length - 1], points[0]];
      points.unshift({ x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2), on: true });
    }
    return points;
  });
  return encodeGlyph(
    Math.round(g.advanceWidth),
    contours.filter((c) => c.length > 1)
  );
}

/** Kanji with a variant selector: those with a drawing of their own, and those that look normal. */
function variants(font: Font): { drawn: Map<string, number>; normal: Set<string> } {
  const drawn = new Map<string, number>();
  const normal = new Set<string>();
  for (const { table } of font.cmap.tables) {
    if (table.version !== 14) continue;
    for (const v of table.varSelectors.toArray()) {
      const mark = String.fromCodePoint(v.varSelector);
      for (const u of v.nonDefaultUVS ?? [])
        drawn.set(String.fromCodePoint(u.unicodeValue) + mark, u.glyphID);
      for (const r of v.defaultUVS ?? [])
        for (let i = 0; i <= r.additionalCount; i++)
          normal.add(String.fromCodePoint(r.startUnicodeValue + i) + mark);
    }
  }
  return { drawn, normal };
}

/** Kerning between every pair of the given letters, as the font's own pair tables say. */
function kerning(font: Font, left: string[], right: string[]): NonNullable<SliceData['kern']> {
  const id = new Map(
    [...left, ...right].map((c) => [c, font.glyphForCodePoint(c.codePointAt(0)!).id])
  );
  const classOf = (d: ClassDef) => {
    const m = new Map<number, number>();
    if (d.version === 1) d.classValueArray.forEach((v, i) => m.set(d.startGlyph + i, v));
    else
      for (const r of d.classRangeRecord) for (let g = r.start; g <= r.end; g++) m.set(g, r.class);
    return (g: number) => m.get(g) ?? 0;
  };
  const tables = lookups(font.GPOS, 'kern').map((lookup) =>
    lookup.map((s) => {
      const index = new Map(covered(s).map((g, i) => [g, i]));
      if (s.version === 1) {
        const pairs = new Map<string, number>();
        for (const c of left) {
          const i = index.get(id.get(c)!);
          if (i === undefined) continue;
          for (const p of at(s.pairSets, i))
            pairs.set(`${id.get(c)},${p.secondGlyph}`, p.value1?.xAdvance ?? 0);
        }
        return (l: number, r: number) => pairs.get(`${l},${r}`);
      }
      const [first, second] = [classOf(s.classDef1), classOf(s.classDef2)];
      return (l: number, r: number) =>
        index.has(l)
          ? (at(at(s.classRecords, first(l)), second(r)).value1?.xAdvance ?? 0)
          : undefined;
    })
  );
  const rows = new Map<string, string>();
  for (const l of left) {
    const by: Record<string, string> = {};
    for (const r of right) {
      let sum = 0;
      for (const lookup of tables)
        for (const pair of lookup) {
          const v = pair(id.get(l)!, id.get(r)!);
          if (v === undefined) continue;
          sum += v; // the first table that knows the pair decides
          break;
        }
      if (sum) by[sum] = (by[sum] ?? '') + r;
    }
    const row = JSON.stringify(by);
    if (row !== '{}') rows.set(row, (rows.get(row) ?? '') + l);
  }
  return [...rows].map(([row, l]) => [l, JSON.parse(row)]);
}

// ---- which characters go into which slice
const order = readFileSync(join(root, 'scripts/card-font-order.txt'), 'utf8').replace(/\n/g, '');
const listed = new Set([...order].map((c) => c.codePointAt(0)!));
const cjk = FACES.filter((id) => !isLatinFace(id));
const rest = [
  ...new Set(cjk.flatMap((id) => fonts.get(id)!.characterSet.filter((c) => !isLetter(c)))),
]
  .filter((cp) => !listed.has(cp))
  .sort((a, b) => a - b);
const ranges: number[] = [];
for (let i = 0; i < rest.length; i += SLICE_SIZE)
  ranges.push(rest[i], rest[Math.min(i + SLICE_SIZE, rest.length) - 1]);
const cjkSlice = cjkSliceFinder({ order, ranges });
const slices = Math.ceil(listed.size / SLICE_SIZE) + ranges.length / 2;

// ---- cut
rmSync(out, { recursive: true, force: true });
const has: SliceIndex['has'] = {};
let files = 0;
let bytes = 0;
for (const id of FACES) {
  const font = fonts.get(id)!;
  const latin = isLatinFace(id);
  const sliceOf = latin ? latinSlice : cjkSlice;
  const own = font.characterSet.filter(
    (cp) => cp >= 0x20 && !(cp >= 0xe000 && cp < 0xf900) && (latin || !isLetter(cp))
  );
  // slices with few letters in this font share a file
  const letters = Array.from({ length: latin ? LATIN_SLICES : slices }, () => 0);
  for (const cp of own) {
    const slice = sliceOf(String.fromCodePoint(cp));
    if (slice !== null) letters[slice]++;
  }
  const map = filesFor(letters);
  has[familyOf(id)] ??= map;
  if (has[familyOf(id)] !== map) throw new Error(`${id} holds other characters than its family`);

  const cut = new Map<number, SliceData>();
  const fileFor = (cluster: string): number | null => {
    const slice = sliceOf(cluster);
    return slice === null ? null : fileOf(map, slice);
  };
  const put = (n: number | null, key: string, glyph: number) => {
    if (n === null) return;
    if (!cut.has(n)) cut.set(n, { glyphs: {} });
    cut.get(n)!.glyphs[key] = outline(font, glyph);
  };
  const chars = new Map<number, string>(); // glyph → its character
  for (const cp of own) {
    const c = String.fromCodePoint(cp);
    const { id: glyph } = font.glyphForCodePoint(cp);
    if (!chars.has(glyph)) chars.set(glyph, c);
    put(fileFor(c), c, glyph);
  }
  if (latin) {
    // fi, ff and friends, so an f never runs into the next letter's dot
    for (const s of lookups(font.GSUB, 'liga').flat())
      covered(s).forEach((first, i) => {
        for (const l of at(s.ligatureSets, i)) {
          const key = [first, ...l.components].map((g) => chars.get(g)).join('');
          if (/^[a-z]+$/.test(key)) put(0, key, l.glyph);
        }
      });
    // a file holds the pairs that need it and none with a higher number
    const all: string[][] = Array.from({ length: LATIN_SLICES }, () => []);
    for (const c of chars.values()) all[fileFor(c)!].push(c);
    for (const [n, slice] of cut) {
      const before = all.slice(0, n).flat();
      slice.kern = [
        ...kerning(font, all[n], [...before, ...all[n]]),
        ...kerning(font, before, all[n]),
      ];
    }
  } else {
    if (VERTICAL.has(id))
      for (const s of lookups(font.GSUB, 'vert').flat())
        covered(s).forEach((glyph, i) => {
          const c = chars.get(glyph);
          const upright = s.version === 1 ? glyph + s.deltaGlyphID : at(s.substitute, i);
          if (c && !isLetter(c.codePointAt(0)!)) put(fileFor(c), `${c}|`, upright);
        });
    const { drawn, normal } = variants(font);
    for (const [key, glyph] of drawn) put(fileFor(key), key, glyph);
    // Noto Sans JP draws the rarer form of 辻, 葛 and 233 others but forgets to list the
    // everyday one, which it also has; Noto Serif JP, made to the same standard, lists it
    const forgotten = [...variants(fonts.get('serif-jp-500')!).normal].filter(
      (key) => familyOf(id) === 'sans-jp' && !drawn.has(key) && !normal.has(key)
    );
    const varied = new Set(
      [...drawn.keys()].map((key) => String.fromCodePoint(key.codePointAt(0)!))
    );
    for (const key of [...normal, ...forgotten.filter((k) => varied.has([...k][0]))]) {
      const slice = cut.get(fileFor(key) ?? -1);
      if (slice?.glyphs[[...key][0]]) slice.same = (slice.same ?? '') + key;
    }
  }
  const dir = join(out, version, id);
  mkdirSync(dir, { recursive: true });
  for (const [n, slice] of cut) {
    const text = JSON.stringify(slice);
    writeFileSync(join(dir, `${n}.json`), text);
    files++;
    bytes += text.length;
  }
}

// ---- the licence travels with the outlines, with the notice the font itself carries:
// the package's copy of it can be wrong, as in Noto Serif JP, which is Adobe's and not Google's
mkdirSync(join(out, 'licenses'));
for (const p of packages) {
  const licence = readFileSync(join(modules, p, 'LICENSE_FONT'), 'utf8');
  const terms = licence.indexOf('This Font Software is licensed');
  if (terms < 0) throw new Error(`${p}: this is not the licence it used to be`);
  const own = FACES.filter((id) => FONT_FILES[id].startsWith(`${p}/`));
  const notices = [...new Set(own.map((id) => fonts.get(id)!.copyright.trim()))];
  if (!notices.every(Boolean)) throw new Error(`${p}: the font doesn't say whose it is`);
  writeFileSync(
    join(out, 'licenses', `${p.split('/')[1]}.txt`),
    `${notices.join('\n')}\n\n${licence.slice(terms)}`
  );
}
writeFileSync(
  join(out, 'licenses', 'README.txt'),
  `The files under /card-fonts are outlines cut from the open fonts listed in this folder
and converted to another format. They are modified versions of those fonts and remain
under the SIL Open Font License, Version 1.1. The full licence and the copyright notice
of each font are in the file named after it:

${packages.map((p) => `  ${p.split('/')[1]}.txt`).join('\n')}
`
);
writeFileSync(indexFile, JSON.stringify({ version, order, ranges, has } satisfies SliceIndex));
console.log(
  `[card-fonts] ${version}: ${files} slices, ${(bytes / 1e6).toFixed(0)} MB, ` +
    `${((performance.now() - started) / 1000).toFixed(1)} s`
);
