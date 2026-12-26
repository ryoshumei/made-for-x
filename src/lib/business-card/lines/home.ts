/** Where the phone numbers of a card are, as far as something on it says so. */
import { fold } from '../text';
import type { Person } from '../types';
import { countryOf } from './countries';
import { phoneAt, type Home } from './phone';

/** Endings that belong to a country and are used by everybody: example.io, example.me */
const FOR_EVERYBODY = /^(?:io|me|co|tv|ai|cc|to|fm|gg|sh|ws|la|ly|gl|im|so|st|eu|vc|bz|mn|ms|nu)$/;
const BY_ENDING: Record<string, string> = { uk: 'GB' };

/** example.co.uk → GB, hello@example.fr → FR */
export function countryOfHost(text = ''): string | undefined {
  const host = /(?:@|\/\/|^)([^\s/@]+\.[a-z]+)(?=$|[/\s?#:])/i.exec(fold(text).trim())?.[1];
  const ending = host?.toLowerCase().split('.').pop() ?? '';
  if (ending.length !== 2 || FOR_EVERYBODY.test(ending)) return undefined;
  return BY_ENDING[ending] ?? ending.toUpperCase();
}

/** Numbers with a + say their country, and the ones beside them are mostly from there, too. */
function countryOfNumbers(typed: readonly (string | undefined)[]): string | undefined {
  const countries = typed.flatMap((line) => {
    const text = fold(line ?? '');
    const at = text.search(/\+|\(\+/);
    const country = at < 0 ? undefined : phoneAt(text, at, 'none', '')?.number.country;
    return country ? [country] : [];
  });
  return new Set(countries).size === 1 ? countries[0] : undefined;
}

export function homeOf(person: Person): Home {
  const { zip = '', addr = '', addrEn = '', tel, mobile, fax, mail, url } = person;
  const words = [person.company, person.dept, person.title, person.name, person.yomi].join(' ');
  const hosts = [mail, url].flatMap((text) => countryOfHost(text) ?? []);
  const country =
    countryOf(`${/^〒?\d{3}-\d{4}$/.test(zip) && addr ? '〒' : ''}${zip} ${addr}`) ??
    countryOf(addrEn) ??
    countryOfNumbers([tel, mobile, fax]);
  const inCompany = countryOf(person.company ?? '');
  const inKorea = /\p{Script=Hangul}/u.test(words) ? ['KR'] : [];
  const isFirmAbroad = /公司/.test(words) && !/株式/.test(words);
  const named = isFirmAbroad && inCompany && inCompany !== 'JP' ? [inCompany] : [];
  const firms = isFirmAbroad ? [/股份/.test(words) ? ['TW', 'CN'] : ['CN', 'TW'], 'HK'].flat() : [];
  const signs = [...inKorea, ...named, ...firms, ...hosts.filter((host) => host !== 'JP')];
  // 苏州… in the name of the firm, …@example.fr: one country, and nothing that names another one
  const [sign, ...others] = new Set([...inKorea, ...named, ...hosts]);
  const isJapanese =
    /[ぁ-ゖァ-ヺ]|株式会社|有限会社|合同会社|㈱|㈲/.test(words) ||
    (hosts.includes('JP') && !signs.length);
  const isKanji = /\p{Script=Han}/u.test(words + addr);
  return {
    ...(country && { country }),
    ...(person.country && { chosen: person.country }),
    ...(sign && !others.length && { sign }),
    speaks: isJapanese ? 'japanese' : isKanji ? 'kanji' : 'other',
    signs: [...new Set(signs)],
  };
}
