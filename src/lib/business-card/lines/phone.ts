/**
 * Phone numbers. Google's libphonenumber says which country a number belongs to
 * and whether it is whole. This adds what people write around it: brackets, a
 * (0), an extension, a remark, a second number.
 */
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/core';
import countries from 'libphonenumber-js/min/metadata';
import { inEnglish } from '../english';
import { fold, isJapanese, narrow } from '../text';
import {
  ANY,
  behindCounter,
  isDirect,
  isKind,
  kindsIn,
  kindsOf,
  labelBefore,
  saysOnly,
  type PhoneField,
} from './phone-words';
import type { Found, Understood } from './types';

export {
  directIn,
  isDirect,
  isKind,
  kindsIn,
  kindsListed,
  kindsOf,
  labelBefore,
  saysOnly,
} from './phone-words';
export type { PhoneField } from './phone-words';

export interface PhoneNumber {
  /** As typed, in ordinary width: 03-0000-0000, (03)0000-0000. */
  text: string;
  /** Two letters, JP for Japan. Missing for a country code that several countries share. */
  country?: string;
  /** What a phone dials: +81300000000, or 0120000000 for a number that only works in Japan. */
  dial: string;
  /** The way it is written inside its country: 03-0000-0000. */
  home: string;
  /** The way it is written for the rest of the world: +81 3-0000-0000. */
  abroad: string;
  /** 123. Of several, all of them: 123, 124. */
  extension?: string;
  /** What stands beside it, as typed: 代表, 直通. */
  note?: string;
}

export interface Phone extends Understood {
  /** Every whole number on the line, in order. */
  numbers: PhoneNumber[];
}

/** Remarks as they are usually put in English. Anything else is a question to the person. */
const NOTES: Record<string, string> = {
  代表: 'Main',
  代: 'Main',
  '㈹': 'Main',
  大代表: 'Main',
  直通: 'Direct',
  直: 'Direct',
  ダイヤルイン: 'Direct',
  フリーダイヤル: 'Toll-Free',
  フリーコール: 'Toll-Free',
  通話無料: 'Toll-Free',
  コールセンター: 'Call Center',
  会社: 'Office',
  勤務先: 'Office',
  事務所: 'Office',
  オフィス: 'Office',
  本社: 'Head Office',
  支店: 'Branch',
  支社: 'Branch',
  受付: 'Reception',
  自宅: 'Home',
  携帯: 'Mobile',
  社用: 'Work',
  夜間: 'Night',
  緊急: 'Emergency',
  予約: 'Reservations',
  予約受付: 'Reservations',
  夜間受付: 'After Hours',
  '24時間受付': '24 Hours',
  '24時間対応': '24 Hours',
  FAX兼: 'Tel & Fax',
  FAX兼用: 'Tel & Fax',
  FAX共通: 'Tel & Fax',
  '兼 FAX': 'Tel & Fax',
  兼FAX: 'Tel & Fax',
  'TEL/FAX': 'Tel & Fax',
  '電話/FAX': 'Tel & Fax',
};
const known = (text: string): string | undefined =>
  NOTES[text.replace(/(?<=代表|直通)(?:電話|番号|ダイヤル)$/, '')] ??
  NOTES[text.replace(/fax/i, 'FAX').replace(/・|＆|&/g, '/')];
/** Several of them at once: 本社（代表）, 本社・受付. */
function noteOf(text: string): string | undefined {
  const one = known(text);
  if (one) return one;
  const parts = text.split(/[ ・/()]+/).map(known);
  return parts.every(Boolean) ? parts.join(', ') : undefined;
}
/**
 * 営業部直通 → Sales Department, Direct. A guess, and marked as one. 市場直通 is a
 * direct line as well, whoever may say what the market is; all else stays.
 */
function noteInEnglish(text: string): string {
  if (!isJapanese(text)) return text;
  const parts = text
    .split(/[ ・/()]+|(?=(?:直通|代表)$)/)
    .filter(Boolean)
    .map((part) => known(part) ?? inEnglish(part));
  if (parts.every(Boolean)) return parts.join(', ');
  return (/(?:直通|代表)$/.test(text) && parts[parts.length - 1]) || text;
}

/**
 * How mobile numbers begin, where that can be told: Japan's have ten digits
 * behind the 0, and 06 in Osaka has nine. In America nobody can tell.
 */
