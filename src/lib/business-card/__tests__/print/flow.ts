/**
 * Follows printed characters the way an eye does. Every character has to
 * belong to one of the expected texts, once, and stand where the one before
 * it leads: on the same line, at the same size, with a space where one was
 * typed and none where there wasn't. The limits are measured on good cards.
 */
import { isLatinFace, type Reading } from './glyphs';
import { cubic, type Box, type Point, type Step } from './read';

/** The words the design puts before a number, and what else they may be shortened to. */
const LABELS: Record<string, readonly string[]> = {
  TEL: ['TEL', 'T'],
  Tel: ['Tel', 'T'],
  携帯: ['携帯', 'M'],
  Mobile: ['Mobile', 'M'],
  FAX: ['FAX', 'F'],
  Fax: ['Fax', 'F'],
};

/** Every way a line may be printed: with its short label, or with the comma after a job title. */
export function spellings(text: string): string[] {
  const [, label, number] = /^(\S+) ([(+\d].*)$/.exec(text) ?? [];
  if (label && Object.hasOwn(LABELS, label)) return LABELS[label].map((l) => `${l} ${number}`);
  return /[A-Za-z]$/.test(text) && !/@|\w\.\w/.test(text) ? [text, `${text},`] : [text];
}

/** One expected text and the characters that print it. */
export interface Flow {
  text: string;
  readings: Reading[];
}

const bare = (text: string) => text.replace(/ /g, '');

/** How many letters of `text` this reading covers at `from`; 0 when it is something else. */
const covers = ({ texts }: Reading, text: string, from: number): number =>
  Math.max(0, ...texts.filter((t) => text.startsWith(t, from)).map((t) => t.length));

/** How far the readings from `at` on spell this text, or null if they don't. */
export function spell(readings: readonly Reading[], at: number, text: string): number | null {
  let from = 0;
  let end = at;
  while (from < text.length) {
    const step = end < readings.length ? covers(readings[end], text, from) : 0;
    if (!step) return null;
    from += step;
    end++;
  }
  return end;
}

/**
 * Give every reading to one text and every text its readings, in the order in
 * which they were painted. What is left over on either side is a fault.
 */
export function assign(
  readings: readonly Reading[],
  texts: readonly string[]
): { flows: Flow[]; missing: string[]; stray: Reading[] } {
  const flows: Flow[] = [];
  const search = (at: number, open: readonly string[]): boolean => {
    if (at === readings.length) return !open.length;
    for (const text of new Set(open))
      for (const spelling of spellings(text)) {
        const end = spell(readings, at, bare(spelling));
        if (end === null) continue;
        flows.push({ text: spelling, readings: readings.slice(at, end) });
        const rest = [...open];
        rest.splice(rest.indexOf(text), 1);
        if (search(end, rest)) return true;
        flows.pop();
      }
    return false;
  };
  if (search(0, texts)) return { flows, missing: [], stray: [] };

  // something is wrong: find each text wherever it is, and see what remains
  const free = [...readings];
  const missing: string[] = [];
  for (const text of [...texts].sort((a, b) => b.length - a.length)) {
    const found = spellings(text)
      .sort((a, b) => b.length - a.length)
      .some((spelling) => {
        for (let at = 0; at < free.length; at++) {
          const end = spell(free, at, bare(spelling));
          if (end === null) continue;
          flows.push({ text: spelling, readings: free.splice(at, end - at) });
          return true;
        }
        return false;
      });
    if (!found) missing.push(text);
  }
  return { flows, missing, stray: free };
}

// ---- one line of type

/** A character, or two digits in one square, on the way along its line. All in mm. */
interface Cell {
  text: string;
  from: number;
  to: number;
  /** The line it sits on: the baseline, or the middle of a column. */
  axis: number;
  /** Where its ink starts and ends along the line. */
  ink: readonly [number, number];
  em: number;
  /** Not on its side in a row, and the right way round in a column. */
  isUpright: boolean;
  isWide: boolean;
  /** A space was typed before it. */
  isSpaced: boolean;
  reading: Reading;
}

const PT = 25.4 / 72;
const KANJI = /^\p{Script=Han}/u;

/** Whether a space was typed before each reading. */
function spaces({ text, readings }: Flow): boolean[] {
  let from = 0;
  return readings.map((reading) => {
    const isSpaced = text[from] === ' ';
    if (isSpaced) from++;
    from += covers(reading, text, from);
    return isSpaced;
  });
}

function across(flow: Flow): Cell[] {
  const spaced = spaces(flow);
  return flow.readings.map((reading, i): Cell => {
    const { text, start, advance, base, size, turned, mark } = reading;
    return {
      ...{ text, reading, from: start, to: start + advance, axis: base, em: size * PT },
      ...{ ink: [mark.box[0], mark.box[2]], isSpaced: spaced[i] },
      ...{ isUpright: !turned, isWide: !isLatinFace(reading.face) },
    };
  });
}

/** In a column kanji fill a square each, Latin words lie on their side, short ones stand. */
function down(flow: Flow): Cell[] {
  const spaced = spaces(flow);
  const cells: Cell[] = [];
  for (const [i, reading] of flow.readings.entries()) {
    const { text, advance, size, turned, mark, face } = reading;
    const { start, base } = reading.inColumn ?? reading;
    const em = size * PT;
    const ink = [-mark.box[3], -mark.box[1]] as const;
    const same = { text, reading, em, ink, isSpaced: spaced[i] };
    if (turned)
      // lying down, its baseline is left of the middle and `start` counts downwards
      cells.push({
        ...same,
        ...{ from: start, to: start + advance, axis: base + 0.35 * em },
        ...{ isUpright: true, isWide: false },
      });
    else if (!isLatinFace(face))
      cells.push({
        ...same,
        ...{ from: -base - 0.88 * em, to: -base + 0.12 * em, axis: start + advance / 2 },
        ...{ isUpright: true, isWide: true },
      });
    else {
      const last = cells[cells.length - 1];
      const isPair =
        /^\d$/.test(text) &&
        /^\d$/.test(last?.text ?? '') &&
        !last.reading.turned &&
        Math.abs(last.reading.base - base) < 0.02;
      const cell = {
        ...same,
        ...{ from: -base - 0.7 * em, to: -base, axis: (mark.box[0] + mark.box[2]) / 2 },
        ...{ isUpright: true, isWide: false },
      };
      if (isPair) {
        cells.pop();
        const axis = (last.reading.start + start + advance) / 2;
        cells.push({ ...last, text: last.text + text, axis });
      } else cells.push(cell);
    }
  }
  return cells;
}

/** Signs that never begin a row of Japanese, and those that never end one. */
const NOT_FIRST = /^[ーぁぃぅぇぉっゃゅょァィゥェォッャュョヶ々、。，．・）」』】)\-.,]/;
const NOT_LAST = /^[（「『【(〒]/;

/** How far apart two neighbours stand at most and at least, in em. Measured on good cards. */
const LIMITS = {
  /** No space typed: closed up around kana and signs, opened by letterspacing. */
  tight: { least: -0.55, most: 0.31 },
  /** A space between two words, or between two names. */
  space: { least: 0.15, most: 0.8 },
  /** Beside kana and signs the squares may nearly meet, but not their ink: no pair without a space has as much. */
  ink: 0.42,
  /** After a label, whose numbers line up under each other. */
  label: { least: 0.15, most: 2.8 },
  /** From one row to the next. */
  row: { least: 0.95, most: 2.6 },
};

/** Whether the characters of a text stand where a reader expects them, among the others of its page. */
export function follow(flow: Flow, page: readonly Flow[] = []): string[] {
  if (flow.readings.length < 2) return [];
  const asRow = judge(across(flow), flow);
  if (!asRow.length) return [];
  const column = down(flow);
  const isReading = page.some((other) => other !== flow && isFurigana(column, down(other)));
  const asColumn = judge(column, flow, isReading);
  return asColumn.length < asRow.length ? asColumn : asRow;
}

/**
 * A reading that runs down on the right of its name: each word in the middle of
 * a word of the name, and so as far from the next one as the name wants it.
 */
function isFurigana(small: readonly Cell[], big: readonly Cell[]): boolean {
  const middles = (cells: readonly Cell[]) => {
    const starts = cells.flatMap((c, i) => (!i || c.isSpaced ? [i] : []));
    return starts.map(
      (at, n) => (cells[at].ink[0] + cells[(starts[n + 1] ?? cells.length) - 1].ink[1]) / 2
    );
  };
  const isColumn = (cells: readonly Cell[]) =>
    cells.every(({ axis }) => Math.abs(axis - cells[0].axis) < 0.02);
  if (!big.length || !isColumn(small) || !isColumn(big)) return false;
  const white = small[0].axis - big[0].axis - (small[0].em + big[0].em) / 2;
  const [words, names] = [middles(small), middles(big)];
  return (
    small[0].em < big[0].em &&
    white > 0 &&
    white < 0.3 * big[0].em &&
    words.length > 1 &&
    words.length === names.length &&
    words.every((at, i) => Math.abs(at - names[i]) < 0.05)
  );
}

function judge(cells: Cell[], { text }: Flow, isReading = false): string[] {
  const faults: string[] = [];
  const add = (cell: Cell, what: string) => faults.push(`“${cell.text}” in “${text}” ${what}`);
  const isLabelled = Object.values(LABELS).some((all) => all.includes(text.split(' ')[0]));
  // a column's next one is to its left, a row's below it; both count upwards on the page
  const starts: number[] = [cells[0].ink[0]];
  let rowStart = cells[0];
  for (const [i, after] of cells.entries()) {
    if (!after.isUpright) add(after, 'lies on its side');
    if (!i) continue;
    const before = cells[i - 1];
    const em = after.em;
    if (Math.abs(em - before.em) > 0.02) add(after, `is ${after.reading.size.toFixed(1)} pt`);
    const isHyphen =
      (/^[-–]$/.test(after.text) && /\d$/.test(before.text)) ||
      (/^[-–]$/.test(before.text) && /^\d/.test(after.text));
    const off = Math.abs(after.axis - before.axis);
    if (off < (isHyphen ? 0.16 * em : 0.02)) {
      const gap = (after.from - before.to) / em;
      const isAfterLabel =
        isLabelled && after.isSpaced && !cells.slice(1, i).some((c) => c.isSpaced);
      const { least, most } = !after.isSpaced
        ? LIMITS.tight
        : isAfterLabel
          ? LIMITS.label
          : { ...LIMITS.space, ...(isReading && { most: Infinity }) };
      const white = (after.ink[0] - before.ink[1]) / em;
      const isSeen =
        after.isSpaced && ![before, after].every((c) => KANJI.test(c.text)) && white >= LIMITS.ink;
      // some fonts draw a mark like ゛ outside its square: then it is as far away as its ink
      if ((gap < least && !isSeen) || Math.min(gap, white) > most)
        add(after, `stands ${gap.toFixed(2)} em after “${before.text}”`);
      if (after.isSpaced) starts.push(after.ink[0]);
      continue;
    }
    // a new row: below the one before, and lined up with something
    const pitch = (rowStart.axis - after.axis) / em;
    const lift = isHyphen ? 0.16 : 0.01;
    if (pitch < LIMITS.row.least - lift || pitch > LIMITS.row.most) {
      add(after, `is ${off.toFixed(2)} mm off its line`);
      continue;
    }
    if (!after.isSpaced && (NOT_FIRST.test(after.text) || NOT_LAST.test(before.text)))
      if (!/^[.]/.test(after.text)) add(after, 'must not begin a row');
    const next = cells.findIndex((c, n) => n > i && Math.abs(c.axis - after.axis) > 0.2 * em);
    const last = cells[next < 0 ? cells.length - 1 : next - 1];
    const isLinedUp =
      starts.some((start) => Math.abs(start - after.ink[0]) < 0.02) ||
      Math.abs(last.ink[1] - before.ink[1]) < 0.02;
    if (!isLinedUp) add(after, 'begins a row that lines up with nothing');
    rowStart = after;
  }
  return faults;
}

// ---- white between outlines

/** The outline as short straight pieces. */
export function flatten(path: readonly Step[]): [Point, Point][] {
  const out: [Point, Point][] = [];
  let pen: Point = [0, 0];
  let start: Point = [0, 0];
  const to = (end: Point) => {
    if (end[0] !== pen[0] || end[1] !== pen[1]) out.push([pen, end]);
    pen = end;
  };
  for (const step of path)
    if (step[0] === 'M') pen = start = step[1];
    else if (step[0] === 'Z') to(start);
    else if (step[0] === 'L') to(step[1]);
    else {
      const from = pen;
      for (let i = 1; i <= 6; i++) to(cubic(from, step[1], step[2], step[3], i / 6));
    }
  return out;
}

/** Whether a point is painted, by the rule that counts how often the outline runs around it. */
function isPainted([x, y]: Point, lines: readonly [Point, Point][]): boolean {
  let turns = 0;
  for (const [a, b] of lines)
    if (a[1] > y !== b[1] > y && a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) > x)
      turns += b[1] > a[1] ? 1 : -1;
  return turns !== 0;
}

