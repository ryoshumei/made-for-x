import type { Faces, Fonts } from '../fonts/store';
import { leastSize } from '../fonts/fine';
import { BLACK, GREY, WHITE } from '../inks';
import { charsOf } from '../lines/pauses';
import { QR_SIZE, QUIET, type Qr } from '../qr';
import { hasJapanese, textOf, type Char } from '../text';
import { PT, WORD_GAP, draw, setColumn, setLine, type Drawn, type Line } from '../typeset';
import type { Box, Cmd, Field, Ink, Shape } from '../types';
import { breakLines } from './breaks';
import type { Said, Words } from './words';

/**
 * How closely a card is set. The calm setting comes first; a card with more to
 * say lets lines share a row, then uses smaller type (never under 7 pt), then
 * closer lines. The first setting where everything fits wins.
 */
export interface Step {
  /** Small type, in points. */
  size: number;
  /** Phone numbers may share a row, and so may mail and website. */
  shared: boolean;
  /** Baseline to baseline, in em. */
  leading: number;
  tight: boolean;
}

export const STEPS: readonly Step[] = [
  { size: 7.5, shared: false, leading: 1.62, tight: false },
  { size: 7.5, shared: true, leading: 1.62, tight: false },
  { size: 7.25, shared: true, leading: 1.58, tight: false },
  { size: 7, shared: true, leading: 1.55, tight: false },
  { size: 7, shared: true, leading: 1.42, tight: true },
];

/** No type is smaller than this, in points: the shops ask for it. */
export const SMALLEST = Math.min(...STEPS.map(({ size }) => size));
/** Names shrink to fit, down to this many points. */
const SMALLEST_NAME = 10.5;
/** Baseline to baseline of a name on two rows, in em. */
export const NAME_LEADING = 1.08;
/** White between two columns of one text, in em. */
const COLUMN_GAP = 0.55;
/** Letterspacing of small type, in em. */
const SMALL = 0.02;
/** How far text must stay from the cut: the shop's safe area is 86 x 49 mm of 91 x 55. */
export const SAFE = { long: 2.5, short: 3 } as const;
/** Least air between two blocks, side by side and one above the other, in mm. */
const AIR = { x: 2.4, y: 2, tight: 1.2 } as const;
/**
 * Least white between the ink of two rows of one block, in mm: accents reach
 * above the capitals and descenders below the line. More of it around a name.
 */
const CLEAR = { rows: 0.4, name: 1 } as const;
/** Worse than any small name: a mail address cut in two although a closer setting has room. */
const BROKEN = 10;
/** Lines that are read out or typed by someone else, and so should stay in one piece. */
const WHOLE = new Set<Field>(['tel', 'mobile', 'fax', 'mail', 'url']);

const LABELS: Partial<Record<Field, { ja: string; en: string; short: string }>> = {
  tel: { ja: 'TEL', en: 'Tel', short: 'T' },
  mobile: { ja: '携帯', en: 'Mobile', short: 'M' },
  fax: { ja: 'FAX', en: 'Fax', short: 'F' },
};

/** What the label before a number may say, so that the faces are picked with it in mind. */
export function labelsOf(field: Field, latin: boolean): Char[] {
  const label = LABELS[field];
  return label ? charsOf(field, `${latin ? label.en : label.ja} ${label.short}`) : [];
}

/** Contact lines in their usual order; the inner lists may share a row. */
export const CONTACT: Field[][] = [['addr'], ['tel', 'mobile', 'fax'], ['mail', 'url', 'sns']];

/** Kanji names are set with air between the characters. Letters read worse that way. */
const spacing = (field: Field, chars: readonly Char[], tracking: number = SMALL): number =>
  field === 'name' && !hasJapanese(chars) ? 0 : tracking;

/** The words of a line, without the spaces between them. */
function wordsIn(chars: readonly Char[]): Char[][] {
  const words: Char[][] = [[]];
  for (const c of chars) {
    if (c.script === 'space') words.push([]);
    else words[words.length - 1].push(c);
  }
  return words.filter((word) => word.length);
}

/** How far capitals or kanji rise above the baseline, in em. Accents don't count here. */
export const rise = (chars: readonly Char[]): number => (hasJapanese(chars) ? 0.83 : 0.7);

