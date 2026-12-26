/**
 * Step 3 line by line: what the finished cards say on each side, and beside it
 * whatever is asked about that line or stands in the way. A name in the row of
 * a department is seen at once here, and on the card it is not.
 */
import { FIELDS, textOn, understand, type Card, type Field, type Side } from '@/lib/business-card';
import { listed } from '@/lib/business-card/drafts/state';
import { readPhone } from '@/lib/business-card/lines/phone';
import { clean } from '@/lib/business-card/text';
import { cardsOf, checksOf, guessesOf, isNameless, pagesOf, sidesOf, type Check } from './checks';
import { cardOf, type Tool } from './tool';
import { LINES } from './words';

/** What stands on one side of one line. */
export type Cell =
  /** `isGuess`: the English was made here. `same`: the back says what the front says. */
  | { is: 'said' | 'same'; text: string; isGuess?: true }
  /** Somebody left the line out. */
  | { is: 'hidden' }
  /** There is no English for it yet, or the card names nobody. */
  | { is: 'missing' }
  /** Nothing, and nothing is missing. */
  | { is: 'nothing' };

export interface Row {
  at: Field | 'qr';
  name: string;
  front: Cell;
  /** Only when the back goes into the file. */
  back?: Cell;
  checks: Check[];
}

export interface Proof {
  /** Questions that change the whole card. */
  top: Check[];
  rows: Row[];
  /** What was pasted and is on no line, and what is asked about it. */
  rest: { text: string; at: readonly [number, number] }[];
  restChecks: Check[];
  hasBack: boolean;
  hasGuess: boolean;
}

/** What a phone gets from the code: a site to open, or a contact to save. */
export function codeInWords(code: string): string {
  if (!code.startsWith('MECARD:')) return `サイト：${code.replace(/^https?:\/\//, '')}`;
  const held = [...code.matchAll(/[:;](N|TEL|EMAIL):((?:\\.|[^\\;])*)/g)].map(
    ([, key, escaped]) => {
      const value = escaped.replace(/\\(.)/g, '$1');
      if (key !== 'TEL') return value;
      const [dial, extension] = value.split(',');
      const [number] = readPhone(dial, 'tel').numbers;
      return `${number?.abroad ?? dial}${extension ? `（内線${extension}）` : ''}`;
    }
  );
  return `連絡先：${held.join('、')}`;
}

const codeOn = (card: Card): string => {
  const text = card.shapes.find(({ kind }) => kind === 'qr')?.text;
  return text ? codeInWords(text) : '';
};

/** Everything the file will say, or nothing as long as one of its sides is on the way. */
export function proofOf(state: Tool): Proof | undefined {
  const sides = sidesOf(pagesOf(state));
  const all = cardsOf(state);
  if (sides.some((side) => !all[side])) return undefined;
  const hasBack = sides.includes('back');
  const checks = checksOf(state);
  const { person } = state.resolved;
  const lines = understand(person);
  const guesses = guessesOf(state);

  const cellOf = (side: Side, field: Field, front = ''): Cell => {
    const card = all[side]!;
    const text = textOn(card, field);
    const isGuess = side === 'back' && guesses.includes(field);
    if (text && side === 'back' && text === front && !isGuess) return { is: 'same', text };
    if (text) return { is: 'said', text, ...(isGuess && { isGuess }) };
    // as this card was made: while the next one is on its way, a line put back keeps its row
    const { hide } = cardOf(state, side)!.of.wording[side];
    if (lines[field] && hide?.includes(field)) return { is: 'hidden' };
    const isMissing =
      side === 'back'
        ? card.untranslated.includes(field)
        : field === 'name' && isNameless(state, card);
    return { is: isMissing ? 'missing' : 'nothing' };
  };
  const rowOf = (at: Row['at'], name: string, front: Cell, back?: Cell): Row => ({
    ...{ at, name, front },
    ...(hasBack && { back }),
    checks: checks.filter((check) => check.at === at && !check.isGap),
  });

  const rows = FIELDS.map((field) => {
    const front = cellOf('front', field);
    const back = hasBack
      ? cellOf('back', field, front.is === 'said' ? front.text : undefined)
      : undefined;
    return rowOf(field, LINES[field], front, back);
  });
  const [front, back] = [all.front!, hasBack && all.back].map((card) => (card ? codeOn(card) : ''));
  const cell = (text: string): Cell => (text ? { is: 'said', text } : { is: 'nothing' });
  const code: Cell = back === front ? { is: 'same', text: back } : cell(back);
  rows.push(rowOf('qr', 'QRコード', cell(front), code));

  const restChecks = checks.filter(({ at }) => at === 'rest');
  const asked = state.resolved.asks.map(({ about }) => about);
  const isEmpty = (one?: Cell) => !one || one.is === 'nothing' || one.is === 'same';
  return {
    top: checks.filter(({ at }) => at === 'top'),
    rows: rows.filter((row) => row.checks.length || !isEmpty(row.front) || !isEmpty(row.back)),
    // a piece that is asked about stands in its question
    rest: listed(state.resolved).filter(
      ({ text }) => !(restChecks.length && asked.includes(clean(text)))
    ),
    restChecks,
    hasBack,
    hasGuess: rows.some((row) => row.back?.is === 'said' && !!row.back.isGuess),
  };
}
