/**
 * Would a print shop take this file, and does it say what it should? Every rule
 * is tested on the finished PDF and the expected texts, and nothing else. The
 * numbers are written down again here on purpose: a mistake in the layout must
 * not be able to hide in a shared constant. With the planned card as well, each
 * outline is also held against its plan.
 */
import { PDFArray, PDFDict, PDFName, PDFNumber, type PDFObject } from 'pdf-lib';
import type { Card } from '../../types';
import { apart, assign, flatten, follow, spell, spellings } from './flow';
import { recognise, type Reading } from './glyphs';
import { findCode, readQr } from './qr';
import {
  asSteps,
  isTrue,
  readPdf,
  type Box,
  type File,
  type Mark,
  type Page,
  type Point,
  type Step,
} from './read';
import { thinnest } from './strokes';

export type Rule =
  | 'file'
  | 'encryption'
  | 'claim'
  | 'font'
  | 'image'
  | 'transparency'
  | 'overprint'
  | 'annotation'
  | 'script'
  | 'unknown'
  | 'pages'
  | 'box'
  | 'colour'
  | 'ink'
  | 'tint'
  | 'black'
  /** An ink the design doesn't use, or a second colour. */
  | 'palette'
  | 'safe'
  | 'bleed'
  /** A field of colour that isn't a rectangle along the edges of the paper. */
  | 'edge'
  | 'type size'
  /** A line, drawn or filled: the design has none, so it is a mistake. */
  | 'line'
  /** White strokes on colour so fine that ink runs into them. */
  | 'thin'
  /** Filled by the rule that leaves holes where strokes cross. */
  | 'fill'
  /** A line is missing, or something is printed that nobody typed. */
  | 'text'
  /** A character isn't where the one before it leads. */
  | 'setting'
  /** Two outlines nearly touch. */
  | 'white'
  | 'overlap'
  | 'contrast'
  | 'qr size'
  | 'qr squares'
  | 'qr seams'
  | 'qr border'
  | 'qr ink'
  | 'qr content'
  /** Something is not what was laid out. */
  | 'plan';

export interface Fault {
  rule: Rule;
  /** From 1; none for the file as a whole. */
  page?: number;
  detail: string;
}

/** What one page should say. */
export interface Wanted {
  /** Every line of it once, a number with its label: TEL 03-0000-0000. */
  texts: readonly string[];
  /** What a seal on it says. */
  seal?: string;
  qr?: string;
  /** The card as it was laid out, if the file must match it. */
  plan?: Card;
}

export async function check(bytes: Uint8Array, wanted: readonly Wanted[]): Promise<Fault[]> {
  const file = await readPdf(bytes);
  const faults: Fault[] = checkFile(file);
  if (file.encrypted || !file.pages.length) return faults;
  if (file.pages.length !== wanted.length || file.pages.length > 2)
    faults.push({ rule: 'pages', detail: `${file.pages.length} pages` });
  const sizes = new Set(
    file.pages.map(({ boxes }) => boxes.TrimBox?.map((v) => v.toFixed(1)).join())
  );
  if (sizes.size > 1) faults.push({ rule: 'pages', detail: 'front and back differ in size' });
  const bands = file.pages.map((page) => page.marks.find((m) => isBand(m, page))?.box[1]);
  if (
    bands.length > 1 &&
    Math.max(...bands.map((v) => Math.abs((v ?? 0) - (bands[0] ?? 0)))) > 0.01
  )
    faults.push({ rule: 'pages', detail: 'the colour ends at another height on each side' });
  for (const [i, page] of file.pages.entries())
    for (const fault of checkPage(page, wanted[i] ?? { texts: [] }))
      faults.push({ ...fault, page: i + 1 });
  return faults;
}

/** Everything the reading of one page gives, for tests that want to look closer. */
export async function readings(bytes: Uint8Array, wanted: readonly Wanted[]): Promise<Reading[][]> {
  const { pages } = await readPdf(bytes);
  return pages.map(
    ({ marks }, i) => recognise(marks, (wanted[i]?.texts ?? []).flatMap(spellings)).readings
  );
}

/** Keys a plain file of outlines needs. Anything else has no business in it. */
const PLAIN = new Set(
  (
    'Type Pages Kids Count Parent MediaBox CropBox BleedBox TrimBox Resources ProcSet Contents ' +
    'Length Filter Producer Trapped'
  ).split(' ')
);