const IS_MOBILE = RegExp(
  '^\\+(?:81[6-9]0\\d{8}$|' +
    '447[1-57-9]|3538|33[67]|34[67]|393|491[567]|436|417[4-9]|316|324[5-9]|3519|467[0236]|47[49]|358(?:4|50)|' +
    '48(?:5[0137]|6|7[2-9]|88)|420[67]|4219|36[2357]0|407|306|905|9725|9715|9665|201[0-25]|91[6-9]|923|8801|' +
    '861[3-9]|852[569]|8869|821|65[89]|601|628|66[689]|84[35789]|639|61[45]|642|55\\d\\d9|27[6-8]|234[789]|254[17])'
);
export const isMobile = ({ dial }: PhoneNumber): boolean => IS_MOBILE.test(dial);

/** The remark in brackets right before a number is about that number: (代表)03-0000-0000 */
export const isRemarkBefore = (text: string): boolean => /[)\]】] ?$/.test(text);

/** Groups of digits as somebody writes a telephone number, in whatever country. */
const GROUPS = /^\(?\+? ?\(?\d+\)?(?:[ ./-]{1,3}\(?\d+\)?)*$/;
/** 03-0000-0000〜3, 03-0000-0000・0001: the numbers of a firm with several lines. The card asks about them. */
const SEVERAL = /(?: ?[~〜・,] ?\d{1,4}){1,3}$/;
/** The same without a label: it begins with a 0 or a country, or is grouped as in America or China. */
const ALONE =
  /^(?:\(?\+|\(?0\d{1,4}[-) ./]{1,2}\d{1,4}[-) ./]|0\d{2,5}[ /-]\d{5,8}$|[6-9]\d{2}([ .])\d{3}\1\d{3}$|\(\d{2}\) ?\d{4,5}[ -]\d{4}$|\(?[2-9]\d{2}\)?[ .-]\d{3}[ .-]\d{4}$|1[3-9]\d[ -]?\d{4}[ -]?\d{4}$|81[- ]\d{1,4}[- ]\d{2,4}[- ]\d{4}$)/;

const A_DATE =
  /^(?:19|20)\d{2}[-./ ]\d{1,2}[-./ ]\d{1,2}$|^\d{1,2}[-./ ]\d{1,2}[-./ ](?:19|20)\d{2}$/;
const A_POSTCODE = /^(?:\d{5}-\d{3,4}|\d{4}-\d{3}|\d{3}-\d{4})$/;
/**
 * Nothing but digits, as many as a phone number has: 55 00 00 83. They may be
 * one, if they stand below an address in a country that writes them like this.
 */
export function isDigits(piece: string): boolean {
  const count = piece.replace(/\D/g, '').length;
  const isOther = A_DATE.test(piece) || A_POSTCODE.test(piece) || /^[^0(].*\//.test(piece);
  return count > 6 && count < 13 && GROUPS.test(piece) && !isOther;
}

export interface FoundPhone extends Found {
  kinds: PhoneField[];
  /** 直通, Direct: the phone on somebody's own desk. */
  isDirect?: boolean;
  /** Missing when the digits look like a number, but aren't one of Japan or behind a +. */
  number?: PhoneNumber;
  /** 代表, 直通: a remark in front of the number. */
  note?: string;
}

/** (215) 555-0138 ext. 41: the number, and all that stands behind it. */
const splitExtension = (text: string): [string, string?] => {
  const at = text.search(IS_EXTENDED);
  return at > 0 ? [text.slice(0, at), text.slice(at)] : [text];
};

/** 206.555.0124 fax, 312-555-0121 (o), 06 0000 0000 (mobiel) */
const LABEL_BEHIND = RegExp(
  '^(.*\\d\\)?),? ?(?:(fax|direct(?: line)?|mobile|cell|mob|office|main|home|work|tel|phone)' +
    `|[([] ?(o|w|${ANY}) ?[)\\]])$`,
  'iu'
);

/** 第1営業部直通 03-…, 代表（24時間）：03-…: the first digits belong to their words. */
export const startOfDigits = (text: string): number =>
  text.search(/[(+]*\d+(?![\d\p{Script=Han}])/u);

/** Whether all of this is one phone number, with what stands around it. */
export function phoneIn(piece: string): FoundPhone | undefined {
  // CEP 00000-000 is a postcode in Brazil, and Cep a mobile phone in Turkey
  if (/^cep\b\W{0,3}\d{5}-?\d{3}$/i.test(piece)) return undefined;
  const [, digits, word, letter] = LABEL_BEHIND.exec(piece) ?? [];
  const behind = word ?? letter ?? '';
  // 03-0000-0000（直通）: that says more than TEL does, and stays with its number
  if (digits && !labelBefore(behind)?.note) {
    const found: FoundPhone | undefined =
      phoneIn(digits) ??
      (isDigits(digits) ? { from: 0, to: digits.length, isLabelled: false, kinds: [] } : undefined);
    // Fax: +44 … (direct) is a fax, and Tel. +49 … (mobil) a mobile phone
    const isSaid = !!found?.kinds.length && !kindsIn(behind).length;
    if (found)
      return {
        ...{ ...found, isLabelled: true, kinds: isSaid ? found.kinds : kindsOf(behind) },
        isDirect: !!found.isDirect || isDirect(behind),
      };
  }
  const start = behindCounter(piece);
  const first = startOfDigits(piece.slice(start));
  if (first < 0) return undefined;
  for (let from = start; from <= start + first; from++) {
    if (!/[(+\d]/.test(piece[from])) continue;
    const front = piece.slice(0, from);
    const label = labelBefore(front);
    const isLabel = label ? !/[\p{L}\p{N}]/u.test(front.slice(0, label.from)) : !front.trim();
    if (!isLabel) continue;
    // Travessa … 0 r/c, 3000-000 Coimbra: one letter and a comma make no number of a postcode
    if (/^\p{L} ?, ?$/u.test(front) && A_POSTCODE.test(piece.slice(from))) continue;
    const { kinds = [], note, isDirect } = label ?? {};
    const found = phoneAt(piece, from);
    const isWhole = found && /^[)\]】.,;]*$/.test(piece.slice(found.end));
    const line = { from, isLabelled: !!label, kinds, isDirect, ...(note && { note }) };
    if (isWhole && !(found.number.note && note))
      return { ...line, to: found.end, number: found.number };
    const [bare, extension = ''] = splitExtension(piece.slice(from).replace(/[\]】.,;]+$/, ''));
    const one = bare.replace(SEVERAL, '');
    const count = one.replace(/\D/g, '').length;
    const isNumber =
      GROUPS.test(one) && count < 16 && (label ? count > 5 : count > 8 && ALONE.test(one));
    if (isNumber && (!found || one !== bare))
      return { ...line, to: from + bare.length + extension.length };
  }
  return undefined;
}

// ---- the number itself

/** Digits as people group them, with at most three signs between two groups. */
const RUN = /\(?\+? ?\(?\d+(?:[ ().-]{1,3}\d+)*/y;
/** A date or a time has begun, and its first digits are not the number's last. */
const DATE = /^ ?[:年月日時分階]/;
const MOST_GROUPS = 9;

/** 81-(0)3-…, +81 (0)3-…: whatever stands before a (0) is a country's code. */
const INNER_ZERO = /^\D*([1-9]\d{0,2})\D{0,3}\(0\)[ .-]?/;
/**
 * 0081-3-…, 010-81-3-…: the digits that lead out of a country, where a card has
 * a plus. Japan's own 0066, 0077 and 0088 begin alike, and behind 010 a mobile
 * phone in Korea has eight digits.
 */
const WAY_OUT = /^\(?(?:00(?!37|66|77|78|88(?!6))|010(?=(?:\D*\d){9}))[ .-]?(?=[1-9])/;
/** From North America it is 011, and from nearly everywhere else 00. */
const wayOut = (country: string): RegExp => {
  if (!country || country === 'JP') return WAY_OUT;
  return /^(?:US|CA)$/.test(country) ? /^\(?011[ .-]?(?=[1-9])/ : /^\(?00[ .-]?(?=[1-9])/;
};

/**
 * Behind the 0 Japan has ten digits for mobile phones, IP phones and 0800, and
 * nine for everything else. The library also lets a mobile number pass that
 * lacks one: 090-0000-000. Only 06 (Osaka) begins like the new 060 phones.
 */
const isWholeInJapan = (national: string, area: string): boolean =>
  national.length === (/^[25-9]0/.test(national) && area !== '06' ? 10 : 9);
/** Free and special numbers, which can't be reached from other countries. */
const ONLY_IN_JAPAN = /^0(?:120|800|570|990|1[78]0)$/;

interface NumberAt {
  number: PhoneNumber;
  end: number;
}

/** The phone number that begins at `from`, in folded text: the longest whole one. */
function numberAt(text: string, from: number, home: string): NumberAt | undefined {
  RUN.lastIndex = from;
  const run = RUN.exec(text)?.[0];
  if (!run) return undefined;
  const ends = [...run.matchAll(/\d+/g)].slice(0, MOST_GROUPS).map((m) => m.index + m[0].length);
  for (const length of ends.reverse()) {
    let end = from + length;
    if (DATE.test(text.slice(end))) continue;
    const part = text.slice(from, end);
    const open = part.split('(').length - part.split(')').length;
    if (open === 1 && text[end] === ')') end++;
    else if (open) continue;
    const number = whole(text.slice(from, end), home);
    if (number) return { number, end };
  }
  return undefined;
}

/** `inside`: the country of a number that doesn't say it with a +. Without one, only a + will do. */
function whole(typed: string, inside: string): PhoneNumber | undefined {
  const text = typed.replace(INNER_ZERO, '+$1 ').replace(wayOut(inside), '+');
  const isAbroad = text.includes('+');
  const digits = text.replace(/\D/g, '');
  if (!isAbroad && (!inside || (inside === 'JP' && digits[0] !== '0'))) return undefined;
  const found = parsePhoneNumberFromString(
    isAbroad ? `+${digits}` : digits,
    { defaultCountry: (inside || 'JP') as CountryCode, extract: false },
    countries
  );
  if (!found) return undefined;
  const { country, nationalNumber } = found;
  if (!isAbroad && inside !== 'JP') {
    // the 0 in front is gone, unless this country has none: 0300000000 is no number in America
    const isRight = found.isValid() || (found.isPossible() && nationalNumber[0] !== '0');
    if (!isRight) return undefined;
    const isGrouped = /\d\D+\d/.test(text);
    const own = isGrouped ? text.replace(/^\(([^()]*)\)$/, '$1') : found.formatNational();
    // the library knows no groups for some: then the typed ones, without the 0
    const official = found.formatInternational();
    const isBare = isGrouped && !/^\+\d+ .*\d\D+\d/.test(official);
    const abroad = isBare
      ? `+${found.countryCallingCode} ${own.replace(/^\(?0?(\d*)\)?/, '$1')}`
      : official;
    return { text: typed, country: country ?? inside, dial: found.number, home: own, abroad };
  }
  if (country !== 'JP') {
    if (!isAbroad || !found.isPossible()) return undefined;
    // the groups are the typed ones, unless there are none or a 0 too many: +44 020 0000 0000
    const isGrouped = /\d\D+\d/.test(text.replace(/^\D*\d{1,3}/, ''));
    const isDialled = `+${digits}` === found.number;
    const abroad =
      isGrouped && isDialled ? text.replace(/^\((.*)\)$/, '$1') : found.formatInternational();
    return { text: typed, country, dial: found.number, home: abroad, abroad };
  }

  // the groups are the typed ones, without the country's code and the 0
  let before = digits.length - nationalNumber.length;
  let groups = text.match(/\d+/g)!.flatMap((group) => {
    const own = group.slice(before);
    before = Math.max(0, before - group.length);
    return own ? [own] : [];
  });
  // and the library's when the digits ran on without any
  if (groups.length === 1) groups = found.formatNational().replace(/^0/, '').match(/\d+/g)!;
  const area = `0${groups[0]}`;
  if (!found.isValid() || !isWholeInJapan(nationalNumber, area)) return undefined;
  const home = `0${groups.join('-')}`;
  const onlyInJapan = ONLY_IN_JAPAN.test(area);
  return {
    text: typed,
    country,
    dial: onlyInJapan ? `0${nationalNumber}` : found.number,
    home,
    abroad: onlyInJapan ? home : `+${found.countryCallingCode} ${groups.join('-')}`,
  };
}

const EXTENSION =
  '(?:内線(?:番号)?|内|內線|内线|分機|分机|轉|转|poste|ramal|anexo|interno|durchwahl|extension|extn?|loc(?:al)?|x|#|;ext=) ?[.:]? ?(\\d{1,7}(?: ?[・、,] ?\\d{1,7})*)';
/** 内線 123, (ext. 45), all by itself. Interno 12 may as well be a door. */
const ONLY_EXTENSION =
  /^\(? ?(?:内線(?:番号)?|內線|内线|分機|分机|extension|extn?|loc(?:al)?|poste|ramal|anexo)\.? ?:? ?\d{2,7}(?:[-・、,/ ]{1,2}\d{2,7})* ?\)?$/iu;
export const isExtension = (piece: string): boolean => ONLY_EXTENSION.test(piece);
const IS_EXTENDED = RegExp(`[ ,]{0,2}(?:\\( ?${EXTENSION} ?\\)|${EXTENSION})$`, 'i');
const BEHIND = {
  // 内線123、06-0000-0000: the second one isn't an extension, and 内線12 9:00-17:00 are the hours
  extension: RegExp(
    `[ ,]{0,2}(?:\\( ?${EXTENSION} ?\\)|${EXTENSION}(?![\\d-]| \\d(?!\\d?:\\d|\\d{0,2}\\p{L})))`,
    'iuy'
  ),
  note: / ?\( ?([^()\0]{1,30}?) ?\)/y,
  sign: / ?(㈹)/y,
  // 直通 03-0000-0000: the word belongs to the number behind it
  bare: / ?(代表|直通)(?![\p{L}\p{N}]| ?:? ?[(+]*\d)/uy,
};
const behind = (pattern: RegExp, text: string, at: number) => {
  pattern.lastIndex = at;
  return pattern.exec(text);
};

/**
 * Remarks behind a number: any of them, only `known` ones, as in a signature
 * where it may be something else, or none, when they stand in front of theirs.
 */
export type Remarks = 'any' | 'known' | 'none';

/** （代表）, （携帯）, （編集部直通）: whatever desk it is. */
const isRemark = (text: string): boolean =>
  !!noteOf(text) || isKind(text) || /^[\p{Script=Han}ァ-ヶー]{1,10}直通$/u.test(text);

/** The phone number that begins at `from` in folded text, with its extension and a remark. */
export function phoneAt(
  text: string,
  from: number,
  remarks: Remarks = 'known',
  home = 'JP'
): NumberAt | undefined {
  const found = numberAt(text, from, home);
  if (!found) return undefined;
  const { number } = found;
  let { end } = found;
  // the extension may stand before or behind the remark
  for (let round = 0; round < 2; round++) {
    const extension = !number.extension && behind(BEHIND.extension, text, end);
    if (extension) {
      number.extension = (extension[1] ?? extension[2]).match(/\d+/g)!.join(', ');
      end += extension[0].length;
    }
    if (number.note || remarks === 'none') continue;
    const { note, sign, bare } = BEHIND;
    const remark = behind(note, text, end) ?? behind(sign, text, end) ?? behind(bare, text, end);
    if (remark && (remarks === 'any' || isRemark(remark[1]))) {
      [, number.note] = remark;
      end += remark[0].length;
    }
  }
  return { number, end };
}

// ---- a line of its own

const said = ({ abroad, extension, note }: PhoneNumber): string => {
  const english = note && (noteOf(note) ?? noteInEnglish(note));
  return abroad + (extension ? ` ext. ${extension}` : '') + (english ? ` (${english})` : '');
};

/** （広報担当）03-0000-0000: here the remarks stand in front of their numbers. */
const REMARK_FIRST = /^[^+\d]*\) ?(?=[(+\d])/;

/** +33, for a country in two letters. */
export const callingCode = (country: string): string | undefined => {
  try {
    return `+${getCountryCallingCode(country as CountryCode, countries)}`;
  } catch {
    return undefined;
  }
};

/** Every country and territory with phone numbers of its own, as two letters. */
export const countriesWithPhones = (): string[] => getCountries(countries);

/** What the card says about where its numbers are, when they don't say it with a + themselves. */
export interface Home {
  /** The country of the address, or of another number that has a +. */
  country?: string;
  /** What the person answered. */
  chosen?: string;
  /** The one country that the ending of the mail address or the site says: hello@example.fr */
  sign?: string;
  /** `kanji`: nothing but kanji, which can be Chinese as well. `other`: no Japanese at all. */
  speaks: 'japanese' | 'kanji' | 'other';
  /** Every country that anything speaks for, the likeliest first: 公司 is a firm in several. */
  signs: readonly string[];
}
const NOWHERE: Home = { speaks: 'japanese', signs: [] };

/** Every whole number of a text without a +, read as one of this country. */
function numbersOf(text: string, country: string): PhoneNumber[] {
  const numbers: PhoneNumber[] = [];
  for (let at = 0; at < text.length; at++) {
    if (!/[(+\d]/.test(text[at]) || /\d/.test(text[at - 1] ?? '')) continue;
    const found = phoneAt(text, at, 'none', country);
    if (!found) continue;
    if (!found.number.text.includes('+')) numbers.push(found.number);
    at = found.end - 1;
  }
  return numbers;
}

/** The number in this text, read as one of this country. */
export const numberIn = (text: string, country: string): PhoneNumber | undefined =>
  numbersOf(fold(text), country)[0];

/** Whether such numbers are given to somebody, and not only as long as others. */
export const isInUse = ({ dial }: PhoneNumber): boolean =>
  dial[0] !== '+' || !!parsePhoneNumberFromString(dial, countries)?.isValid();

const groupsOf = (text: string): string =>
  (text.match(/\d+/g) ?? []).map((g) => g.length).join('-');
/**
 * How people in Japan group their numbers. Three, three and four digits are
 * written in many countries, and here only where the first three are an area.
 */
const IN_JAPAN =
  /^0(?:[346]-\d{4}-\d{4}|\d{3}-\d{2}-\d{4}|\d{4}-\d-\d{4}|[5-9]0-\d{4}-\d{4}|800-\d{3}-\d{4}|(?:120|570|990|1[78]0)-\d{2,3}-\d{3,4}|(?!20)\d{2}-(\d{3})-\d{4}|\d{9,10})$/;
function looksJapanese({ text, home }: PhoneNumber): boolean {
  const groups = IN_JAPAN.exec(text.replace(/[ .()-]+/g, '-').replace(/^-|-$/g, ''));
  if (!groups?.[1]) return !!groups;
  // 046 is an area, though a part of it has four digits; 031 is none, because Tokyo is 03
  const [own, area = ''] = [home, whole(text.replace(/\D/g, ''), 'JP')?.home].map(
    (number) => number?.split('-')[0]
  );
  return area.startsWith(own!);
}
/** (212) 555-0147, 212.555.0147: nobody but North America groups them like this. */
const IN_AMERICA = /(?<![\d+])(?:\([2-9]\d{2}\) ?|[2-9]\d{2}[-. ])[2-9]\d{2}[-. ]\d{4}(?![\d-])/;
/** 01 99 00 21 01: five pairs are French, whatever the address says. */
const IN_FRANCE = /(?<![\d+])0[1-9](?:[ .-]\d{2}){4}(?!\d)/;

/**
 * The country in which a number without a + is read. The address says it, or
 * the person did; Japan without either only if the number looks like one from
 * there and nothing speaks against it; and then the ending of the mail address
 * or the site. If two things disagree, or nothing says it, it is asked.
 */
function countryIn(text: string, { country, chosen, sign, speaks, signs }: Home) {
  const fits = (one: string): number => {
    const numbers = numbersOf(text, one);
    return numbers.length ? (numbers.every(isInUse) ? 2 : 1) : 0;
  };
  const local = numbersOf(text, 'JP');
  const isLocal = local.length > 0 && local.every(looksJapanese);
  // 03-0000-0000 beside an address in Paris, 01 99 00 21 01 beside one in Tokyo
  const isForeign = (one: string) =>
    one === 'JP'
      ? IN_FRANCE.test(text)
      : isLocal &&
        /-/.test(text) &&
        numbersOf(text, one).some(
          (number) => groupsOf(number.text) !== groupsOf(national(number.dial) ?? number.text)
        );
  if (country && fits(country) && (!isForeign(country) || chosen === country)) return { country };
  if (chosen && fits(chosen)) return { country: chosen };
  const isOurs =
    speaks === 'japanese' ||
    (!signs.length &&
      isLocal &&
      (speaks === 'kanji' || local.every(({ text: t }) => !/ /.test(t))));
  if (!country && local.length && isOurs && !IN_FRANCE.test(text)) return { country: 'JP' };
  if (!country && sign && fits(sign) && !isForeign(sign)) return { country: sign };
  const all = [
    ...(country ? [country] : []),
    ...signs,
    ...(IN_AMERICA.test(text) ? ['US'] : []),
    ...(IN_FRANCE.test(text) ? ['FR'] : []),
    'JP',
  ];
  const [sure, maybe] = [2, 1].map((least) => all.filter((one) => fits(one) >= least));
  return { choices: [...new Set(sure.length ? sure : maybe)] };
}
const national = (dial: string): string | undefined =>
  parsePhoneNumberFromString(dial, countries)?.formatNational();
/** The way it is written inside its country, also when it was typed with a +. */
export const insideOf = ({ country, dial, home }: PhoneNumber): string =>
  country === 'JP' ? home : (national(dial) ?? home);

/** Everything a phone line can hold: 03-0000-0000（代表）, TEL 03-0000-0000 / 06-0000-0000 */
export function readPhone(typed: string, field: PhoneField, where: Home = NOWHERE): Phone {
  const text = fold(typed);
  const { country = '', choices } = countryIn(text, where);
  // the design prints the label itself
  const own = text.slice(0, behindCounter(text)) || (/^[^+\d(]+(?=[(+\d])/.exec(text)?.[0] ?? '');
  const label = own && labelBefore(own);
  const start =
    label && label.from === 0 && !label.note && label.kinds.join() === field ? own.length : 0;
  const remarks = REMARK_FIRST.test(text.slice(start)) ? 'none' : 'any';

  const numbers: PhoneNumber[] = [];
  const runs: [from: number, to: number][] = [];
  const loose: string[] = [];
  let from = start;
  for (let at = start; at < text.length; at++) {
    const found =
      /[(+\d]/.test(text[at]) &&
      !/\d/.test(text[at - 1] ?? '') &&
      phoneAt(text, at, remarks, country);
    if (!found) continue;
    const { number } = found;
    loose.push(text.slice(from, at));
    const end = at + number.text.length;
    runs.push([at, end]);
    numbers.push(number);
    at = from = found.end;
    at--;
  }
  loose.push(text.slice(from));

  // words before a number or behind the last one are remarks, with or without brackets
  const isUnclear = loose.filter((piece, i) => {
    const words = piece.replace(/[()| ]+/g, ' ').replace(/^[ /、,・;:.]+|[ /、,・;:.]+$/g, '');
    if (!words) return false;
    const number = numbers[i] ?? numbers[numbers.length - 1];
    // digits alone are half a number (03-0000-0000~3), many of them one with a mistake in it
    const others = words.replace(/\d{1,2}:\d{2}/g, 'hh:mm');
    const isRemark = /\p{L}/u.test(others) && others.replace(/\D/g, '').length < 6;
    if (!number || number.note || !isRemark) return true;
    if (!saysOnly(words, field) || noteOf(words)) number.note = words;
    return false;
  }).length;

  // a number in ordinary width, words as typed, and digits in a row, which nobody can read out, in groups
  const words = narrow(typed);
  let front = '';
  runs.forEach(([open, close], i) => {
    const { text: digits, home, abroad } = numbers[i];
    const grouped = /^\d+$/.test(digits) ? home : /^\+\d+$/.test(digits) ? abroad : digits;
    front += words.slice(runs[i - 1]?.[1] ?? start, open) + grouped;
    if (i === runs.length - 1) front += words.slice(close);
  });
  if (!runs.length) front = words.slice(start);

  const line = { typed, front, numbers };
  if (!numbers.length) {
    const extension = /^(?:内線(?:番号)?|ext\.?) ?:? ?(\d{1,7})$/i.exec(text)?.[1];
    if (extension) return { ...line, back: `ext. ${extension}` };
    const isLong = /(?:\d\D*){6}/.test(text);
    const isWithoutArea = /^[^+\d]*(?:[1-9]|010)/.test(text) && isLong;
    const isAbroad = !where.country && where.speaks === 'other';
    if (choices && (choices.length || (isAbroad && isLong)))
      return { ...line, back: front, ask: 'country', choices };
    return { ...line, back: front, ask: isWithoutArea ? 'area' : 'phone' };
  }
  // half understood isn't understood: it stands in no code either
  if (isUnclear) return { typed, front, numbers: [], back: front, ask: 'phone' };
  const back = numbers.map(said).join(' / ');
  const isGuess = numbers.some(({ note = '' }) => !noteOf(note) && isJapanese(note));
  return { ...line, back, ...(isGuess && { guessed: true as const }) };
}