interface Part {
  field: Field;
  line: Line;
  ink: Ink;
  isLabel?: true;
  isApart?: true;
  /** The line's origin from the row's, in mm. */
  x: number;
  y: number;
}

/** Type that sits on one baseline, or runs down one column. */
export interface Row {
  parts: Part[];
  size: number;
  /** Ink edge to ink edge along the text, in mm. */
  length: number;
  /** What it says; for a row that is shared, what its first part says. */
  chars: readonly Char[];
  /** Capitals or kanji above the baseline, in mm. Rows are aligned by this. */
  rise: number;
  /** The ink's real reach above and below the baseline, in mm. Rows keep apart by this. */
  up: number;
  down: number;
  /** Lines that are wider than the room they were given. */
  over: Field[];
  /** Part of a number or an address that had to be cut in two. */
  isBroken?: true;
}

export interface Extent {
  left: number;
  right: number;
  /** Top of the first row's capitals or kanji. */
  top: number;
  /** Baseline of the last row. */
  bottom: number;
}

interface Item extends Omit<Shape, 'outlines' | 'letters'> {
  draw: () => Omit<Drawn, 'letters'> & Partial<Drawn>;
  block: number;
}

interface TypeOptions {
  size?: number;
  ink?: Ink;
  tracking?: number;
  gap?: number;
  /** Room along the text, in mm. */
  max?: number;
}

/** What stays the same from one attempt to the next. */
export interface Look {
  /** The style's colour, for solids and seals. */
  colour: Ink;
  /** The same for type: black when the colour is too light to read. */
  accent: Ink;
  /** Type on the colour. */
  onColour: Ink;
  qr: Qr | null;
  type: TypeCase;
  /** Where a field of colour has to end so that both sides of the card match, in mm. */
  edge?: number;
}

/** One attempt at a side of the card: takes type and shapes, and knows what doesn't fit. */
export class Sheet {
  /** Lines that ran out of room. */
  readonly bad = new Set<Field>();
  /** Above zero when everything fits but not well: a closer step may do better. */
  cramped = 0;
  /** The seal's letters would be too small to print. */
  isSealFull = false;
  /** Where the field of colour ends. */
  edge?: number;
  readonly words: Words;
  readonly latin: boolean;
  private readonly items: Item[] = [];
  private block = 0;

