/**
 * What a page keeps about one card, and what can be said about it without
 * reading the text again. The reader and its lists are large, so everything
 * that needs them is in ../draft, and this is not.
 */
import type { Wording } from '../layout/words';
import type { Lines, Understood } from '../lines';
import type { Answers, Choice, Piece, Reading, Span } from '../signature';
import { fold, isJapanese } from '../text';
import type { Field, Part, Person, Side } from '../types';
import type { Agreed } from './pairs';

export interface Fix {
  /** What the text says here, or nothing. */
  from: string;
  /** What the card says instead. Nothing: the line is gone. */
  to: string;
}

/** Everything a person did. Plain data, so a page can keep it over a reload. */
export interface Draft {
  text: string;
  /** What was answered about the text: whose card, which office, which piece is the name. */
  answers: Answers;
  /** The country of the phone numbers, when the card doesn't say it. */
  country: string | null;
  /** Pieces of the text nobody could place, and where the person put them. */
  placed: Record<string, Part>;
  fixes: Partial<Record<Part, Fix>>;
  /** Numbers and accounts the English side writes in words of its own. */
  own: Partial<Record<Field, { of: string; to: string }>>;
  /** What the two sides said when they last went together. */
  agreed: Agreed;
  /** Questions about a line that were answered with: it is right as it is. */
  sure: Partial<Record<Field, string>>;
  hidden: Record<Side, Field[]>;
}

export const EMPTY: Draft = {
  ...{ text: '', answers: {}, country: null, placed: {}, fixes: {}, own: {} },
  ...{ agreed: {}, sure: {}, hidden: { front: [], back: [] } },
};

export interface Resolved {
  person: Person;
  /** Where each part stands in the text, as long as the card says what is there. */
  at: Reading['at'];
  /** Where the text says something the person has corrected on the card. */
  corrected: Span[];
  /** What is on no line of the card, in reading order. */
  rest: Piece[];
  /** Questions about the text, answered ones included. */
  asks: Choice[];
  wording: Record<Side, Wording>;
}

/** What the page lists of it. What is about the other person is in the question itself, until it is answered. */
export const listed = ({ rest }: Pick<Resolved, 'rest'>): Piece[] =>
  rest.filter(({ isOthers }) => !isOthers);

/** What to put into a field that corrects a line. */
export interface Input {
  part: Part;
  text: string;
}

/** Lines with a text in each language: which part is on the front, and which is its English. */
export const BOTH: Partial<Record<Field, readonly [japanese: Part, english: Part]>> = {
  company: ['company', 'companyEn'],
  dept: ['dept', 'deptEn'],
  title: ['title', 'titleEn'],
  name: ['name', 'roma'],
  addr: ['addr', 'addrEn'],
};
/** The line a part is on. */
export const fieldOf = (part: Part): Field =>
  part === 'zip'
    ? 'addr'
    : ((Object.entries(BOTH).find(([, [, english]]) => english === part)?.[0] ?? part) as Field);

/** Numbers and accounts are the same whatever the language is: they belong to both sides and the code. */
const FACTS: readonly Part[] = ['tel', 'mobile', 'fax', 'mail', 'url', 'sns'];
export const isFact = (part: Part): boolean => FACTS.includes(part);

/** The part of the person that a line of the card shows. */
export function partOf(person: Person, side: Side, field: Field): Part {
  const both = BOTH[field];
  if (!both) return field;
  const [japanese, english] = both;
  if (side === 'front') {
    const isEnglishOnly = !person[japanese] && !!person[english] && /company|name/.test(field);
    return isEnglishOnly ? english : japanese;
  }
  // text in Latin letters is the same on both sides, until the back has its own
  const isShared = !person[english] && !!person[japanese] && !isJapanese(person[japanese]);
  return isShared ? japanese : english;
}

/**
 * What else changes when somebody writes in this line. `both`: the other side
 * says the same text. `numbers`: an address, whose numbers are the same in both
 * languages. `guess`: the English was made from it, and is made again. `asks`:
 * the other side has words of its own, and it is asked whether they still fit.
 * `accounts`: the words of a Japanese line stay, and only the @names change.
 */
export type Reach = 'both' | 'numbers' | 'guess' | 'asks' | 'accounts' | 'none';
export function reachOf(
  { person }: Pick<Resolved, 'person'>,
  side: Side,
  field: Field,
  isGuessed: boolean
): Reach {
  const both = BOTH[field];
  if (field === 'yomi') return person.roma ? 'asks' : person.name ? 'guess' : 'none';
  if (field === 'sns' && side === 'back' && isJapanese(person.sns ?? ''))
    return /@\w/.test(fold(person.sns!)) ? 'accounts' : 'none';
  if (!both) return 'both';
  const [japanese, english] = both.map((part) => person[part]);
  // a signature in English only: both sides say the same text
  const isOne = !!japanese && japanese === english && !isJapanese(japanese);
  if (isOne || partOf(person, 'front', field) === partOf(person, 'back', field)) return 'both';
  // a name or a company that is there in one language only is on both sides
  if (!japanese && !english && side === 'back' && /company|name/.test(field)) return 'both';
  if (side === 'front' && isGuessed) return 'guess';
  if (field === 'addr') return (side === 'front' ? english : japanese) ? 'numbers' : 'none';
  return japanese && english ? 'asks' : 'none';
}

/** Whether the English side of this line is in the person's own words, and no guess. */
export function hasOwnEnglish({ person, wording }: Resolved, field: Field): boolean {
  const part = partOf(person, 'back', field);
  if (part === field) return wording.back.edits?.[field] !== undefined;
  return !!person[part] && !person.old?.includes(part);
}

/** What would bring the English of a line that has none: how the name is read, where the address is. */
export function keyTo({ name, yomi }: Person, { addr }: Lines, field: Field): Part | undefined {
  if (field === 'name' && !yomi && isJapanese(name ?? '')) return 'yomi';
  return field === 'addr' && addr && !addr.back && !addr.area ? 'zip' : undefined;
}

/** Leave a line out on one side. It is still there, and can come back. */
export function hide(draft: Draft, side: Side, field: Field): Draft {
  const others = draft.hidden[side].filter((f) => f !== field);
  return { ...draft, hidden: { ...draft.hidden, [side]: [...others, field] } };
}

/** Bring a line back. */
export function show(draft: Draft, side: Side, field: Field): Draft {
  const others = draft.hidden[side].filter((f) => f !== field);
  return { ...draft, hidden: { ...draft.hidden, [side]: others } };
}

/** What a question was about: the person's own words. When they change, it is asked again. */
export const subjectOf = (line?: Understood): string =>
  [line?.typed, line?.guessed ? undefined : line?.back].join('\n');

/** Whether the person has seen the question about this line and left it as it is. */
export const isSure = (draft: Draft, lines: Lines, field: Field): boolean =>
  draft.sure[field] !== undefined && draft.sure[field] === subjectOf(lines[field]);
