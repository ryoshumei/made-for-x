import {
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  type CountryCode,
} from 'libphonenumber-js/max';
import examples from 'libphonenumber-js/mobile/examples';
import { stylesFor, type CardOptions } from '..';
import { understand, type Understood } from '../lines';
import type { Card, Field, Person, Side } from '../types';
import { around } from './postal';
import { make } from './print/cards';
import * as written from './written';
import { SAME, type Mark } from './written';

// a row may lack its last column, and Jest would wait for a callback there: hence the (...[ ])

/** What a side has to say about a line, and what the page has to ask. */
interface Wanted {
  front: string;
  /** '' while nobody has said it in English. */
  back: string;
  marks: Mark[];
}

/** Said in words, and then drawn: both sides of a card, every letter of the line in its order. */
async function expectLine(field: Field, person: Person, wanted: Wanted, options = {}) {
  const { front, back, marks } = wanted;
  const line = understand(person, (options as CardOptions).postal)[field] as Understood;
  const asks = marks.filter((mark) => mark !== 'guess');
  expect({ front: line.front, back: line.back ?? '' }).toEqual({ front, back });
  expect([line.guessed ?? false, line.ask]).toEqual([marks.includes('guess'), asks[0]]);

  // something else on the card, so that no side is empty
  const other = field === 'company' ? { roma: 'Mori' } : { companyEn: 'Mihon Inc.' };
  for (const side of ['front', 'back'] as const) {
    const card = await cardOf({ ...other, ...person }, side, options);
    const text = wanted[side];
    expect(card.problems).toEqual([]);
    expect(lettersOf(card, field)).toBe(text.replace(/ /g, ''));
    expect(card.guessed.includes(field)).toBe(side === 'back' && marks.includes('guess'));
    expect(card.untranslated.includes(field)).toBe(side === 'back' && !text);
    const isAsked = card.unclear.some((one) => one.field === field && one.ask === asks[0]);
    expect(isAsked).toBe(asks.length > 0 && (text === front || asks[0] === 'postcodes'));
  }
}

const cardOf = (person: Person, side: Side, options = {}): Promise<Card> =>
  make(person, { style: 'yohaku', side, qr: true, ...options });
const lettersOf = ({ shapes }: Card, field: Field): string =>
  shapes
    .filter((s) => s.kind === 'text' && s.field === field && !s.isLabel)
    .flatMap((s) => s.letters ?? [])
    .join('');
const codeOf = (card: Card) => card.shapes.find((s) => s.kind === 'qr')?.text;
const plain = (text: string, typed: string) => (text === SAME ? typed : text);

describe.each(Object.entries(written.PHONES))('phone numbers %s', (_, rows) => {
  test.each(rows)('%s', async (...[typed, front, back, dials, mark]) => {
    const person = { name: '森', tel: typed };
    const said = {
      front: plain(front, typed),
      back: plain(back, typed),
      marks: mark ? [mark] : [],
    };
    await expectLine('tel', person, said);
    const card = await cardOf(person, 'front');
    expect(codeOf(card)).toBe(dials ? `MECARD:N:森;TEL:${dials};;` : undefined);
    expect(card.noCode).toBe(dials ? undefined : true);
    if (mark && mark !== 'guess') expect(card.unclear).toEqual([{ field: 'tel', ask: mark }]);
  });
});

