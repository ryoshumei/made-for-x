/**
 * Reads outlines back as characters by comparing them with the original font
 * files. An empty box, a dropped character or a look-alike is found this way:
 * it matches nothing, or something else than what the person typed.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';
import { FONT_FILES } from '../../../../../scripts/card-font-files';
import { boundsOf, cubic, type Box, type Mark, type Point, type Step } from './read';

/** What a painted outline turned out to be. */
export interface Reading {
  mark: Mark;
  text: string;
  /** Everything it can be read as: a dash is drawn like a minus. */
  texts: string[];
  /** The same drawing in its form for columns, where small kana sit elsewhere in their square. */
  inColumn?: { base: number; start: number };
  /** The font and whether the character lies on its side. */
  face: string;
  turned: boolean;
  /** Type size in points. */
  size: number;
  /** Where its baseline runs and where on it the character starts, in mm. On its side: turned back. */
  base: number;
  start: number;
  /** How far the font moves on after it, in mm. */
  advance: number;
}

/** A font's table of variant forms, one entry for each selector. */
interface Selector {
  varSelector: number;
  /** Kanji that look like this without a selector. */
  defaultUVS: Iterable<{ startUnicodeValue: number; additionalCount: number }> | null;
  /** Kanji with a drawing of their own. */
  nonDefaultUVS: Iterable<{ unicodeValue: number; glyphID: number }> | null;
}
interface Tables {
  cmap: { tables: { table: { version: number; varSelectors: { toArray(): Selector[] } } }[] };
}

const isVariant = (text: string): boolean => /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u.test(text);

/**
 * The glyph a face has for a kanji with a variant selector, by its font's own table, or
 * undefined. fontkit reads the table, but gives up on a kanji that isn't in its first half.
 */
export function variantIn(face: string, text: string): number | undefined {
  const [kanji, mark] = [...text].map((c) => c.codePointAt(0)!);
  const entryOf = (font: fontkit.Font) =>
    (font as unknown as Tables).cmap.tables
      .flatMap(({ table }) => (table.version === 14 ? table.varSelectors.toArray() : []))
      .find(({ varSelector }) => varSelector === mark);
  const isEveryday = (font: fontkit.Font) =>
    [...(entryOf(font)?.defaultUVS ?? [])].some(
      (r) => kanji >= r.startUnicodeValue && kanji <= r.startUnicodeValue + r.additionalCount
    );
  const font = open(face);
  const own = [...(entryOf(font)?.nonDefaultUVS ?? [])].find((u) => u.unicodeValue === kanji);
  if (own) return own.glyphID;
  // Noto Sans JP leaves out the forms that look like the kanji itself. Noto Serif JP, made to
  // the same standard, lists them
  const lists = face.startsWith('sans-jp') ? [font, open('serif-jp-500')] : [font];
  return lists.some(isEveryday) ? font.glyphForCodePoint(kanji).id : undefined;
}

interface Shape {
  /** Outline commands by kind: two drawings of one glyph have the same. */
  kind: string;
  box: Box;
  area: number;
  /** Where the segments meet. */
  points: Point[];
}

interface Known extends Shape {
  text: string;
  face: string;
  em: number;
  advance: number;
  /** The form for text that runs down. */
  isForColumns: boolean;
}

function shapeOf(path: Step[]): Shape {
  let [contours, curves, area] = [0, 0, 0];
  const points: Point[] = [];
  let pen: Point = [0, 0];
  let start: Point = [0, 0];
  const line = (a: Point, b: Point) => (area += (a[0] * b[1] - b[0] * a[1]) / 2);
  for (const step of path) {
    if (step[0] === 'Z') {
      line(pen, start);
      pen = start;
      continue;
    }
    const end = step[step.length - 1] as Point;
    if (step[0] === 'M') {
      contours++;
      start = end;
    } else if (step[0] === 'L') line(pen, end);
    else {
      curves++;
      let from = pen;
      for (let i = 1; i <= 8; i++) {
        const to = cubic(pen, step[1], step[2], end, i / 8);
        line(from, to);
        from = to;
      }
    }
    points.push(end);
    pen = end;
  }
  return { kind: `${contours} ${curves}`, box: boundsOf(path), area: Math.abs(area), points };
}

