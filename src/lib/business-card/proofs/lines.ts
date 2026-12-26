/**
 * One line of the card against what was typed for it, letter by letter. A card
 * may leave out a label it prints itself, spell a number in the way of the rest
 * of the world, and put a postcode where its country has it. Each of these
 * freedoms is written down here, and there are no others.
 */
import { labelBefore, type PhoneField } from '../lines/phone';
import { clean, fold, isJapanese } from '../text';
import type { Card, Field, Shape } from '../types';
import { isSameNumbers } from './numbers';

/** What somebody typed for a line of this side. */
export interface Typed {
  text: string;
  /** The postcode, when it was typed on its own. */
  code?: string;
  /** In the words the person chose for this side, and not translated. */
  isOwn: boolean;
}

/** Tidied, in ordinary letters, digits and signs, with one space where there were any. */
export const even = (text: string): string => fold(clean(text));
export const solid = (text: string): string => even(text).replace(/ /g, '');

const PHONES: readonly Field[] = ['tel', 'mobile', 'fax'];
export const isPhone = (field: Field): field is PhoneField => PHONES.includes(field);

/** The type of one line, in drawing order. */
export const typeOf = ({ shapes }: Card, field: Field): Shape[] =>
  shapes.filter((s) => s.kind === 'text' && s.field === field && !s.isLabel);

/** The rows of a line put together again, with the spaces the line was broken at. */
export const togetherOn = (card: Card, field: Field): string =>
  typeOf(card, field)
    .map(({ text = '', isApart }) => (isApart ? ' ' : '') + text)
    .join('');

/** Whether the design ties the title to a department behind it: Manager, Sales Department. */
export const isLed = (card: Card): boolean =>
  typeOf(card, 'dept').length > 0 &&
  (card.side === 'back' || !card.shapes.some((s) => s.kind === 'text' && isJapanese(s.text ?? '')));

/**
 * What a finished card says in one of its lines, or on its seal. It is read off
 * the drawing and from nowhere else: this is what the page shows to the person
 * before the card is printed, and what is held against the typed text.
 */
export function textOn(card: Card, field: Field): string {
  if (field === 'seal')
    return card.shapes.flatMap(({ kind, text }) => (kind === 'seal' && text) || []).join('');
  const text = togetherOn(card, field);
  // the comma is ours
  return field === 'title' && isLed(card) ? text.replace(/,$/, '') : text;
}

// ---- mail and links

const MAIL_LABEL =
  /^(?:mailto:|(?:e-?mail|メール(?:アドレス)?|eメール)(?: ?[:.] ?| ))(?=\S+@)|^<(?=.*>$)/i;
const LINK_LABEL =
  /^(?:url|web(?: ?site)?|website|hp|ホームページ|サイト|公式サイト)(?: ?: ?|\. )/i;

const isSameMail = (typed: string, shown: string): boolean =>
  [typed, typed.replace(MAIL_LABEL, '').replace(/[.,;]$|>$/, '')].includes(shown);

/** Without its scheme and last slash; several of them with one slash between. */
const linksIn = (text: string, space: '/' | ''): string =>
  text
    .replace(LINK_LABEL, '')
    .replace(/https?:\/\/|[,、;|]/gi, '/')
    .replace(/ /g, space)
    .replace(/\/+/g, '/')
    .replace(/^\/|[/.。]+$/g, '');
const isSameLink = (typed: string, shown: string): boolean =>
  (['/', ''] as const).some((space) => linksIn(typed, space) === linksIn(shown, space));

// ---- phone numbers