  readonly colour: Ink;
  readonly accent: Ink;
  readonly onColour: Ink;
  readonly qr: Qr | null;
  /** Where the other side of the card needs it to end, if that is known. */
  readonly commonEdge?: number;
  private readonly type: TypeCase;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly said: Said,
    readonly step: Step,
    look: Look
  ) {
    this.words = said.words;
    this.latin = said.latin;
    this.colour = look.colour;
    this.accent = look.accent;
    this.onColour = look.onColour;
    this.qr = look.qr;
    this.commonEdge = look.edge;
    this.type = look.type;
  }

  /** Everything fits, but a closer step may do better. The larger number is the worse one. */
  cramp(how: number): void {
    this.cramped = Math.max(this.cramped, how);
  }

  /** Small type at this step's size, in mm to the em. */
  get em(): number {
    return this.step.size * PT;
  }

  /** Baseline to baseline of small type, in mm. */
  get pitch(): number {
    return this.em * this.step.leading;
  }

  /** The white a QR code needs on every side, in mm. */
  get quiet(): number {
    return this.qr ? (QUIET * QR_SIZE) / this.qr.modules : 0;
  }

  // ---- making rows

  /** One field as a single row, or nothing when the card doesn't have it. */
  row(
    field: Field,
    options: TypeOptions = {},
    chars: readonly Char[] | undefined = this.words[field]
  ): Row[] {
    if (!chars) return [];
    const { size = this.step.size, ink = BLACK, gap, max = Infinity } = options;
    const line = this.type.line(field, chars, spacing(field, chars, options.tracking), gap);
    const mm = size * PT;
    const [l, t, r, b] = line.box;
    const length = (r - l) * mm;
    return [
      {
        parts: [{ field, line, ink, isApart: this.isApart(field, chars), x: -l * mm, y: 0 }],
        size,
        length,
        chars,
        rise: rise(chars) * mm,
        up: -t * mm,
        down: b * mm,
        over: length > max + 0.01 ? [field] : [],
      },
    ];
  }

  /** Whether a space stood in front of these characters, where the line was broken. */
  private isApart(field: Field, [first]: readonly Char[]): true | undefined {
    const line = this.words[field] ?? [];
    return line[line.indexOf(first) - 1]?.script === 'space' || undefined;
  }

  /** One field on as many rows as it needs. */
  rows(field: Field, options: TypeOptions = {}): Row[] {
    const chars = this.words[field];
    if (!chars) return [];
    const measure = (part: readonly Char[]) => this.row(field, options, part)[0].length;
    const parts = breakLines(chars, options.max ?? Infinity, measure);
    const rows = parts.flatMap((part) => this.row(field, options, part));
    // between two numbers there is a pause; anywhere else the break cuts one in two
    const cuts = WHOLE.has(field) ? parts.slice(1).filter(([first]) => first.pause > 0).length : 0;
    if (!cuts) return rows;
    const over = cuts > 1 ? [field] : []; // in three pieces nobody can read it
    return rows.map((row) => ({ ...row, isBroken: true, over: [...row.over, ...over] }));
  }

  /** Department and job title: on one row if they fit, else one above the other. */
  role(options: TypeOptions = {}): Row[] {
    const { latin } = this;
    const order = (latin ? ['title', 'dept'] : ['dept', 'title']) as Field[];
    const [first, second] = order.filter((f) => this.words[f]);
    if (!first) return [];
    if (!second) return this.rows(first, options);
    const [said, more] = [this.words[first]!, this.words[second]!];
    const sign = (text: string, script: Char['script']): Char => ({
      ...{ text, script, pause: Infinity },
    });
    const lead = latin ? [...said, sign(',', 'latin')] : said;
    const long = (chars: readonly Char[]) => this.row(first, options, chars)[0].length;
    // after a comma stands the word space that one line of type would have there
    const space = latin
      ? long([...lead, sign(' ', 'space'), ...more]) - long(lead) - long(more)
      : 0.8 * (options.size ?? this.step.size) * PT;
    const one = this.join(
      [this.row(first, options, lead)[0], this.row(second, options)[0]],
      space,
      options.max
    );
    if (!one.over.length) return [one];
    const top = latin && options.max !== undefined ? this.row(first, options, lead) : [];
    return [
      ...(top.length && !top[0].over.length ? top : this.rows(first, options)),
      ...this.rows(second, options),
    ];
  }

  private join(rows: Row[], space: number, max = Infinity): Row {
    const parts: Part[] = [];
    let length = 0;
    for (const row of rows) {
      if (parts.length) length += space;
      for (const p of row.parts) parts.push({ ...p, x: p.x + length });
      length += row.length;
    }
    const over = length > max + 0.01 ? [...new Set(parts.map((p) => p.field))] : [];
    const most = (key: 'rise' | 'up' | 'down') => Math.max(...rows.map((row) => row[key]));
    const isBroken = rows.some((row) => row.isBroken) || undefined;
    const reach = { rise: most('rise'), up: most('up'), down: most('down') };
    return { ...rows[0], ...reach, parts, length, over, isBroken };
  }

  private tag(field: Field, label: string): Row {
    const [row] = this.row(field, { ink: GREY }, charsOf(field, label));
    return { ...row, parts: row.parts.map((part) => ({ ...part, isLabel: true })) };
  }

  /** A label and its number. Several numbers break into rows below the first one. */
  private phone(field: Field, label: string, tab: number, max = Infinity): Row[] {
    const tag = this.tag(field, label);
    const start = Math.max(tab, tag.length + 0.55 * this.em);
    const [first, ...others] = this.rows(field, { max: max - start });
    const lead = this.join([tag, first], start - tag.length, max);
    return [
      lead,
      ...others.map((row) => ({
        ...row,
        length: row.length + tab,
        parts: row.parts.map((part) => ({ ...part, x: part.x + tab })),
      })),
    ];
  }

  private label(field: Field): string {
    return LABELS[field]![this.latin ? 'en' : 'ja'];
  }

  /** Address, phones, mail and links, each on its own row or sharing one. */
  contact(groups: Field[][], max: number, align: 'left' | 'right' = 'left'): Row[] {
    const has = (f: Field) => this.words[f];
    const phones = groups.flat().filter((f) => has(f) && LABELS[f]);
    // numbers line up under each other, whatever the label before them
    const tabAfter = (labels: Row[]) =>
      align === 'left' ? Sheet.widest(labels) + 0.55 * this.em : 0;
    const tab = tabAfter(phones.map((f) => this.tag(f, this.label(f))));
    const alone = (f: Field) =>
      LABELS[f] ? this.phone(f, this.label(f), tab, max) : this.rows(f, { max });

    return groups.flatMap((group) => {
      const fields = this.unlike(group.filter(has), max);
      if (!this.step.shared || fields.length < 2) return fields.flatMap(alone);
      const rows: Row[] = [];
      const [lead] = fields;
      const under = LABELS[lead] ? tabAfter([this.tag(lead, LABELS[lead].short)]) : 0;
      let shares = false;
      for (const [i, f] of fields.entries()) {
        const own = LABELS[f] ? this.phone(f, LABELS[f].short, 0, max) : this.rows(f, { max });
        const last = rows[rows.length - 1];
        // beside the rest of an address that had to be broken, another one reads as part of it
        const both =
          last &&
          !last.isBroken &&
          own.length === 1 &&
          this.join([last, own[0]], 1.15 * this.em, max);
        if (both && !both.over.length) {
          rows[rows.length - 1] = both;
          shares = true;
        } else if (!LABELS[f]) {
          rows.push(...own);
        } else {
          if (i === 1) break; // numbers share from the first one on: T M, then F, never T, then M F
          rows.push(...this.phone(f, LABELS[f].short, under, max));
        }
      }
      return shares ? rows : fields.flatMap(alone);
    });
  }

  /**
   * A mail address that is cut after its @ ends with what the website says. One
   * under the other looks like a misprint, so the website goes first.
   */
  private unlike(fields: Field[], max: number): Field[] {
    const { url } = this.words;
    const rows = url && fields.includes('mail') ? this.rows('mail', { max }) : [];
    if (rows.length < 2 || !textOf(url!).includes(textOf(rows[rows.length - 1].chars)))
      return fields;
    return [...new Set<Field>(['url', ...fields])];
  }

  /** The least size at which these lines can be printed in this ink, in points. */
  least(ink: Ink | undefined, ...fields: Field[]): number {
    if (ink !== WHITE) return 0;
    return Math.max(0, ...fields.map((field) => this.type.least(field, this.words[field] ?? [])));
  }

  /** The name on one row, smaller if it has to be, or on two when that gets too small. */
  name(size: number, options: TypeOptions = {}): Row[] {
    const { max = Infinity } = options;
    const [full] = this.row('name', { ...options, size });
    if (!full || full.length <= max) return full ? [full] : [];
    const fits = (size * max) / full.length;
    if (fits < Math.max(SMALLEST_NAME, this.least(options.ink, 'name')))
      return this.nameRows(size, { ...options, max }, 2);
    return this.row('name', { ...options, size: fits });
  }

  /** The name on several rows, as large as that allows. */
  nameRows(size: number, options: TypeOptions & { max: number }, most = Infinity): Row[] {
    const least = Math.max(SMALLEST_NAME, this.least(options.ink, 'name'));
    for (let at = size; at > least; at *= 0.97) {
      const rows = this.rows('name', { ...options, size: at });
      if (rows.length <= most && Sheet.widest(rows) <= options.max) return rows;
    }
    return this.rows('name', { ...options, size: least });
  }

  /** The name running down, smaller if it has to be, or in two columns when that gets too small. */
  nameColumns(size: number, options: TypeOptions & { max: number }): Row[] {
    const { max } = options;
    const set = (at: number, room = Infinity) =>
      this.columns('name', { ...options, size: at, max: room });
    const [full] = set(size);
    if (!full || full.length <= max) return full ? [full] : [];
    const fits = (size * max) / full.length;
    if (fits < size * 0.8) this.cramp(1);
    if (fits >= SMALLEST_NAME) return set(fits);
    const columns = set(size, max);
    const long = Sheet.widest(columns);
    return long <= max ? columns : set(Math.max(SMALLEST_NAME, (size * max) / long), max);
  }

  /**
   * Role, name and reading, one above the other. The height is known before the
   * block is placed, so a style can centre it.
   */
  identity(
    size: number,
    options: TypeOptions & { small?: (...of: Field[]) => TypeOptions & { pitch: number } } = {}
  ): { height: number; name: Row[]; draw: (x: number, baseline: number) => void } {
    const { small, ...nameOptions } = options;
    const [over, below] = [['dept', 'title'] as const, ['yomi'] as const].map((fields) => ({
      ...(small?.(...fields) ?? { pitch: this.pitch }),
      max: options.max,
    }));
    const name = this.name(size, nameOptions);
    const yomi = this.rows('yomi', below);
    const role = this.role(over);
    const gap = this.step.tight ? 1.5 : 2.3;
    const pitch = (name[0]?.size ?? 0) * PT * NAME_LEADING;
    // below a name its size asks for a little more room
    const under = 0.07 * (name[0]?.size ?? 0) * PT;

    // from the first baseline down; accents and descenders may push a block further
    const blocks = [
      { rows: role, pitch: over.pitch, before: 0 },
      { rows: name, pitch, before: gap + 0.07 * this.em },
      { rows: yomi, pitch: below.pitch, before: gap + under },
    ].filter(({ rows }) => rows.length);
    const starts: number[] = [];
    let last = 0;
    let above: Row | undefined;
    for (const { rows, pitch, before } of blocks) {
      if (above) last += Math.max(before + rows[0].rise, above.down + CLEAR.name + rows[0].up);
      starts.push(last);
      last += Sheet.depth(rows, pitch);
      above = rows[rows.length - 1];
    }
    return {
      height: blocks.length ? blocks[0].rows[0].rise + last : 0,
      name,
      draw: (x, baseline) => {
        this.block++;
        blocks.forEach(({ rows, pitch }, i) =>
          this.put(rows, x, baseline - last + starts[i], pitch)
        );
      },
    };
  }

  // ---- placing them

  /** Widest row, in mm. */
  static widest = (rows: Row[]): number => Math.max(0, ...rows.map((r) => r.length));

  /** From one baseline to the next: the pitch, or more when accents and descenders would meet. */
  private static steps = (rows: Row[], pitch: number): number[] =>
    rows.slice(1).map((row, i) => Math.max(pitch, rows[i].down + CLEAR.rows + row.up));

  /** From the first baseline to the last, in mm. */
  private static depth = (rows: Row[], pitch: number): number =>
    Sheet.steps(rows, pitch).reduce((sum, step) => sum + step, 0);

  /**
   * Stack rows into a block: from the top of the first one's capitals, from the
   * first baseline, or up from the last one. A negative x counts from the
   * right, where the rows then end. `with` the block before it, the rows may
   * come closer to it than blocks otherwise do.
   */
  stack(
    rows: Row[],
    x: number,
    at: ({ top: number } | { first: number } | { bottom: number }) & { with?: Extent },
    pitch = this.pitch
  ): Extent {
    const height = Sheet.depth(rows, pitch);
    const first =
      'first' in at
        ? at.first
        : 'top' in at
          ? at.top + (rows.length ? rows[0].rise : 0)
          : at.bottom - height;
    if (!at.with) this.block++;
    this.put(rows, x, first, pitch);
    const width = Sheet.widest(rows);
    return {
      left: x < 0 ? this.width + x - width : x,
      right: x < 0 ? this.width + x : x + width,
      top: rows.length ? first - rows[0].rise : first,
      bottom: first + height,
    };
  }

  /** Height of a stack from the top of its capitals to its last baseline. */
  heightOf(rows: Row[], pitch = this.pitch): number {
    return rows.length ? rows[0].rise + Sheet.depth(rows, pitch) : 0;
  }

  /** From the baseline to the top of the capitals for blocks that start on one: the tallest. */
  highest(...blocks: Row[][]): number {
    return Math.max(0, ...blocks.filter((b) => b.length).map((b) => b[0].rise));
  }

  /** Put rows down in the current block, the first on this baseline. */
  private put(rows: Row[], x: number, baseline: number, pitch = this.pitch): void {
    const steps = [0, ...Sheet.steps(rows, pitch)];
    let y = baseline;
    rows.forEach((row, i) => {
      y += steps[i];
      const start = x < 0 ? this.width + x - row.length : x;
      for (const f of row.over) this.bad.add(f);
      if (row.isBroken) this.cramp(BROKEN);
      for (const p of row.parts) this.type_(p, row.size, start + p.x, y + p.y);
    });
  }

  private type_(part: Part, size: number, x: number, y: number): void {
    const { field, line, ink, isLabel, isApart } = part;
    const mm = size * PT;
    const [l, t, r, b] = line.box;
    this.items.push({
      kind: 'text',
      ...{ ink, field, isLabel, isApart },
      text: line.text,
      size,
      box: [x + l * mm, y + t * mm, x + r * mm, y + b * mm],
      draw: () => draw(line, size, x, y),
      block: this.block,
    });
  }

  // ---- vertical text

  /** Width of columns side by side, in mm. */
  static across = (columns: Row[]): number =>
    columns.reduce((sum, { size }, i) => sum + size * PT * (i ? 1 + COLUMN_GAP : 1), 0);

  /** Text running down in a single column. */
  private column(field: Field, options: TypeOptions, chars: readonly Char[]): Row {
    const { size = this.step.size, ink = BLACK, gap, max = Infinity } = options;
    const line = this.type.column(field, chars, spacing(field, chars, options.tracking), gap);
    const length = (line.box[3] - line.box[1]) * size * PT;
    const isApart = this.isApart(field, chars);
    return {
      parts: [{ field, line, ink, isApart, x: 0, y: -line.box[1] * size * PT }],
      ...{ size, length, chars, rise: 0, up: 0, down: 0 },
      over: length > max + 0.01 ? [field] : [],
    };
  }

  /** One field running down, on as many columns as it needs. */
  columns(field: Field, options: TypeOptions = {}): Row[] {
    const chars = this.words[field];
    if (!chars) return [];
    const set = (part: readonly Char[]) => this.column(field, options, part);
    return breakLines(chars, options.max ?? Infinity, (part) => set(part).length).map(set);
  }

  /**
   * The reading beside a name that runs down, as furigana stand: each word in
   * the middle of its word of the name, or else the whole beside the whole. `y`
   * is where it starts, counted from the top of the name like the two ends it
   * keeps within.
   */
  furigana(
    name: Row[],
    nameOptions: TypeOptions,
    options: TypeOptions,
    [from, to]: readonly [from: number, to: number]
  ): { rows: Row[]; y: number } {
    const rows = this.columns('yomi', { ...options, max: to - from });
    const [long, high] = [Sheet.widest(rows), Sheet.widest(name)];
    const [mine, theirs] = [this.words.yomi ?? [], name[0]?.chars ?? []].map(wordsIn);
    if (rows.length === 1 && name.length === 1 && mine.length === 2 && theirs.length === 2) {
      const own = { ...nameOptions, size: name[0].size };
      const [a, b] = mine.map((word) => this.column('yomi', options, word).length);
      const [c, d] = theirs.map((word) => this.column('name', own, word).length);
      const [y, end] = [Math.max(from, (c - a) / 2), Math.min(to, high - (d - b) / 2)];
      const { gap = WORD_GAP } = options;
      const spread = gap + (end - y - long) / (rows[0].size * PT);
      if (spread >= gap) return { rows: this.columns('yomi', { ...options, gap: spread }), y };
    }
    return { rows, y: Math.max(from, Math.min((high - long) / 2, to - long)) };
  }

  /** Department above job title in one column, or side by side when that is too long. */
  roleColumns(options: TypeOptions): Row[] {
    const [dept, title] = [this.columns('dept', options), this.columns('title', options)];
    if (dept.length !== 1 || title.length !== 1) return [...dept, ...title];
    const [a, b] = [dept[0], title[0]];
    const down = a.length + 0.75 * this.em;
    if (down + b.length > (options.max ?? Infinity)) return [a, b];
    return [
      {
        ...a,
        parts: [...a.parts, ...b.parts.map((p) => ({ ...p, y: p.y + down }))],
        length: down + b.length,
      },
    ];
  }

  /** Place columns from right to left, `beside` the block before them they may stand closer to it. */
  hang(columns: Row[], right: number, top: number, beside = false): number {
    if (!beside) this.block++;
    let x = right;
    for (const column of columns) {
      const em = column.size * PT;
      if (x !== right) x -= COLUMN_GAP * em;
      for (const f of column.over) this.bad.add(f);
      for (const p of column.parts) this.type_(p, column.size, x - em / 2, top + p.y);
      x -= em;
    }
    return x;
  }

  // ---- shapes

  /** Colour from the top edge down to `bottom`, running off the card on three sides. */
  band(bottom: number): void {
    const [l, t, r, b]: Box = [-3, -3, this.width + 3, bottom];
    this.shape(
      'solid',
      this.colour,
      [l, t, r, b],
      [['M', l, t], ['L', r, t], ['L', r, b], ['L', l, b], ['Z']]
    );
  }

  /** A rounded square of colour for the seal. The characters on it are type. */
  tile(x: number, y: number, side: number, radius: number): void {
    this.block++;
    const [r, b] = [x + side, y + side];
    const k = radius * 0.5523; // a cubic curve this long is a quarter circle
    this.shape(
      'seal',
      this.colour,
      [x, y, r, b],
      [
        ['M', x + radius, y],
        ['L', r - radius, y],
        ['C', r - radius + k, y, r, y + radius - k, r, y + radius],
        ['L', r, b - radius],
        ['C', r, b - radius + k, r - radius + k, b, r - radius, b],
        ['L', x + radius, b],
        ['C', x + radius - k, b, x, b - radius + k, x, b - radius],
        ['L', x, y + radius],
        ['C', x, y + radius - k, x + radius - k, y, x + radius, y],
        ['Z'],
      ],
      'seal'
    );
  }

  /**
   * The seal's characters: each centred in its cell by its ink, and no wider than `max` mm. Tall
   * ones that would nearly touch, as in 小鳥遊, move apart.
   */
  onTile(cells: { text: string; x: number; y: number; size: number }[], max = Infinity): void {
    const letters = cells.map(({ text, x, y, size: wish }) => {
      const line = this.type.seal(charsOf('name', text));
      const [l, t, r, b] = line.box;
      const size = Math.min(wish, max / PT / (r - l));
      return { text, line, size, x, y, half: ((b - t) / 2) * size * PT };
    });
    for (const [i, one] of letters.entries()) {
      const above = letters[i - 1];
      if (above?.x !== one.x) continue;
      const lack = CLEAR.rows - (one.y - one.half - above.y - above.half);
      if (lack > 0)
        for (const [n, other] of letters.entries())
          if (other.x === one.x) other.y += (n < i ? -lack : lack) / 2;
    }
    for (const { text, line, size, x, y } of letters) {
      const [l, t, r, b] = line.box;
      const mm = size * PT;
      if (size < SMALLEST) this.isSealFull = true;
      this.items.push({
        ...{ kind: 'seal', field: 'seal' },
        ink: this.onColour,
        text,
        size,
        box: [
          x + ((l - r) / 2) * mm,
          y + ((t - b) / 2) * mm,
          x + ((r - l) / 2) * mm,
          y + ((b - t) / 2) * mm,
        ],
        draw: () => draw(line, size, x - ((l + r) / 2) * mm, y - ((t + b) / 2) * mm),
        block: this.block,
      });
    }
  }

  /** The QR code with its top left corner here. Nothing happens when it is off. */
  code(x: number, y: number): void {
    const { qr } = this;
    if (!qr) return;
    this.block++;
    this.items.push({
      kind: 'qr',
      ink: BLACK,
      text: qr.text,
      box: [x, y, x + QR_SIZE, y + QR_SIZE],
      draw: () => ({ outlines: [trace(qr, x, y, QR_SIZE / qr.modules)] }),
      block: this.block,
    });
  }

  private shape(kind: 'solid' | 'seal', ink: Ink, box: Box, path: Cmd[], field?: Field): void {
    const draw = () => ({ outlines: [path] });
    this.items.push({ kind, ink, box, field, draw, block: this.block });
  }

  // ---- does it hold together?

  /** Every line must sit inside the safe area and keep clear of the other blocks. */
  check(): Field[] {
    const upright = this.height > this.width;
    const [sx, sy] = upright ? [SAFE.short, SAFE.long] : [SAFE.long, SAFE.short];
    const things = this.items.filter((i) => i.kind !== 'solid');
    // the seal stays where it is, and what comes too close to it is too long
    const blame = (i: Item) => i.field && i.kind !== 'seal' && this.bad.add(i.field);
    const { quiet } = this;
    for (const [n, a] of things.entries()) {
      const [l, t, r, b] = a.box;
      if (
        l < sx - 0.01 ||
        t < sy - 0.01 ||
        r > this.width - sx + 0.01 ||
        b > this.height - sy + 0.01
      )
        blame(a);
      for (const c of things.slice(n + 1)) {
        const code = a.kind === 'qr' || c.kind === 'qr';
        const [ax, ay] =
          a.block === c.block
            ? [0, a.kind === 'text' && c.kind === 'text' ? CLEAR.rows / 2 : -Infinity]
            : code
              ? [Math.max(quiet, AIR.x), quiet]
              : [AIR.x, this.step.tight ? AIR.tight : AIR.y];
        if (l < c.box[2] + ax && c.box[0] < r + ax && t < c.box[3] + ay && c.box[1] < b + ay) {
          blame(a);
          blame(c);
        }
      }
    }
    return [...this.bad];
  }

  shapes(): Shape[] {
    return this.items.map(({ kind, ink, box, field, isLabel, isApart, text, size, draw }) => ({
      ...{ kind, ink, box, field, isLabel, isApart, text, size },
      ...draw(),
    }));
  }
}