const isLarge = ({ box: [l, b, r, t] }: Mark) => Math.min(r - l, t - b) > 10;

/** The likely ones first, as each font has to be opened before it can be compared. */
const FACES = Object.keys(FONT_FILES).sort((a, b) => rank(a) - rank(b));
function rank(face: string): number {
  return ['sans-jp', 'serif-jp', 'sans-sc', 'serif-sc'].findIndex((f) => face.startsWith(f));
}

export const isLatinFace = (face: string): boolean => /^(albert|manrope|garamond)/.test(face);
const LATIN = FACES.filter(isLatinFace);

/** The faces, opened when first needed: together they are 200 MB. */
const fonts = new Map<string, fontkit.Font>();
function open(face: string): fontkit.Font {
  let font = fonts.get(face);
  if (!font) {
    const file = join(process.cwd(), 'node_modules', FONT_FILES[face as keyof typeof FONT_FILES]);
    fonts.set(face, (font = fontkit.create(readFileSync(file)) as fontkit.Font));
  }
  return font;
}

const known = new Map<string, Known[]>();
/** Every way a face can draw this character: as it is, upright, or joined with its neighbours. */
function drawings(face: string, text: string): Known[] {
  const key = `${face} ${text}`;
  const ready = known.get(key);
  if (ready) return ready;
  const font = open(face);
  const glyphs = new Map<number, [glyph: fontkit.Glyph, isForColumns: boolean]>();
  if (isVariant(text)) {
    const id = variantIn(face, text);
    if (id) glyphs.set(id, [font.getGlyph(id), false]);
  } else
    for (const features of [[], ['vert']]) {
      const [glyph, ...others] = font.layout(text, features).glyphs;
      if (!others.length && glyph?.id && !glyphs.has(glyph.id))
        glyphs.set(glyph.id, [glyph, features.length > 0]);
    }
  const out = [...glyphs.values()].flatMap(([glyph, isForColumns]): Known[] => {
    const path = stepsOf(glyph);
    if (!path.length) return [];
    const { unitsPerEm: em } = font;
    return [{ ...shapeOf(path), text, face, em, advance: glyph.advanceWidth, isForColumns }];
  });
  known.set(key, out);
  return out;
}

function stepsOf(glyph: fontkit.Glyph): Step[] {
  const out: Step[] = [];
  let pen: Point = [0, 0];
  for (const { command, args } of glyph.path.commands as { command: string; args: number[] }[]) {
    const end: Point = [args[args.length - 2], args[args.length - 1]];
    if (command === 'moveTo') out.push(['M', end]);
    else if (command === 'lineTo') out.push(['L', end]);
    else if (command === 'quadraticCurveTo') {
      const near = (p: Point): Point => [
        p[0] + (2 / 3) * (args[0] - p[0]),
        p[1] + (2 / 3) * (args[1] - p[1]),
      ];
      out.push(['C', near(pen), near(end), end]);
    } else if (command === 'closePath') out.push(['Z']);
    else throw new Error(`unexpected ${command}`);
    if (command !== 'closePath') pen = end;
  }
  return out;
}

/** Coordinates in the PDF are rounded to 0.001 pt; this is a few times that, in mm. */
const NEAR = 0.0015;

/** The size and place this glyph would need to give that outline, or null if it can't be it. */
function fit(
  shape: Shape,
  glyph: Known
): Pick<Reading, 'size' | 'base' | 'start' | 'advance'> | null {
  const [l, b, r, t] = shape.box;
  const [gl, gb, gr, gt] = glyph.box;
  const [w, h, gw, gh] = [r - l, t - b, gr - gl, gt - gb];
  const scale = gw > gh ? w / gw : h / gh;
  if (Math.abs(w - gw * scale) > NEAR || Math.abs(h - gh * scale) > NEAR) return null;
  if (Math.abs(shape.area - glyph.area * scale * scale) > NEAR * (w + h) * 2) return null;
  const same = shape.points.every(([x, y]) =>
    glyph.points.some(
      ([gx, gy]) =>
        Math.abs(x - l - (gx - gl) * scale) < NEAR && Math.abs(y - b - (gy - gb) * scale) < NEAR
    )
  );
  if (!same) return null;
  const size = (scale * glyph.em * 72) / 25.4;
  return { size, base: b - gb * scale, start: l - gl * scale, advance: glyph.advance * scale };
}

