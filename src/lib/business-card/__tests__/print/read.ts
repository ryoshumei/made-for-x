/**
 * Reads a finished PDF the way a print shop's software would: every page box,
 * every mark with its ink, and everything else that is in the file. It shares
 * no code with the part that writes the PDF.
 */
import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFStream,
  decodePDFRawStream,
  type PDFObject,
} from 'pdf-lib';
import type { Cmd } from '../../types';

export type Point = readonly [x: number, y: number];
export type Step =
  | readonly ['M', Point]
  | readonly ['L', Point]
  | readonly ['C', Point, Point, Point]
  | readonly ['Z'];
/** A planned outline the way a PDF has it: its curves raised to cubic ones. */
export function asSteps(outline: readonly Cmd[]): Step[] {
  let pen: Point = [0, 0];
  return outline.map((s): Step => {
    if (s[0] === 'Z') return ['Z'];
    const from = pen;
    pen = [s[s.length - 2] as number, s[s.length - 1] as number];
    if (s[0] === 'C') return ['C', [s[1], s[2]], [s[3], s[4]], pen];
    if (s[0] !== 'Q') return [s[0], pen];
    const near = ([x, y]: Point): Point => [x + (2 / 3) * (s[1] - x), y + (2 / 3) * (s[2] - y)];
    return ['C', near(from), near(pen), pen];
  });
}

/** Left, bottom, right, top. */
export type Box = readonly [number, number, number, number];

/** One painted path, in millimetres from the page's lower left corner, y up. */
export interface Mark {
  paint: 'fill' | 'stroke';
  /** Filled by the even-odd rule, which leaves holes where strokes cross. */
  isEvenOdd?: true;
  /** Cyan, magenta, yellow, black from 0 to 1; null when it isn't CMYK or grey. */
  ink: readonly number[] | null;
  /** Of a stroke. */
  width: number;
  path: Step[];
  box: Box;
}

export interface Page {
  /** In millimetres; undefined when the page doesn't say. */
  boxes: Partial<Record<'MediaBox' | 'CropBox' | 'BleedBox' | 'TrimBox' | 'ArtBox', Box>>;
  marks: Mark[];
  /** Operators that don't belong to painting paths in CMYK, with how often they occur. */
  operators: Map<string, number>;
}

/** One key of one dictionary, wherever it is in the file. */
export interface Entry {
  key: string;
  value: PDFObject;
  owner: PDFDict;
}

export interface File {
  version: string;
  encrypted: boolean;
  /** What is wrong with the file itself, before looking at its pages. */
  broken: string[];
  pages: Page[];
  entries: Entry[];
  /** The whole file as text, streams unpacked. */
  text: string;
}

const MM = 25.4 / 72;
const latin1 = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1');

export async function readPdf(bytes: Uint8Array): Promise<File> {
  const raw = latin1(bytes);
  const version = /^%PDF-(\d\.\d)/.exec(raw)?.[1] ?? '';
  const broken = version ? [...table(raw), ...lengths(raw)] : ['no PDF header'];
  const text = raw.replace(/stream\r?\n[\s\S]*?endstream/g, ''); // packed streams are noise
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch (error) {
    broken.push(`can't be opened: ${error}`);
    return { version, encrypted: false, broken, pages: [], entries: [], text };
  }
  const encrypted = !!doc.context.trailerInfo.Encrypt;
  const file: File = { version, encrypted, broken, pages: [], entries: [], text };

  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    collect(object, file.entries);
    if (object instanceof PDFRawStream && !encrypted) file.text += latin1(unpack(object));
  }
  if (encrypted) return file; // its streams are noise without the password
  for (const page of doc.getPages()) {
    const { node } = page;
    const boxes: Page['boxes'] = {};
    for (const name of ['MediaBox', 'CropBox', 'BleedBox', 'TrimBox', 'ArtBox'] as const) {
      const box = node.lookupMaybe(PDFName.of(name), PDFArray);
      if (box) boxes[name] = numbers(box).map((v) => v * MM) as unknown as Box;
    }
    const [left, bottom] = boxes.MediaBox ?? [0, 0];
    const contents = node.Contents();
    const streams =
      contents instanceof PDFArray
        ? contents.asArray().map((ref) => doc.context.lookup(ref))
        : [contents];
    const code = streams
      .map((s) => (s instanceof PDFRawStream ? latin1(unpack(s)) : ''))
      .join('\n');
    file.pages.push({ boxes, ...paint(code, [MM, 0, 0, MM, -left, -bottom]) });
  }
  return file;
}