/** Sets text for each field in the faces picked for it, once per wording. */
export class TypeCase {
  private readonly cache = new Map<string, Line>();

  constructor(
    private readonly fonts: Fonts,
    private readonly faces: Partial<Record<Field, Faces>>
  ) {}

  line(field: Field, chars: readonly Char[], tracking?: number, gap?: number): Line {
    return this.set(field, chars, tracking, gap, false);
  }

  column(field: Field, chars: readonly Char[], tracking?: number, gap?: number): Line {
    return this.set(field, chars, tracking, gap, true);
  }

  seal(chars: readonly Char[]): Line {
    return this.set('seal', chars, undefined, undefined, false);
  }

  /** The least size, in points, at which the strokes of a white line don't fill in. */
  least(field: Field, chars: readonly Char[]): number {
    const letters = chars.filter(({ script }) => script === 'cjk').map(({ text }) => text);
    return letters.length ? leastSize(this.faces[field]!.cjk, letters) : 0;
  }

  private set(
    field: Field,
    chars: readonly Char[],
    tracking: number | undefined,
    gap: number | undefined,
    down: boolean
  ): Line {
    const said = chars.map((c) => c.script[0] + c.text).join('');
    const key = [field, tracking, gap, down, said].join('|');
    let line = this.cache.get(key);
    if (!line) {
      const type = { faces: this.faces[field]!, tracking, gap };
      this.cache.set(key, (line = (down ? setColumn : setLine)(chars, type, this.fonts)));
    }
    return line;
  }
}