describe('the country of a number that has no code', () => {
  type Case = [says: string, person: Person, tel: string | undefined, ask?: string];
  const FIRM = { company: 'Mihon Ltd', name: 'Nora Lind' };
  // the back says the number with its code, or nobody knows it and the page asks
  test.each<Case>([
    ['the address', { addr: '00 High Street, London E1 0AA' }, '+44 20 7946 0000'],
    ['the ending of the mail address', { mail: 'nora@example.org.uk' }, '+44 20 7946 0000'],
    ['the ending of the site', { url: 'https://mihon.example.co.uk/en' }, '+44 20 7946 0000'],
    ['both', { mail: 'n@example.co.uk', url: 'www.example.co.uk' }, '+44 20 7946 0000'],
    ['nothing', { mail: 'nora@example.com' }, undefined, 'country'],
    ['an ending that everybody uses', { mail: 'nora@example.io' }, undefined, 'country'],
    ['two endings', { mail: 'n@example.co.uk', url: 'example.fr' }, undefined, 'country'],
    ['a country without such numbers', { mail: 'nora@example.sg' }, undefined, 'phone'],
  ])('%s: 020 7946 0000', (...[, person, back, ask]) => {
    const { tel } = understand({ ...FIRM, tel: '020 7946 0000', ...person });
    expect(tel!.front).toBe('020 7946 0000');
    expect([tel!.back, tel!.ask]).toEqual([back ?? tel!.front, ask]);
  });

  test.each<[person: Person, tel: string, back: string]>([
    [{ mail: 'kaya@kanzlei.example.de' }, '089 0000 226', '+49 89 0000226'],
    [{ mail: 'mairie@example.fr' }, '04 00 00 22 09', '+33 4 00 00 22 09'],
    [{ mail: 'jane@example.ca' }, '(418) 555-0147', '+1 418 555 0147'],
    [{ mail: 'kim@example.co.kr' }, '02-000-0000', '+82 2 000 0000'],
    [{ mail: 'lin@example.com.tw' }, '02-0000-7718', '+886 20 000 7718'],
    // the name of a firm says where it is
    [{ company: '苏州示例工艺品有限公司' }, '0512-00000018', '+86 512 0000 0018'],
    [{ company: '예시 주식회사' }, '02-000-0000', '+82 2 000 0000'],
    // somebody in Japan, with a site abroad
    [{ company: '株式会社みほん', mail: 'mori@example.fr' }, '03-0000-0000', '+81 3-0000-0000'],
  ])('%o %s', (person, typed, back) => {
    const { tel } = understand({ name: '森', tel: typed, ...person });
    expect([tel!.back, tel!.ask]).toEqual([back, undefined]);
  });

  test('a number that is one in Japan and one in Germany is a question', () => {
    const { tel } = understand({ ...FIRM, tel: '03-0000-0000', mail: 'hans@example.de' });
    expect([tel!.ask, tel!.choices]).toEqual(['country', ['DE', 'JP']]);
  });
  test('有限公司 is a firm in China, in Taiwan and in Hong Kong', () => {
    const { tel } = understand({ company: '示例有限公司', name: '林', tel: '0512-00000018' });
    expect(tel!.ask).toBe('country');
  });
});

/** The library's own example of a mobile number, for every country and in every way to write it. */
test('phone numbers of every country: understood as they are meant, or a question', () => {
  const asked: string[] = [];
  for (const country of getCountries()) {
    const number = getExampleNumber(country as CountryCode, examples)!;
    const international = number.formatInternational();
    const code = getCountryCallingCode(country);
    const rest = international.slice(code.length + 2);
    const ways = [
      ...[international, number.number, number.format('RFC3966')],
      ...[international.replace(/ /g, '.'), international.replace(/ /g, '-')],
      ...[`+${code} (0)${rest}`, `(+${code}) ${rest}`, `${code}-(0)${rest}`],
      ...[`00${code} ${rest}`, `010-${code}-${rest.replace(/ /g, '-')}`],
      ...[`${international} (Direct)`, `${international} ext. 12`],
      ...(country === 'JP' ? [number.formatNational()] : []),
    ];
    for (const typed of ways) {
      const { tel } = understand({ tel: typed });
      if (tel!.ask) {
        asked.push(typed);
        expect(tel!.back).toBe(tel!.front);
        continue;
      }
      expect(tel!.numbers.map((n) => n.dial)).toEqual([number.number]);
      const digits = tel!.back!.replace(/ (?:ext\. 12|\(Direct\))$/, '').replace(/\D/g, '');
      expect(`+${digits}`).toBe(number.number);
    }
  }
  // 0066 is Thailand from Europe and a free number in Japan; 010 with eight digits is in Korea
  expect(asked.every((typed) => /^0(?:0(?:37|66|77|78|88)|10)/.test(typed))).toBe(true);
  expect(asked.length).toBeLessThan(20);
});