const unpack = (stream: PDFRawStream): Uint8Array => decodePDFRawStream(stream).decode();
const numbers = (array: PDFArray): number[] =>
  array.asArray().map((v) => (v instanceof PDFNumber ? v.asNumber() : NaN));

function collect(object: PDFObject, entries: Entry[]): void {
  if (object instanceof PDFStream) collect(object.dict, entries);
  if (object instanceof PDFArray) for (const item of object.asArray()) collect(item, entries);
  if (object instanceof PDFDict)
    for (const [name, value] of object.entries()) {
      entries.push({ key: name.decodeText(), value, owner: object });
      collect(value, entries);
    }
}

export const isTrue = (value: PDFObject): boolean =>
  value instanceof PDFBool && value.asBoolean() === true;

/** The table at the end must point at every object, or a strict reader gives up. */
function table(raw: string): string[] {
  const start = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(raw);
  if (!start) return ['no table of objects at the end'];
  const at = Number(start[1]);
  if (!raw.startsWith('xref', at)) return []; // a compressed table; pdf-lib has read it
  const out: string[] = [];
  const lines = raw.slice(at).split('\n');
  for (let i = 1; /^\d+ \d+\s*$/.test(lines[i]); ) {
    const [first, count] = lines[i].trim().split(' ').map(Number);
    for (let n = 0; n < count; n++) {
      const row = /^(\d{10}) \d{5} ([nf])/.exec(lines[i + 1 + n]);
      if (!row) return [...out, `row ${first + n} of the table is damaged`];
      if (row[2] === 'n' && !raw.startsWith(`${first + n} 0 obj`, Number(row[1])))
        out.push(`object ${first + n} isn't where the table says`);
    }
    i += 1 + count;
  }
  return out;
}

/** Each stream must be as long as it says, or a strict reader stops half way. */
function lengths(raw: string): string[] {
  return [...raw.matchAll(/\/Length (\d+)[^<>]*>>\s*?stream\r?\n/g)].flatMap((found) => {
    const end = found.index + found[0].length + Number(found[1]);
    return /^\r?\n?endstream/.test(raw.slice(end, end + 12)) ? [] : ['a stream of another length'];
  });
}

// ---- the page's drawing program

type Matrix = [number, number, number, number, number, number];
const times = (m: number[], [a, b, c, d, e, f]: Matrix): Matrix => [
  m[0] * a + m[1] * c,
  m[0] * b + m[1] * d,
  m[2] * a + m[3] * c,
  m[2] * b + m[3] * d,
  m[4] * a + m[5] * c + e,
  m[4] * b + m[5] * d + f,
];

interface State {
  matrix: Matrix;
  fill: number[] | null;
  stroke: number[] | null;
  width: number;
}

