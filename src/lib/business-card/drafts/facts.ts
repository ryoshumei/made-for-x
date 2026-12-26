/**
 * Numbers, accounts and addresses are facts: corrected on one side of the
 * card, they change on the other one and in the QR code as well. Words belong
 * to the language they are written in, and change one side.
 */
import { homeOf } from '../lines/home';
import { insideOf, readPhone, type PhoneField, type PhoneNumber } from '../lines/phone';
import { fold, isJapanese } from '../text';
import type { Field, Part, Person } from '../types';

/** What a correction comes to: parts with a new text, and words the back has of its own. */
export interface Correction {
  parts: Partial<Record<Part, string>>;
  /** Without `to`, the back says it in the automatic words. */
  own?: { field: Field; of: string; to?: string };
}

const isSameNumber = (a?: PhoneNumber, b?: PhoneNumber): boolean =>
  a?.dial === b?.dial && a?.extension === b?.extension;

/** Another number on the English side is another number on the Japanese one. */
export function correctPhone(person: Person, field: PhoneField, to: string): Correction {
  const typed = person[field] ?? '';
  const home = homeOf(person);
  const [before, after] = [typed, to].map((text) => readPhone(text, field, home));
  // nobody can say what it is in the other language: both sides say what was typed
  if (!after.numbers.length) return { parts: { [field]: to }, own: { field, of: to } };
  const isSame =
    before.numbers.length === after.numbers.length &&
    before.numbers.every((number, i) => isSameNumber(number, after.numbers[i]));
  /** Without its country, if the card makes clear which one that is. */
  const short = (number: PhoneNumber): string => {
    const inside = insideOf(number);
    const [again] = readPhone(inside, field, home).numbers;
    return again?.dial === number.dial ? inside : number.abroad;
  };
  let front = typed;
  if (!isSame) {
    front = before.front;
    before.numbers.forEach((number, i) => {
      const next = after.numbers[i];
      if (!next || isSameNumber(number, next)) return;
      const text = number.text.includes('+') ? next.abroad : short(next);
      front = number.extension === next.extension ? front.replace(number.text, text) : '';
    });
    // one number more or less, or an extension: written anew, with the remarks it had
    if (!front || before.numbers.length !== after.numbers.length)
      front = after.numbers
        .map((number, i) => {
          const { note = '' } = before.numbers[i] ?? {};
          const { extension } = number;
          return (
            short(number) +
            (extension ? `（内線${extension}）` : '') +
            (isJapanese(note) ? `（${note}）` : '')
          );
        })
        .join(' / ');
  }
  const automatic = readPhone(front, field, home);
  const isAutomatic = to === automatic.back && !automatic.guessed;
  return { parts: { [field]: front }, own: { field, of: front, ...(!isAutomatic && { to }) } };
}

const ACCOUNT = /@[\w.-]*\w/g;

/** Instagram @hanako in English is インスタ @hanako in Japanese: the account is the same. */
export function correctAccounts(person: Person, to: string): Correction {
  const typed = person.sns ?? '';
  const [before, after] = [typed, to].map((text) => fold(text).match(ACCOUNT) ?? []);
  // one account more or less: the front has no words for it yet
  if (!isJapanese(typed) || before.length !== after.length)
    return { parts: { sns: to }, own: { field: 'sns', of: to } };
  let i = 0;
  const front = fold(typed).replace(ACCOUNT, () => after[i++]);
  const isSame = before.join() === after.join();
  const sns = isSame ? typed : front;
  return { parts: { sns }, own: { field: 'sns', of: sns, to } };
}

const NUMBERS = /\d+(?:-\d+)*/g;

/**
 * Two versions of a text differ in some numbers: put the same new numbers into
 * the text in the other language. Nothing when it isn't clear which is which.
 */
function carry(before: string, after: string, other: string): string | undefined {
  for (const pattern of [NUMBERS, /\d+/g]) {
    const [old, now] = [before, after].map((text) => fold(text).match(pattern) ?? []);
    if (old.length !== now.length) continue;
    const changed = new Map(old.map((number, i) => [number, now[i]]));
    const isClear = old.every((number, i) => changed.get(number) === now[i]);
    const there = fold(other).match(pattern) ?? [];
    const isThere = [...changed].every(
      ([number, next]) =>
        number === next ||
        there.filter((n) => n === number).length === old.filter((n) => n === number).length
    );
    if (isClear && isThere) return fold(other).replace(pattern, (n) => changed.get(n) ?? n);
  }
  return undefined;
}

const wordsIn = (text: string): string => fold(text).replace(/[\d\s-]+/g, ' ');
/** The code and the address, as the English one has them in one text. */
const whole = ({ zip = '', addr = '' }: Person): string => `${zip}\n${addr}`;

/** The Japanese address changed. The person's own English gets the new number, if that is all. */
export function correctAddress(person: Person, part: 'zip' | 'addr', to: string): Correction {
  const { addrEn } = person;
  if (!addrEn || !isJapanese(person.addr ?? '')) return { parts: { [part]: to } };
  const [before, after] = [whole(person), whole({ ...person, [part]: to })];
  const english = wordsIn(before) === wordsIn(after) ? carry(before, after, addrEn) : undefined;
  return { parts: { [part]: to, ...(english !== undefined && { addrEn: english }) } };
}

/** The English address changed. A new number in it is a new number in the Japanese one. */
export function correctEnglishAddress(person: Person, before: string, to: string): Correction {
  const [zip, addr] = carry(before, to, whole(person))?.split('\n') ?? [];
  // digits only: what else is in the text stays as it was typed
  const isNew = (part: 'zip' | 'addr', now?: string) => !!now && now !== fold(person[part] ?? '');
  return {
    parts: { ...(isNew('zip', zip) && { zip }), ...(isNew('addr', addr) && { addr }), addrEn: to },
  };
}