describe.each(Object.entries(written.MAILS))('mail: %s', (_, rows) => {
  test.each(rows)('%s', async (...[typed, both, code, mark]) => {
    const text = plain(both, typed);
    const { mail: line } = understand({ mail: typed });
    expect(line).toMatchObject({ front: text, back: text });
    expect(line!.ask).toBe(mark);
    if (text.length > 60) return; // too long for any card
    const said = { front: text, back: text, marks: mark ? [mark] : [] };
    await expectLine('mail', { name: '森', mail: typed }, said);
    const card = await cardOf({ name: '森', mail: typed }, 'front');
    const mail = plain(code, typed).replace(/[\\;:]/g, '\\$&');
    expect(codeOf(card)).toBe(code ? `MECARD:N:森;EMAIL:${mail};;` : undefined);
  });
});

describe.each(Object.entries(written.LINKS))('web: %s', (_, rows) => {
  test.each(rows)('%s', async (...[typed, both, code, mark]) => {
    const text = plain(both, typed);
    const said = { front: text, back: text, marks: mark ? [mark] : [] };
    await expectLine('url', { name: '森', url: typed }, said);
    const card = await cardOf({ name: '森', url: typed }, 'front');
    expect(codeOf(card)).toBe(code ? plain(code, typed) : undefined);
  });
});

describe.each(Object.entries(written.ADDRESSES))('addresses: %s', (_, rows) => {
  test.each(rows)('%s %s', async (...[code, address, front, back, mark]) => {
    const digits = /〒? ?(\d{3})-?\d{4}/.exec(`${code || address}`.normalize('NFKC'))?.[1];
    const said = {
      front: plain(front, address).replace(/\u3000/g, ' '),
      back: plain(back, plain(front, address)),
      marks: mark === 'both' ? (['guess', 'postcodes'] as Mark[]) : mark ? [mark] : [],
    };
    const person = { name: '森', ...(code && { zip: code }), ...(address && { addr: address }) };
    await expectLine('addr', person, said, { postal: digits ? around(digits) : null });
  });
});

describe.each(Object.entries(written.NAMES))('names: %s', (_, rows) => {
  test.each(rows)('%s %o', async (...[name, given, back, seal, mark]) => {
    const said = { front: name, back: plain(back, name), marks: mark ? [mark] : [] };
    // a seal is what the question about the family name is for
    const options = { qr: false, ...(mark === 'family' && { style: 'in' as const }) };
    await expectLine('name', { name, ...given }, said, options);
    expect(understand({ name, ...given }).seal!.front).toBe(seal);
  });
});

test.each(written.HANDLES)('account %s', async (typed, front, back) => {
  const said = { front: plain(front, typed), back: plain(back, typed), marks: [] };
  await expectLine('sns', { name: '森', sns: typed }, said, { qr: false });
});

test.each(written.WORDS)('%s %s', async (...[field, typed, back, mark]) => {
  const front = typed.replace(/ﬃ/g, 'ffi').replace(/[０-９]/g, (c) => c.normalize('NFKC'));
  const line = understand({ [field]: typed })[field]!;
  const said = { front: line.front, back: plain(back, typed), marks: mark ? [mark] : [] };
  expect(line.front.normalize('NFKC')).toBe(front.normalize('NFKC'));
  await expectLine(field, { name: '森', [field]: typed }, said, { qr: false });
});

test.each(written.LETTERS)('%s %s is drawn %s', async (field, typed, drawn) => {
  const card = await cardOf({ name: '森', [field]: typed }, 'front', { qr: false });
  expect(card.problems).toEqual([]);
  expect(lettersOf(card, field)).toBe(drawn.replace(/ /g, ''));
});

test.each(written.UNPRINTABLE)('no typeface for %o', async (person, field, chars) => {
  for (const style of stylesFor(person)) {
    const card = await cardOf(person, 'front', { style, qr: false });
    expect(card.problems).toEqual([{ kind: 'missing', field, chars: expect.any(Array) }]);
    const [problem] = card.problems;
    expect(problem.kind === 'missing' && [...problem.chars].sort()).toEqual([...chars].sort());
  }
});