/** The smallest distance between two outlines in mm, 0 when they meet; Infinity beyond `far`. */
export function apart(
  a: { box: Box; lines: [Point, Point][] },
  b: { box: Box; lines: [Point, Point][] },
  far: number
): number {
  const between = (p: Box, q: Box) =>
    Math.hypot(Math.max(0, p[0] - q[2], q[0] - p[2]), Math.max(0, p[1] - q[3], q[1] - p[3]));
  if (between(a.box, b.box) > far) return Infinity;
  if (isPainted(a.lines[0][0], b.lines) || isPainted(b.lines[0][0], a.lines)) return 0;
  const boxOf = ([p, q]: [Point, Point]): Box => [
    Math.min(p[0], q[0]),
    Math.min(p[1], q[1]),
    Math.max(p[0], q[0]),
    Math.max(p[1], q[1]),
  ];
  let least = far;
  const near = (lines: [Point, Point][], box: Box) =>
    lines.map((line) => [line, boxOf(line)] as const).filter(([, own]) => between(own, box) <= far);
  const others = near(b.lines, a.box);
  for (const [one, oneBox] of near(a.lines, b.box))
    for (const [other, otherBox] of others) {
      if (between(oneBox, otherBox) >= least) continue;
      if (cross(one, other)) return 0;
      least = Math.min(
        least,
        toLine(one[0], other),
        toLine(one[1], other),
        toLine(other[0], one),
        toLine(other[1], one)
      );
    }
  return least < far ? least : Infinity;
}

const side = ([a, b]: [Point, Point], p: Point) =>
  Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
const cross = (a: [Point, Point], b: [Point, Point]) =>
  side(a, b[0]) !== side(a, b[1]) && side(b, a[0]) !== side(b, a[1]);

function toLine([x, y]: Point, [[ax, ay], [bx, by]]: [Point, Point]): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