function checkFile(file: File): Omit<Fault, 'page'>[] {
  const faults: Omit<Fault, 'page'>[] = [];
  const add = (rule: Rule, detail: string) => faults.push({ rule, detail });
  for (const detail of file.broken) add('file', detail);
  if (file.version !== '1.3') add('file', `says it is PDF ${file.version}`);
  if (file.encrypted) add('encryption', 'the file is protected');
  if (/PDF\/[XAE]\b|GTS_PDF|pdf[xa]id/i.test(file.text)) add('claim', 'says it follows a standard');

  const is = (value: PDFObject, ...names: string[]) =>
    value instanceof PDFName && names.includes(value.decodeText());
  const filled = (value: PDFObject) =>
    value instanceof PDFDict
      ? value.keys().length > 0
      : value instanceof PDFArray && value.size() > 0;
  for (const { key, value } of file.entries) {
    const known = PLAIN.has(key);
    if (key === 'Font' || key === 'FontDescriptor' || is(value, 'Font', 'FontDescriptor'))
      add('font', `a font (${key})`);
    else if (is(value, 'Image', 'Form') || (key === 'XObject' && filled(value)))
      add('image', `a picture or form (${key})`);
    else if (key === 'SMask' && !is(value, 'None')) add('transparency', 'a soft mask');
    else if (/^ca$/i.test(key) && !(value instanceof PDFNumber && value.asNumber() === 1))
      add('transparency', `opacity ${value}`);
    else if (key === 'BM' && !is(value, 'Normal', 'Compatible'))
      add('transparency', `mode ${value}`);
    else if (key === 'Group') add('transparency', 'a transparency group');
    else if (/^op$/i.test(key)) {
      if (isTrue(value)) add('overprint', `${key} is on`);
    } else if (/^(JS|JavaScript|OpenAction|AA)$/.test(key) || is(value, 'JavaScript', 'Launch'))
      add('script', `an action (${key})`);
    else if (/^(Annots|AcroForm)$/.test(key) || is(value, 'Annot')) {
      if (key !== 'Annots' || filled(value)) add('annotation', key);
    } else if (/^(ColorSpace|Shading|Pattern|OutputIntents)$/.test(key))
      add('colour', `other ways to give a colour (${key})`);
    else if (!known) add('unknown', `/${key} ${value}`);
  }
  return faults;
}

/** The finished card, the colour that is cut off, and the area for text, in mm. */
const CARD = { long: 91, short: 55 };
const BLEED = 3;
const SAFE = { long: 86, short: 49 };
const SMALLEST_TYPE = 7;
const THINNEST_LINE = 0.25;
/** Shops ask for 0.2 mm, and the samples have it. The densest kanji (廣, 邊) are a little finer. */
const THINNEST_WHITE = 0.17;
/** From version 4 on a code is dense: at 10 mm its squares would fall to 0.3 mm. */
const DENSE = 33;
const QR = { size: 10, dense: 12, square: 0.3, border: 4 };
/** Black, grey labels and white type; and the six colours, one to a card. */
const PLAIN_INKS = ['0 0 0 1', '0 0 0 0.75', '0 0 0 0'];
const COLOURS = [
  ...['1 0.75 0.1 0.4', '0.15 0.9 0.95 0', '0.8 0.35 0.7 0.5'],
  ...['0.7 0.75 0.15 0', '0 0.35 1 0'],
];
/** Least white between two characters of a row, in em, and between two rows, in mm. */
const WHITE = { wide: 0.03, latin: 0.004, rows: 0.35 };

/** Colour from edge to edge, or something that tries to be that. */
const isBand = ({ box, path, paint }: Mark, { boxes: { MediaBox: page } }: Page): boolean =>
  paint === 'fill' && path.length <= 12 && box[2] - box[0] > 0.6 * (page ? page[2] - page[0] : 97);
/** The tile of a seal: square, with rounded corners. */
const isTile = ({ box: [l, b, r, t], path, paint }: Mark): boolean =>
  paint === 'fill' &&
  Math.abs(r - l - (t - b)) < 0.02 &&
  r - l > 12 &&
  r - l < 17 &&
  path.filter((step) => step[0] === 'C').length === 4;

type Add = (rule: Rule, detail: string) => void;
const mm = (box?: Box) => box?.map((v) => v.toFixed(2)).join(' ') ?? 'none';