function paint(code: string, page: Matrix): Pick<Page, 'marks' | 'operators'> {
  const marks: Mark[] = [];
  const operators = new Map<string, number>();
  const saved: State[] = [];
  let now: State = { matrix: page, fill: [0, 0, 0, 1], stroke: [0, 0, 0, 1], width: 1 };
  let path: Step[] = [];
  let pen: Point = [0, 0];
  let start: Point = [0, 0];
  let args: string[] = [];

  const at = (i: number): Point => {
    const [a, b, c, d, e, f] = now.matrix;
    const [x, y] = [Number(args[i]), Number(args[i + 1])];
    return [a * x + c * y + e, b * x + d * y + f];
  };
  const done = (paints: Mark['paint'][], isEvenOdd = false) => {
    for (const how of paints) {
      if (!path.length) continue;
      const [a, b, c, d] = now.matrix;
      marks.push({
        paint: how,
        ink: how === 'fill' ? now.fill : now.stroke,
        width: how === 'stroke' ? now.width * Math.sqrt(Math.abs(a * d - b * c)) : 0,
        path,
        box: boundsOf(path),
        ...(isEvenOdd && how === 'fill' && { isEvenOdd }),
      });
    }
    path = [];
  };
  const all = () => args.map(Number);
  const known: Record<string, () => void> = {
    q: () => saved.push({ ...now }),
    Q: () => (now = saved.pop() ?? now),
    cm: () => (now.matrix = times(all(), now.matrix)),
    w: () => (now.width = Number(args[0])),
    m: () => path.push(['M', (start = pen = at(0))]),
    l: () => path.push(['L', (pen = at(0))]),
    c: () => path.push(['C', at(0), at(2), (pen = at(4))]),
    v: () => path.push(['C', pen, at(0), (pen = at(2))]),
    y: () => path.push(['C', at(0), at(2), (pen = at(2))]),
    h: () => {
      path.push(['Z']);
      pen = start;
    },
    re: () => {
      const [x, y, w, h] = all();
      const corners = [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ].map((p) => {
        args = p.map(String);
        return at(0);
      });
      corners.forEach((p, i) => path.push([i ? 'L' : 'M', p]));
      path.push(['Z']);
    },
    f: () => done(['fill']),
    'f*': () => done(['fill'], true),
    F: () => done(['fill']),
    S: () => done(['stroke']),
    s: () => done(['stroke']),
    B: () => done(['fill', 'stroke']),
    'B*': () => done(['fill', 'stroke'], true),
    b: () => done(['fill', 'stroke']),
    'b*': () => done(['fill', 'stroke'], true),
    n: () => done([]),
    k: () => (now.fill = all()),
    K: () => (now.stroke = all()),
    g: () => (now.fill = [0, 0, 0, 1 - Number(args[0])]),
    G: () => (now.stroke = [0, 0, 0, 1 - Number(args[0])]),
  };
  for (const token of tokens(code)) {
    if (/^([-+.\d]|[/(<[])/.test(token)) {
      args.push(token);
      continue;
    }
    const act = Object.hasOwn(known, token) ? known[token] : undefined;
    if (act) act();
    else operators.set(token, (operators.get(token) ?? 0) + 1);
    // any other way to pick a colour: what follows is painted in something else
    if (/^(rg|cs|sc|scn)$/.test(token)) now.fill = null;
    if (/^(RG|CS|SC|SCN)$/.test(token)) now.stroke = null;
    args = [];
  }
  return { marks, operators };
}

/** Numbers, names, strings, arrays and operators. What lies in an inline image is skipped. */
function* tokens(code: string): Generator<string> {
  const token =
    /\s+|%[^\r\n]*|(\((?:\\[\s\S]|[^()\\])*\)|<<|>>|<[\dA-Fa-f\s]*>|\[[^\]]*\]|\/[^\s()<>[\]/%]*|[^\s()<>[\]/%]+)/y;
  while (token.lastIndex < code.length) {
    const from = token.lastIndex;
    const match = token.exec(code);
    if (!match) {
      token.lastIndex = from + 1;
      yield code[from];
    } else if (match[1] === 'ID') {
      const end = code.slice(token.lastIndex).search(/\sEI(\s|$)/);
      token.lastIndex = end < 0 ? code.length : token.lastIndex + end;
    } else if (match[1]) yield match[1];
  }
}

/** Exact edges of a path: a curve reaches furthest where its slope is zero. */
export function boundsOf(path: Step[]): Box {
  let [l, b, r, t] = [Infinity, Infinity, -Infinity, -Infinity];
  let pen: Point = [0, 0];
  const see = ([x, y]: Point) => {
    [l, b, r, t] = [Math.min(l, x), Math.min(b, y), Math.max(r, x), Math.max(t, y)];
  };
  for (const step of path) {
    if (step[0] === 'Z') continue;
    if (step[0] === 'C') {
      const [, p, q, end] = step;
      for (const axis of [0, 1])
        for (const u of flat(pen[axis], p[axis], q[axis], end[axis])) see(cubic(pen, p, q, end, u));
      pen = end;
    } else pen = step[1];
    see(pen);
  }
  return [l, b, r, t];
}

export function cubic(a: Point, b: Point, c: Point, d: Point, u: number): Point {
  const v = 1 - u;
  const mix = (i: 0 | 1) =>
    v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i];
  return [mix(0), mix(1)];
}

function flat(p0: number, p1: number, p2: number, p3: number): number[] {
  const [a, b, c] = [p3 - 3 * p2 + 3 * p1 - p0, 2 * (p2 - 2 * p1 + p0), p1 - p0];
  let roots: number[];
  if (Math.abs(a) < 1e-9) roots = Math.abs(b) < 1e-12 ? [] : [-c / b];
  else {
    const d = b * b - 4 * a * c;
    roots = d < 0 ? [] : [(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)];
  }
  return roots.filter((u) => u > 0 && u < 1);
}