/** A quarter turn back, for words that lie on their side in vertical text. */
const upright = (path: Step[]): Step[] =>
  path.map((s) => s.map((p) => (typeof p === 'string' ? p : [-p[1], p[0]])) as unknown as Step);

/** Everything the characters of these texts can be drawn as. */
function alphabet(texts: readonly string[]): string[] {
  const out = new Set<string>();
  for (const text of texts) {
    for (const c of text.match(/\P{M}\p{M}*/gu) ?? []) if (c !== ' ') out.add(c);
    // ligatures: “ffi” may be one glyph, or an f and an “fi”
    for (const joined of text.match(/f+[a-z]?|t+/g) ?? [])
      for (let i = 0; i < joined.length; i++)
        for (let j = i + 2; j <= joined.length; j++) out.add(joined.slice(i, j));
  }
  return [...out];
}

/**
 * Name every outline, given the texts whose characters may appear. Those that
 * match none of them come back as unknown.
 */
export function recognise(
  marks: readonly Mark[],
  texts: readonly string[]
): { readings: Reading[]; unknown: Mark[] } {
  const letters = alphabet(texts);
  type Guess = Omit<Reading, 'mark' | 'texts' | 'inColumn'> & Partial<Pick<Known, 'isForColumns'>>;
  const search = (mark: Mark, faces: Iterable<string>): Guess[] =>
    [mark.path, upright(mark.path)].map(shapeOf).flatMap((shape, i) =>
      [...faces].flatMap((face) =>
        letters.flatMap((letter) =>
          drawings(face, letter).flatMap((glyph) => {
            const place = shape.kind === glyph.kind && fit(shape, glyph);
            const { text, isForColumns } = glyph;
            return place ? [{ text, face, turned: i === 1, isForColumns, ...place }] : [];
          })
        )
      )
    );
  // characters with many points can only be from one face, and tell which faces the page has;
  // simple shapes such as a dash exist in all of them, so those are looked for in these first
  const faces = new Set<string>();
  const found: Guess[][] = [];
  const simple = (m: Mark) => m.path.length <= 14;
  for (const pass of [false, true])
    for (const [i, mark] of marks.entries()) {
      if (simple(mark) !== pass) continue;
      found[i] = search(mark, faces);
      // a field of colour or a seal, or else a very large A or I
      const likely = pass && isLarge(mark) ? LATIN : FACES;
      for (const face of found[i].length ? [] : likely) {
        if (faces.has(face)) continue;
        found[i] = search(mark, [face]);
        if (!found[i].length) continue;
        faces.add(face);
        break;
      }
    }

  // a dash or a dot could be from any face and size, and a comma is an apostrophe further up:
  // take what goes with the neighbours, on their baseline if possible
  const unknown: Mark[] = [];
  const readings: Reading[] = [];
  const sure = found.map((all) => (all.length === 1 ? all[0] : null));
  found.forEach((all, i) => {
    if (!all.length) {
      unknown.push(marks[i]);
      return;
    }
    let pick = sure[i];
    for (const apart of [0.02, Infinity])
      for (let d = 1; !pick && d < found.length; d++)
        for (const near of [sure[i - d], sure[i + d]])
          pick ??=
            (near &&
              all.find(
                (one) =>
                  one.face === near.face &&
                  one.turned === near.turned &&
                  Math.abs(one.size - near.size) < 0.05 &&
                  Math.abs(one.base - near.base) < apart
              )) ||
            null;
    const best = { ...(pick ?? all[0]) };
    delete best.isForColumns;
    const alike = all.filter((one) => one.face === best.face && one.turned === best.turned);
    const texts = alike.filter((one) => Math.abs(one.base - best.base) < 0.02).map((o) => o.text);
    const inColumn = alike.find((one) => one.isForColumns && one.text === best.text);
    readings.push({ mark: marks[i], ...best, texts: [...new Set(texts)], inColumn });
  });
  return { readings, unknown };
}
