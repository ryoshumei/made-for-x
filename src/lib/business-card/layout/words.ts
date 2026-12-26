import { readLine, type Ask, type Lines, type Understood } from '../lines';
import { charsOf } from '../lines/pauses';
import { sealOf } from '../lines/seal';
import { hasJapanese, isJapanese, tidy, type Char } from '../text';
import type { Field, Side } from '../types';

export const FIELDS: readonly Field[] = [
  'company',
  'dept',
  'title',
  'name',
  'yomi',
  'seal',
  'addr',
  'tel',
  'mobile',
  'fax',
  'mail',
  'url',
  'sns',
];

export interface Wording {
  /** Lines the person leaves out on this side. */
  hide?: readonly Field[];
  /** Lines the person rewrote on this side. An empty one is gone, from the QR code as well. */
  edits?: Partial<Record<Field, string>>;
}

export interface Question {
  field: Field;
  ask: Ask;
  /** For a postcode of another place: which one that is, if the list has it. */
  place?: string;
  /** For a phone number that doesn't say its country: which it can be, as two letters. */
  choices?: readonly string[];
  /** For an address: what its English lacks. */
  parts?: readonly string[];
}

/** The lines one side prints, character by character. */
export type Words = Partial<Record<Field, Char[]>>;

/** Everything one side says, and what still has to be asked about it. */
export interface Said {
  words: Words;
  /** No Japanese on this side: names, labels and commas follow English use. */
  latin: boolean;
  /** The values behind the words, a rewritten line in its new form. The code is made from them. */
  lines: Lines;
  guessed: Field[];
  untranslated: Field[];
  /** Parts of the address its English leaves out. */
  left: string[];
  unclear: Question[];
}

export function wordsOf(typed: Lines, side: Side, { hide = [], edits = {} }: Wording = {}): Said {
  const rewritten = tidy(edits);
  const lines = { ...typed };
  for (const field of FIELDS)
    if (rewritten[field] !== undefined) {
      delete lines[field];
      const line = readLine(field, rewritten[field], typed);
      // on the English side their words are the English, whatever they are in
      const isOwn = side === 'back' && { back: line?.front, guessed: undefined };
      if (line) Object.assign(lines, { [field]: { ...line, ...isOwn } });
    }
  if (rewritten.name !== undefined && lines.seal?.isOfName)
    lines.seal = lines.name && sealOf(lines.name);

  const said: Said = {
    words: {},
    latin: side === 'back',
    lines,
    guessed: [],
    untranslated: [],
    left: [],
    unclear: [],
  };
  for (const field of FIELDS) {
    const line = lines[field];
    if (!line || hide.includes(field)) continue;
    const text = side === 'front' ? line.front : line.back;
    if (text) said.words[field] = charsOf(field, text);
    // the English name is its own reading
    else if (side === 'back' && (field !== 'yomi' || !lines.name)) said.untranslated.push(field);
    // first whether it is still true, and then what else there is to ask about it
    if (text && line.old === side) said.unclear.push({ field, ask: 'changed' });
    else if (line.ask && isAskedOn(side, line, text)) {
      const place = line.ask === 'place' ? lines.addr?.doubt?.means : undefined;
      const choices = line.ask === 'country' ? line.choices : undefined;
      said.unclear.push({
        ...{ field, ask: line.ask },
        ...(place && { place }),
        ...(choices?.length && { choices }),
      });
    } else if (side === 'back' && MEANT.has(field) && isJapanese(text ?? ''))
      said.unclear.push({ field, ask: 'japanese' });
    if (text && line.guessed && side === 'back') {
      said.guessed.push(field);
      const { left = [] } = (field === 'addr' && lines.addr) || {};
      if (left.length) said.unclear.push({ field, ask: 'left', parts: left });
      said.left.push(...left);
    }
  }
  if (side === 'front')
    said.latin = !FIELDS.some((f) => f !== 'seal' && hasJapanese(said.words[f] ?? []));
  // a number somebody leaves out must not live on in the code. A website may: that is what
  // the code is good for, and the code is no use without the name
  for (const field of hide) if (field !== 'url' && field !== 'name') delete said.lines[field];
  return said;
}

/** Lines with words in them. A mail address or a site is the same in every language. */
const MEANT: ReadonlySet<Field> = new Set(
  FIELDS.filter((field) => !['seal', 'mail', 'url'].includes(field))
);

/** A question about the Japanese text isn't one about its English, and the other way round. */
function isAskedOn(side: Side, { ask, front }: Understood, text?: string): boolean {
  if (ask === 'addresses') return side === 'back' && text !== front;
  return ask === 'postcodes' || ask === 'place' || text === front;
}