/** The label in front of a number, when the design prints that word itself: TEL, 携帯. */
function labelIn(typed: string, field: PhoneField): string {
  const front = /^[^+\d(]+(?=[(+\d])/.exec(typed)?.[0] ?? '';
  const label = front && labelBefore(front);
  return label && label.from === 0 && !label.note && label.kinds.join() === field ? front : '';
}

/** As typed. Only digits that ran on without a pause may be in groups. */
function isSamePhone(typed: string, shown: string, field: PhoneField): boolean {
  const text = typed.slice(labelIn(typed, field).length);
  if (text === shown) return true;
  const together = (s: string) => s.replace(/[ -]/g, '');
  return /(?<![\d-])\d{9,}(?![\d-])/.test(text) && together(text) === together(shown);
}

// ---- addresses

/** A Japanese postcode in front of an address: behind 〒, or with its hyphen. */
export const CODE_IN_FRONT = /^(?:〒 ?\d{3}[- ]?\d{4}|\d{3}-\d{4}(?= |$))(?!\d)[ ,]*/;
/** …, Tokyo 150-0041, Japan */
const CODE_INSIDE = /(?<![\d-])\d{3}-\d{4}(?![\d-])/;

/** How a card may write a code: the Japanese way, or as it was typed. */
function waysToWrite(code: string): string[] {
  const typed = code.replace(/^〒 ?/, '').replace(/[ ,]+$/, '');
  const [, area, town] = /^(\d{3})[- ]?(\d{4})$/.exec(typed) ?? [];
  return [...new Set([...(area ? [`${area}-${town}`] : []), typed])].filter(Boolean);
}

/** The address without this code, when it is there once, as a word of its own. */
function withoutCode(shown: string, code: string): string | undefined {
  const word = code.replace(/[^\dA-Z ]/gi, '\\$&');
  const around = shown.split(RegExp(`(?<=^|[ ,])${word}(?=$|[ ,])`));
  // the space around it stays behind
  return around.length === 2 ? even(around.join('')).replace(/ +(?=,)/g, '') : undefined;
}

/** `mayLack`: the person's own English of a place that is another one now. */
function isSameAddress({ text, code = '' }: Typed, shown: string, mayLack: boolean): boolean {
  const own = CODE_IN_FRONT.exec(text)?.[0] ?? '';
  const place = text.slice(own.length);
  const codes = waysToWrite(own || code);
  if (!codes.length) return place === shown;
  // a code by itself says on the English side which country it is for
  if (!place) return codes.some((one) => [`〒${one}`, one, `${one}, Japan`].includes(shown));
  if (isJapanese(place))
    return `${/^\d{3}-\d{4}$/.test(codes[0]) ? '〒' : ''}${codes[0]} ${place}` === shown;
  // in Latin letters it stands where its country has it, unless there is one already
  const isThere = CODE_INSIDE.test(place) || codes.some((one) => solid(place).includes(solid(one)));
  if (isThere || mayLack) return place === shown;
  return codes.some((one) => place === withoutCode(shown, one));
}

const numbersIn = (text: string): string[] => text.match(/\d+/g) ?? [];
/** Whether everything in `few` is in `many`, as often as it is in `few`. */
function holds(many: readonly string[], few: readonly string[]): boolean {
  const left = [...many];
  return few.every((one) => {
    const at = left.indexOf(one);
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  });
}
/** An address put into English has every number of the typed one, but for the parts it names. */
function hasItsNumbers({ text, code = '' }: Typed, shown: string, left: readonly string[]) {
  const own = CODE_IN_FRONT.exec(text)?.[0] ?? '';
  const place = left.reduce((rest, part) => rest.replace(even(part), ' '), text.slice(own.length));
  const digits = (own || code).replace(/\D/g, '');
  const parts =
    digits.length === 7 ? [digits.slice(0, 3), digits.slice(3)] : numbersIn(own || code);
  return holds(numbersIn(shown), [...numbersIn(place), ...parts]);
}

// ---- both sides

export interface Drawn {
  shown: string;
  /** What the design put into English, and marked for the person to check. */
  isGuess: boolean;
  /** It could not be understood, and is there as typed. */
  isUnclear: boolean;
  /** What the English of this line says when it is made once more. */
  again?: string;
  /** The person's English of another place. */
  isOld: boolean;
  left: readonly string[];
  codes: readonly string[];
  /** A department stands behind this title. */
  isLed: boolean;
}

/** The same words, up to what the design leaves out because it prints it itself. */
function isAsTyped(field: Field, typed: Typed, drawn: Drawn): boolean {
  const { text } = typed;
  const { shown } = drawn;
  if (isPhone(field)) return isSamePhone(text, shown, field);
  if (field === 'mail') return isSameMail(text, shown);
  if (field === 'url') return isSameLink(text, shown);
  if (field === 'addr') return isSameAddress(typed, shown, drawn.isOld);
  return isSameWords(field, text, drawn);
}
/** Manager, Sales Department: the comma is ours. */
const isSameWords = (field: Field, text: string, { shown, isLed: isFollowed }: Drawn): boolean =>
  text === shown || (field === 'title' && isFollowed && `${text},` === shown);

const HANDLE = /@[\w.-]*\w/g;
const handlesIn = (text: string): string[] => [...text.matchAll(HANDLE)].map(String);

/** The English side: what was made there is marked, says the same as when it is made again, and no number got lost. */
function isInEnglish(field: Field, typed: Typed, drawn: Drawn): boolean {
  const { text } = typed;
  const { shown, again } = drawn;
  if (isPhone(field)) {
    if (drawn.isUnclear) return isSamePhone(text, shown, field);
    return isSameNumbers(text, shown, field, drawn.codes) && even(again ?? shown) === shown;
  }
  if (field === 'sns') return holds(handlesIn(shown), handlesIn(text)) && even(again!) === shown;
  if (!isJapanese(text) || field === 'mail' || field === 'url')
    return isAsTyped(field, typed, drawn);
  if (!drawn.isGuess || (again !== undefined && !isSameWords(field, even(again), drawn)))
    return false;
  return field !== 'addr' || hasItsNumbers(typed, shown, drawn.left);
}

export const isSame = (field: Field, typed: Typed, drawn: Drawn, side: Card['side']): boolean =>
  (side === 'back' && !typed.isOwn ? isInEnglish : isAsTyped)(field, typed, drawn);