function checkPage(page: Page, { texts, seal, qr, plan }: Wanted): Omit<Fault, 'page'>[] {
  const faults: Omit<Fault, 'page'>[] = [];
  const add: Add = (rule, detail) => faults.push({ rule, detail });
  checkBoxes(page, add);
  checkPaint(page, add);

  // ---- what is what
  const { marks } = page;
  const code = readQr(findCode(marks));
  const { readings, unknown } = recognise(
    marks.filter((m) => m.paint === 'fill' && !code?.marks.includes(m)),
    [...texts.flatMap(spellings), seal ?? '']
  );
  const solids: Mark[] = [];
  for (const mark of unknown) {
    const [l, b, r, t] = mark.box;
    const thin = Math.min(r - l, t - b);
    if (thin < THINNEST_LINE) add('line', `a line of ${thin.toFixed(2)} mm`);
    else if (isBand(mark, page) || isTile(mark)) solids.push(mark);
    else add('text', `something at ${mm(mark.box)} is none of the characters expected`);
  }
  const tile = solids.find(isTile);
  const onTile = readings.filter((r) => tile && shared(tile.box, r.mark.box) > 0);
  const letters = readings.filter((r) => !onTile.includes(r));

  checkPlaces(
    page,
    solids.filter((m) => !isTile(m)),
    add
  );
  checkType(letters, texts, add);
  // an М looks like an M: what counts is that it can be read as it should
  if (spell(onTile, 0, seal ?? '') !== onTile.length)
    add('text', `the seal says “${onTile.map((r) => r.text).join('')}”, not “${seal ?? ''}”`);
  checkWhite(readings, marks, solids, add);
  checkCode(page, code, qr, add);
  if (plan) checkPlan(marks, readings, plan, add);
  return faults;
}

/** The page as it leaves the printer, the card after the cut, and nothing in between. */
function checkBoxes({ boxes }: Page, add: Add): void {
  const same = (a: Box | undefined, b: Box) => !!a && a.every((v, i) => Math.abs(v - b[i]) < 0.01);
  const { MediaBox: media = [0, 0, 0, 0], CropBox, BleedBox, TrimBox } = boxes;
  const [l0, b0] = media;
  const { w, h, cw, ch } = sizeOf(boxes);
  if (!same([0, 0, w, h], [0, 0, cw + 2 * BLEED, ch + 2 * BLEED])) add('box', `media ${mm(media)}`);
  if (!same(BleedBox, media)) add('box', `bleed ${mm(BleedBox)}`);
  const trim: Box = [l0 + BLEED, b0 + BLEED, l0 + BLEED + cw, b0 + BLEED + ch];
  if (!same(TrimBox, trim)) add('box', `trim ${mm(TrimBox)}`);
  if (CropBox && !same(CropBox, media)) add('box', `crop ${mm(CropBox)}`);
}

function sizeOf({ MediaBox: media = [0, 0, 0, 0] }: Page['boxes']) {
  const [w, h] = [media[2] - media[0], media[3] - media[1]];
  const isUpright = h > w;
  const [cw, ch] = isUpright ? [CARD.short, CARD.long] : [CARD.long, CARD.short];
  return { w, h, cw, ch, isUpright };
}

/** Filled outlines in a few inks: anything else has no place on the page. */
function checkPaint({ marks, operators }: Page, add: Add): void {
  for (const [name, count] of operators) {
    const rule: Rule = /^(BT|ET|T.|'|"|d[01])$/.test(name)
      ? 'font'
      : /^(Do|BI|ID|EI)$/.test(name)
        ? 'image'
        : /^(rg|RG|cs|CS|scn?|SCN?|sh|ri)$/.test(name)
          ? 'colour'
          : name === 'gs'
            ? 'transparency'
            : 'unknown';
    add(rule, `operator ${name}, ${count} times`);
  }
  if (!marks.length) add('pages', 'an empty page');
  const strokes = marks.filter((m) => m.paint === 'stroke');
  if (strokes.length)
    add('line', `${strokes.length} drawn, ${strokes[0].width.toFixed(2)} mm wide`);
  if (marks.some((m) => m.isEvenOdd)) add('fill', 'by the even-odd rule');

  const colours = new Set<string>();
  for (const ink of new Set(marks.map((m) => m.ink?.join(' ') ?? ''))) {
    if (!ink) continue; // already reported with its operator
    const parts = ink.split(' ').map(Number);
    const total = parts.reduce((a, b) => a + b, 0);
    const wrong: [Rule, string][] = [];
    if (parts.length !== 4 || parts.some((v) => !(v >= 0 && v <= 1))) wrong.push(['colour', ink]);
    if (total > 3) wrong.push(['ink', `${Math.round(total * 100)} % of ink: ${ink}`]);
    if (parts.some((v) => v > 0 && v < 0.1)) wrong.push(['tint', ink]);
    if (luminance(parts) < 0.01 && parts.slice(0, 3).some(Boolean)) wrong.push(['black', ink]);
    if (COLOURS.includes(ink)) colours.add(ink);
    else if (!wrong.length && !PLAIN_INKS.includes(ink)) wrong.push(['palette', ink]);
    wrong.forEach(([rule, detail]) => add(rule, detail));
  }
  if (colours.size > 1) add('palette', `${colours.size} colours`);
}

const isStraight = ({ path }: Mark): boolean => {
  const points = pointsOf(path);
  return points.every(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return Math.abs(nextX - x) < 0.005 || Math.abs(nextY - y) < 0.005;
  });
};

