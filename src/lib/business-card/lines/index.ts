/**
 * The entrance. Every line a person typed or pasted is understood here, once,
 * and turned into a value with parts. Both sides of the card, the QR code, the
 * file and the corrections work with these values; nothing behind this point
 * reads the typed text with a pattern of its own.
 *
 * A line has one of three outcomes: it is understood; it stays as typed and
 * carries one question to the person; or, further on, a typeface is missing
 * and the card says which characters can't be printed. Nothing is guessed
 * without being marked as a guess.
 */
import { inEnglish } from '../english';
import type { PostalSlice } from '../postal/slices';
import { fold, isJapanese, slim, tidy } from '../text';
import type { Field, Part, Person, Side } from '../types';
import { readAddress, type Address } from './address';
import { readHandles } from './handles';
import { readLink, type Link } from './link';
import { readMail, type Mail } from './mail';
import { readName, type Name } from './name';
import { homeOf } from './home';
import { readPhone, type Home, type Phone } from './phone';
import { readSeal, sealOf, type Seal } from './seal';
import type { Understood } from './types';

export type { Address } from './address';
export type { Link } from './link';
export type { Mail } from './mail';
export type { Name } from './name';
export type { Phone, PhoneNumber } from './phone';
export type { Seal } from './seal';
export type { Ask, Understood } from './types';

interface Values extends Partial<Record<Field, Understood>> {
  name?: Name;
  seal?: Seal;
  addr?: Address;
  tel?: Phone;
  mobile?: Phone;
  fax?: Phone;
  mail?: Mail;
  url?: Link;
}
/** The lines of a card, and where its phone numbers are. */
export interface Lines extends Values {
  home?: Home;
}

interface Words {
  typed: string;
  /** The person's own English, which comes first. */
  own?: string;
  /** Which of the two is out of date. */
  old?: Side;
}

/** Wording: a company, a department, a title. */
function readWords(
  { typed, own, old }: Words,
  english?: (text: string) => string | undefined
): Understood {
  const front = slim(typed);
  const line: Understood = { typed: typed || (own ?? ''), front, ...(old && { old }) };
  const guess = front && isJapanese(front) ? english?.(front) : undefined;
  // English written for another word gives way to what a list says about this one
  if (own && !(old === 'back' && guess)) return { ...line, back: own };
  if (front && !isJapanese(front)) return { ...line, back: front };
  return guess ? { typed, front, back: guess, guessed: true } : line;
}

/** One line by itself, as when somebody types it into the card in place of `before`. */
export function readLine(field: Field, typed: string, before?: Lines): Understood | undefined {
  if (!typed) return undefined;
  switch (field) {
    case 'name':
      return readName(typed);
    case 'seal':
      return readSeal(typed);
    case 'addr':
      return readAddress({ address: typed });
    case 'tel':
    case 'mobile':
    case 'fax':
      return readPhone(typed, field, before?.home);
    case 'mail':
      return readMail(typed);
    case 'url':
      return readLink(typed, before?.url);
    case 'sns':
      return readHandles(typed);
    case 'dept':
    case 'title':
      return readWords({ typed }, inEnglish);
    default:
      return readWords({ typed });
  }
}

/** Everything somebody typed. `postal` is Japan Post's list around their postcode, if it is there. */
export function understand(typed: Person, postal?: PostalSlice | null): Lines {
  const person = tidy(typed);
  const own = (text?: string) => (text ? fold(text) : undefined);
  const isOld = (part: Part) => !!person.old?.includes(part);
  /** Which of these two still says what it did before the other was changed. */
  const oldOf = (front: Part, back: Part) =>
    isOld(front) ? { old: 'front' as const } : isOld(back) ? { old: 'back' as const } : {};
  const { company, companyEn, dept = '', deptEn, title = '', titleEn, name, roma, yomi } = person;
  const home = homeOf(person);
  const lines: Lines = {
    home,
    company:
      company || companyEn
        ? readWords({
            typed: company || companyEn!,
            own: companyEn,
            ...oldOf('company', 'companyEn'),
          })
        : undefined,
    dept:
      dept || deptEn
        ? readWords({ typed: dept, own: own(deptEn), ...oldOf('dept', 'deptEn') }, inEnglish)
        : undefined,
    title:
      title || titleEn
        ? readWords({ typed: title, own: own(titleEn), ...oldOf('title', 'titleEn') }, inEnglish)
        : undefined,
    name:
      name || roma
        ? {
            // the reading of another name says nothing about this one
            ...readName(name || roma!, roma, isOld('yomi') ? undefined : yomi, person.family),
            ...oldOf('name', 'roma'),
          }
        : undefined,
    // the reading helps with kanji; on the English side the name is its own reading
    yomi: yomi
      ? { typed: yomi, front: yomi, ...(isOld('yomi') && { old: 'front' as const }) }
      : undefined,
    addr: readAddress({
      address: person.addr,
      code: person.zip,
      inEnglish: own(person.addrEn),
      ...oldOf('addr', 'addrEn'),
      postal,
    }),
  };
  for (const field of ['tel', 'mobile', 'fax', 'mail', 'url', 'sns'] as const)
    if (person[field]) Object.assign(lines, { [field]: readLine(field, person[field], { home }) });
  if (lines.name) lines.seal = person.seal ? readSeal(person.seal) : sealOf(lines.name);
  return Object.fromEntries(Object.entries(lines).filter(([, line]) => line)) as Lines;
}