/**
 * The dark squares as the outlines of the areas they form, so no two squares
 * share an edge and no hairline can show between them. Holes run the other way
 * round, which leaves them white.
 */
function trace({ modules: n, dark }: Qr, x0: number, y0: number, unit: number): Cmd[] {
  const isDark = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && dark(x, y);
  // every edge between dark and light, with the dark side on its right; keyed by where it starts
  const edges = new Map<string, [number, number][]>();
  const add = (x: number, y: number, dx: number, dy: number) => {
    const key = `${x},${y}`;
    edges.set(key, [...(edges.get(key) ?? []), [dx, dy]]);
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!isDark(x, y)) continue;
      if (!isDark(x, y - 1)) add(x, y, 1, 0);
      if (!isDark(x + 1, y)) add(x + 1, y, 0, 1);
      if (!isDark(x, y + 1)) add(x + 1, y + 1, -1, 0);
      if (!isDark(x - 1, y)) add(x, y + 1, 0, -1);
    }
  const path: Cmd[] = [];
  const at = (x: number, y: number) => [x0 + x * unit, y0 + y * unit] as const;
  for (const [key, first] of edges)
    while (first.length) {
      let [x, y] = key.split(',').map(Number);
      const [sx, sy] = [x, y];
      let [dx, dy] = first.pop()!;
      path.push(['M', ...at(x, y)]);
      for (;;) {
        x += dx;
        y += dy;
        if (x === sx && y === sy) break;
        const next = edges.get(`${x},${y}`)!;
        // where two dark squares touch only at a corner, turn right and keep them apart
        const turn = next.findIndex(([ex, ey]) => ex === -dy && ey === dx);
        const [step] = next.splice(Math.max(0, turn), 1);
        if (step[0] !== dx || step[1] !== dy) path.push(['L', ...at(x, y)]);
        [dx, dy] = step;
      }
      path.push(['Z']);
    }
  return path;
}