/** Type stays clear of the cut. Colour does too, or runs all the way off the paper. */
function checkPlaces({ marks, boxes }: Page, bands: readonly Mark[], add: Add): void {
  const { w, h, cw, ch, isUpright } = sizeOf(boxes);
  const [sx, sy] = [
    BLEED + (cw - (isUpright ? SAFE.short : SAFE.long)) / 2,
    BLEED + (ch - (isUpright ? SAFE.long : SAFE.short)) / 2,
  ];
  for (const band of bands) if (!isStraight(band)) add('edge', `${mm(band.box)} is crooked`);
  for (const mark of marks) {
    const { box } = mark;
    const [l, b, r, t] = [box[0], box[1], w - box[2], h - box[3]];
    const sides = [
      [l, sx],
      [b, sy],
      [r, sx],
      [t, sy],
    ];
    for (const [gap, safe] of sides) {
      if (gap >= safe - 0.01) continue;
      const from = `${(gap - BLEED).toFixed(2)} mm from the cut`;
      if (!bands.includes(mark)) add('safe', `${mm(box)} is ${from}`);
      else if (Math.abs(gap) > 0.01) add('bleed', `${mm(box)} ends ${from}, inside the paper`);
    }
  }
}

/** Every line is there, once, and reads the way a line of type does. */
function checkType(letters: readonly Reading[], texts: readonly string[], add: Add): void {
  const small = letters.filter((r) => r.size < SMALLEST_TYPE - 0.01);
  if (small.length)
    add('type size', `${small.map((r) => r.text).join('')} at ${small[0].size.toFixed(2)} pt`);
  const { flows, missing, stray } = assign(letters, texts);
  for (const text of missing) add('text', `“${text}” is missing`);
  if (stray.length)
    add('text', `nobody asked for “${stray.map((r) => r.text).join('')}”, or not in this order`);
  for (const flow of flows) for (const what of follow(flow, flows)) add('setting', what);
}

/** Nothing runs into anything else, and nothing is painted over it. */
function checkWhite(
  readings: readonly Reading[],
  marks: readonly Mark[],
  solids: readonly Mark[],
  add: Add
): void {
  const things = readings.map((reading) => ({
    reading,
    box: reading.mark.box,
    lines: flatten(reading.mark.path),
  }));
  for (const [i, a] of things.entries())
    for (const b of things.slice(i + 1)) {
      const pair = `${a.reading.text} and ${b.reading.text}`;
      const white = apart(a, b, WHITE.rows);
      if (!white) add('overlap', pair);
      if (!white || white === Infinity) continue;
      const em = (Math.min(a.reading.size, b.reading.size) * 25.4) / 72;
      const isWide = [a, b].every(({ reading }) => /^(zen|sans|serif|ship|ud)/.test(reading.face));
      const isRow = Math.abs(a.reading.base - b.reading.base) < 0.2 * em;
      const least = isRow ? (isWide ? WHITE.wide : WHITE.latin) * em : WHITE.rows;
      if (white < least) add('white', `${pair}: ${white.toFixed(2)} mm`);
    }

  for (const { reading, lines } of things) {
    if (!reading.mark.ink || reading.mark.ink.some(Boolean)) continue;
    const thick = thinnest(lines);
    if (thick < THINNEST_WHITE) add('thin', `${reading.text}: ${thick.toFixed(2)} mm`);
  }

  const order = new Map(marks.map((mark, i) => [mark, i]));
  const isLater = (a: Mark, b: Mark) => order.get(a)! > order.get(b)!;
  for (const { mark, text } of readings) {
    for (const other of marks)
      if (!readings.some((r) => r.mark === other) && isLater(other, mark))
        if (shared(other.box, mark.box) > 0) add('overlap', `${text} is painted over`);
    const under = solids.filter((m) => isLater(mark, m) && shared(m.box, mark.box) > 0);
    if (under.some((m) => shared(m.box, mark.box) < 0.999)) add('overlap', `${text} and an edge`);
    if (!mark.ink) continue; // already reported with its operator
    const back = under[under.length - 1]?.ink ?? [0, 0, 0, 0];
    const [dark, light] = [luminance(mark.ink), luminance(back)].sort((a, b) => a - b);
    if ((light + 0.05) / (dark + 0.05) < 3) add('contrast', `${text} on its background`);
  }
}

