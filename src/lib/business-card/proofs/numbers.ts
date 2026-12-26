/**
 * Phone numbers by their digits alone. The English side and the code write them
 * in another way than somebody typed them, and these are the few ways that are
 * the same number: +81 3, +81 (0)3, 0081 3, 010 81 3, and 03 for a card in Japan.
 */
import { homeOf } from '../lines/home';
import { callingCode, saysOnly, type PhoneField } from '../lines/phone';
import type { Person } from '../types';

/** What stands in front of a number inside its country, where that isn't a 0 or nothing. */
const TRUNKS: Record<string, readonly string[]> = {
  '81': ['0'],
  '1': ['', '1'],
  '7': ['', '8'],
  '36': ['', '06'],
  '370': ['', '0', '8'],
  '375': ['', '8', '80'],
  '52': ['', '01'],
};
const WAYS_OUT = ['', '00', '010', '011'];
/** Free and special numbers have no other way to be written: they only work in Japan. */
const ONLY_IN_JAPAN = /^0(?:120|800|570|990|1[78]0)/;

/** The calling codes a number without a + may have on this card. */
export function codesFor(person: Person): string[] {
  const { country, chosen, sign } = homeOf(person);
  const known = [chosen, country, sign].flatMap((one) => (one && callingCode(one)) || []);
  return (known.length ? known : ['+81']).map((code) => code.slice(1));
}

/** The digits somebody may have typed for the number that is shown. */
function typedAs(shown: string, codes: readonly string[]): string[] {
  const digits = shown.replace(/\D/g, '');
  if (!/^\(?\+/.test(shown)) return ONLY_IN_JAPAN.test(digits) ? [digits] : [];
  // +81 (0)3-…: a 0 behind the country's code
  const whole = [digits, ...[1, 2, 3].map((n) => `${digits.slice(0, n)}0${digits.slice(n)}`)];
  const inside = codes
    .filter((code) => digits.startsWith(code))
    .flatMap((code) =>
      (TRUNKS[code] ?? ['', '0']).map((trunk) => trunk + digits.slice(code.length))
    );
  return [...WAYS_OUT.flatMap((way) => whole.map((one) => way + one)), ...inside];
}

/** Where the number that begins here ends, when it is one of these, and all of it. */
function endOf(text: string, from: number, ways: readonly string[]): number | undefined {
  for (const way of ways) {
    let [at, n] = [from, 0];
    for (; at < text.length && n < way.length; at++)
      if (text[at] === way[n]) n++;
      else if (!/[ ()+./-]/.test(text[at])) break;
    if (n === way.length && !/^[-.]?\d/.test(text.slice(at))) return at;
  }
  return undefined;
}

const EXTENSION =
  /(?:内線(?:番号)?|内線|内线|分機|分机|(?<!\p{L})(?:内|轉|转|poste|ramal|anexo|interno|durchwahl|extension|extn?|loc(?:al)?|x)|#|;ext=)[ .:]*(\d+(?: ?[・、,] ?\d+(?![\d(-]| \d))*)/iu;
/** The extension right behind a number: 03-0000-0000（代表）内線12, and no other number between the two. */
function extensionAt(text: string, from: number): { digits: string; end: number } | undefined {
  const found = EXTENSION.exec(text.slice(from));
  if (!found || !isRemark(text.slice(from, from + found.index))) return undefined;
  return { digits: found[1], end: from + found.index + found[0].length };
}

const digitsOf = (text = ''): string => text.replace(/\D/g, '');
/** Digits in words are part of a remark: 第1営業部, 平日10:00-18:00. A number has more of them in a row. */
const isRemark = (text: string): boolean =>
  (text.match(/\d[\d ()./-]*/g) ?? []).every((run) => digitsOf(run).length < 6);
/** Letters, or the hours: 03-0000-0000 (9:00-17:00). */
const HAS_WORDS = /\p{L}|\d:\d\d/u;
/** Digits right in front belong to the number, 212 to 555-0100. Hours and floors don't: 17:00, B1. */
const hasDigitsBefore = (front: string): boolean =>
  /\d[ ()./-]*$/.test(front.replace(/\d?\d:\d\d|\p{L}\d{1,4}/gu, ''));
/** Where one of these begins, with nothing in front but a remark. */
function startOf(typed: string, from: number, ways: readonly string[]): number | undefined {
  const starts = [...typed.matchAll(/(?<!\d)\d/g)].map(({ index }) => index);
  const start = starts.find((at) => at >= from && endOf(typed, at, ways) !== undefined);
  if (start === undefined) return undefined;
  const front = typed.slice(from, start);
  // Room 12 03-0000-0000: behind words, one that begins with a 0 or a + is whole
  const isWhole = typed[start] === '0' ? !/\+[\d ()./-]*$/.test(front) : front.endsWith('+');
  const isCut = hasDigitsBefore(front.replace(/\+$/, '')) && !(isWhole && /\p{L}/u.test(front));
  return isRemark(front) && !isCut ? start : undefined;
}
/** Words that say more than which kind of number it is. */
const saysMore = (words: string, field: PhoneField): boolean =>
  words.split(/[/|、,;()]+/).some((part) => HAS_WORDS.test(part) && !saysOnly(part, field));

/** What the English side says for one number: +81 3-0000-0000 ext. 12 (Main) */
const SHOWN = /^(\(?\+?\d[\d ().-]*\d)?(?: ?ext\. ?(\d+(?:, ?\d+)*))?(?: ?\((.+)\))?$/;

/**
 * Whether the English line says every number of the typed one, and no other:
 * the same digits in the same order, each with its extension, and a remark when
 * there was one. In folded text.
 */
export function isSameNumbers(
  typed: string,
  shown: string,
  field: PhoneField,
  codes: readonly string[]
): boolean {
  let at = 0;
  let words = '';
  const remarks: string[] = [];
  for (const one of shown.split(/ ?\/ (?=\(?\+|\d|ext)/)) {
    const [, number, extension, remark] = SHOWN.exec(one) ?? [];
    if (!number && !extension) return false;
    if (remark) remarks.push(remark);
    if (number) {
      const ways = typedAs(number, codes);
      const start = startOf(typed, at, ways);
      if (start === undefined) return false;
      words += `${typed.slice(at, start).replace(/[(+ ]+$/, '')}/`;
      at = endOf(typed, start, ways)!;
    }
    const its = extensionAt(typed, at);
    if (digitsOf(its?.digits) !== digitsOf(extension)) return false;
    if (its) {
      words += `${typed.slice(at, its.end).replace(EXTENSION, '')}/`;
      at = its.end;
    }
  }
  const rest = typed.slice(at);
  words += rest;
  if (!isRemark(rest)) return false;
  // a sign alone stands there as it was typed: 03-0000-0000 (*)
  if (remarks.length) return HAS_WORDS.test(words) || remarks.every((one) => words.includes(one));
  return !saysMore(words, field);
}

/** Whether this is what a phone dials for the first number of the line, extension included. */
export function isFirstNumber(
  typed: string,
  dial: string,
  extension: string | undefined,
  codes: readonly string[]
): boolean {
  const ways = typedAs(dial, codes);
  const start = startOf(typed, 0, ways);
  if (start === undefined) return false;
  const its = extensionAt(typed, endOf(typed, start, ways)!);
  return /\d+/.exec(its?.digits ?? '')?.[0] === extension;
}

/** Whether there is a number to dial on the line, and not only an extension. */
export const hasNumber = (typed: string): boolean =>
  !isRemark(typed.replace(RegExp(EXTENSION, 'giu'), ' '));