function checkCode(
  { marks, boxes }: Page,
  code: ReturnType<typeof readQr>,
  wanted: string | undefined,
  add: Add
): void {
  if (wanted === undefined || !code) {
    if (code) add('qr content', 'there is a code nobody asked for');
    if (wanted !== undefined) add('qr content', 'there is no code');
    return;
  }
  const { w, h } = sizeOf(boxes);
  const { box, modules, unit } = code;
  const side = Math.min(box[2] - box[0], box[3] - box[1]);
  const least = modules >= DENSE ? QR.dense : QR.size;
  if (side < least - 0.01) add('qr size', `${side.toFixed(1)} mm for ${modules} squares a side`);
  if (unit < QR.square - 0.001 || !code.clean)
    add('qr squares', `squares of ${unit.toFixed(3)} mm`);
  if (code.seams) add('qr seams', 'squares painted side by side');
  if (code.marks.some((m) => m.ink?.join() !== '0,0,0,1')) add('qr ink', 'not plain black');
  const gap = QR.border * unit - 0.01;
  const quiet: Box = [box[0] - gap, box[1] - gap, box[2] + gap, box[3] + gap];
  if (marks.some((m) => !code.marks.includes(m) && shared(m.box, quiet) > 0))
    add('qr border', 'something is closer than 4 squares');
  if (quiet[0] < BLEED || quiet[1] < BLEED || quiet[2] > w - BLEED || quiet[3] > h - BLEED)
    add('qr border', 'the cut is closer than 4 squares');
  if (code.content !== wanted) add('qr content', `reads “${code.content}”, not “${wanted}”`);
}

const pointsOf = (path: readonly Step[]): Point[] =>
  path.flatMap((step) => step.slice(1) as Point[]);

/** Outline by outline: the planned shape, in its place and ink, drawing the planned character. */
function checkPlan(
  marks: readonly Mark[],
  readings: readonly Reading[],
  { shapes, height }: Card,
  add: Add
): void {
  const planned = shapes.flatMap((shape) =>
    shape.outlines.map((outline, i) => ({ shape, outline, letter: shape.letters?.[i] }))
  );
  if (planned.length !== marks.length)
    add('plan', `${marks.length} outlines instead of ${planned.length}`);
  for (const [i, { shape, outline, letter }] of planned.entries()) {
    const mark = marks[i];
    if (!mark) return;
    const name = letter ?? shape.kind;
    const off = furthest(
      pointsOf(mark.path),
      pointsOf(asSteps(outline)).map(([x, y]): Point => [x + BLEED, height + BLEED - y])
    );
    if (off > 0.002) add('plan', `${name} is ${off.toFixed(3)} mm from its place`);
    if (mark.ink?.join() !== shape.ink.cmyk.join()) add('plan', `${name} is in another ink`);
    if (!letter) continue;
    const reading = readings.find((r) => r.mark === mark);
    if (!reading?.texts.includes(letter))
      add('plan', `${name} looks like ${reading?.text ?? 'nothing we know'}`);
    else if (Math.abs(reading.size - shape.size!) > 0.02)
      add('plan', `${name} is ${reading.size.toFixed(2)} pt`);
  }
}

/** The largest distance between two lists of points, in mm. */
export function furthest(a: readonly Point[], b: readonly Point[]): number {
  if (a.length !== b.length) return Infinity;
  return Math.max(0, ...a.map(([x, y], i) => Math.hypot(x - b[i][0], y - b[i][1])));
}

/** How much of the smaller box the two have in common, from 0 to 1. */
function shared(a: Box, b: Box): number {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  const area = ([l, bottom, r, t]: Box) => (r - l) * (t - bottom);
  return (w * h) / Math.min(area(a), area(b));
}

/** Rough brightness of an ink on white paper, from 0 to 1. */
function luminance([c, m, y, k]: readonly number[]): number {
  const [r, g, b] = [c, m, y].map((v) => ((1 - v) * (1 - k)) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
