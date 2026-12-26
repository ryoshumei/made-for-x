/**
 * What was understood, against the pasted text itself: every piece of it is on
 * the card whole, or it is a label, or it stands in the list of what is on no
 * line. Right readings pass, and a reading with one fault in it never does.
 */
import { compare, onlyWhole } from '../proofs/pasted';
import { readSignature, type Reading } from '../signature';
import type { Part } from '../types';
import { SIGNATURES } from './signatures';

const FINE = { wrong: [], more: [] };

test.each(SIGNATURES)('nothing to say about $kind', ({ text }) => {
  const reading = readSignature(text);
  expect(compare(text, reading)).toEqual(FINE);
  expect(onlyWhole(text, reading)).toEqual(reading);
});

// ---- a reading with one fault in it

type Fault = (reading: Reading, part: Part) => void;
/** The value without some letters, and maybe also the place where it is said to stand. */
const cut =
  (first: number, last: number, isPlaceToo: boolean): Fault =>
  ({ person, at }, part) => {
    const letters = [...person[part]!];
    person[part] = letters.slice(first, letters.length - last).join('');
    const spans = at[part]!;
    if (!isPlaceToo) return;
    const [start, end] = [spans[0], spans[spans.length - 1]];
    spans[0] = [start[0] + first, start[1]];
    spans[spans.length - 1] = [spans[spans.length - 1][0], end[1] - last];
  };
const FAULTS: [name: string, fault: Fault][] = [
  ['loses its first letter', cut(1, 0, false)],
  ['loses its last letter', cut(0, 1, false)],
  ['is read from its second letter', cut(1, 0, true)],
  ['is read up to its last letter but one', cut(0, 1, true)],
  ['has two letters exchanged', (r, part) => swap(r, part)],
  ['is forgotten', forget],
];
function swap({ person }: Reading, part: Part) {
  const letters = [...person[part]!];
  const isSame = (n: number) =>
    letters[n - 1] === letters[n] || /\s/.test(letters[n - 1] + letters[n]);
  const i = letters.findIndex((_, n) => n > 0 && !isSame(n));
  if (i > 0) [letters[i - 1], letters[i]] = [letters[i], letters[i - 1]];
  person[part] = letters.join('');
}
/** Taro Yamada is the name on both sides, and stands in the text once. */
function forget({ person, at }: Reading, part: Part) {
  const place = String(at[part]);
  for (const key of Object.keys(at) as Part[]) {
    if (String(at[key]) !== place) continue;
    delete person[key];
    delete at[key];
  }
}

describe.each(FAULTS)('a part that %s', (_, fault) => {
  test.each(SIGNATURES)('$kind', ({ text }) => {
    const missed = Object.keys(readSignature(text).person).filter((key) => {
      const reading = structuredClone(readSignature(text));
      const before = JSON.stringify(reading);
      fault(reading, key as Part);
      const { wrong, more } = compare(text, reading);
      return JSON.stringify(reading) !== before && !wrong.length && !more.length;
    });
    expect(missed).toEqual([]);
  });
});

test('a fax and a phone that changed places are noticed in every signature', () => {
  const texts = [
    ...SIGNATURES.map(({ text }) => text),
    ...[
      'TEL A（代表） FAX B',
      'TEL A 直通 / FAX B',
      '(TEL) A (FAX) B',
      'A (tel) B (fax)',
      'A / FAX B',
    ],
  ].map((text) => text.replace(/\bA\b/, '03-0000-0001').replace(/\bB\b/, '03-0000-0002'));
  const missed = texts.filter((text) => {
    const { person, at, ...others } = readSignature(text);
    if (!person.fax || !person.tel || person.fax === person.tel) return false;
    const swapped: Reading = {
      ...others,
      person: { ...person, tel: person.fax, fax: person.tel },
      at: { ...at, tel: at.fax, fax: at.tel },
    };
    return !compare(text, swapped).wrong.length;
  });
  expect(missed).toEqual([]);
});

test.each(SIGNATURES)('a piece of the list that got lost: $kind', ({ text }) => {
  const reading = readSignature(text);
  const missed = reading.rest.filter((lost) => {
    const rest = reading.rest.filter((piece) => piece !== lost);
    return !compare(text, { ...reading, rest }).more.length;
  });
  expect(missed.map((piece) => piece.text)).toEqual([]);
});

// ---- readings as a reader with a fault gives them

type Line = string | [value: string, piece: string];
/** What stands on which line, and the piece of the text it was taken from. */
function read(text: string, lines: Partial<Record<Part, Line>>, listed: string[] = []): Reading {
  const spanOf = (piece: string): [number, number] => {
    const from = text.indexOf(piece);
    return [from, from + piece.length];
  };
  const parts = Object.entries(lines).map(([part, line]) => [part, [line, line].flat()] as const);
  return {
    person: Object.fromEntries(parts.map(([part, [value]]) => [part, value])),
    at: Object.fromEntries(parts.map(([part, said]) => [part, [spanOf(said[1])]])),
    rest: listed.map((piece) => ({ text: piece, at: spanOf(piece) })),
    asks: [],
  };
}

describe('only what is whole stays on the card, and the rest is listed', () => {
  type Lines = Parameters<typeof read>[1];
  test.each<[what: string, text: string, made: Lines, stays: string[], listed: string[]]>([
    [
      'the end of a mail address',
      "Orla O'Hara\norla.o'hara@example.ie",
      { name: "Orla O'Hara", mail: 'hara@example.ie' },
      ['name'],
      ["orla.o'hara@example.ie"],
    ],
    [
      'an address without its building',
      '〒100-0001 東京都千代田区千代田0-0-0 みほんビル5F',
      { zip: '100-0001', addr: '東京都千代田区千代田0-0-0' },
      ['zip', 'addr'],
      ['みほんビル5F'],
    ],
    [
      'an address up to the middle of its number',
      '千代田区千代田10-20-30',
      { addr: '千代田区千代田10-2' },
      [],
      ['千代田区千代田10-20-30'],
    ],
    [
      'a number without its country',
      'T +44 20 0000 0000',
      { tel: '44 20 0000 0000' },
      [],
      ['T +44 20 0000 0000'],
    ],
    [
      'a number without what stands behind it',
      'TEL 03-0000-0000（代表）',
      { tel: '03-0000-0000' },
      ['tel'],
      ['代表'],
    ],
    [
      'a fax number on the telephone’s line',
      'TEL 03-0000-0000 / FAX 03-0000-0001',
      { tel: ['03-0000-0001', '03-0000-0001'], fax: ['03-0000-0000', '03-0000-0000'] },
      [],
      ['TEL 03-0000-0000', 'FAX 03-0000-0001'],
    ],
    [
      'one number for two lines, on one of them',
      'TEL/FAX 03-0000-0000',
      { tel: '03-0000-0000' },
      ['tel'],
      ['03-0000-0000'],
    ],
    [
      'an account without its service',
      'Instagram @mihon.shop',
      { sns: '@mihon.shop' },
      [],
      ['Instagram @mihon.shop'],
    ],
    [
      'a company without its first words',
      '有限会社みほん堂',
      { company: 'みほん堂' },
      [],
      ['有限会社みほん堂'],
    ],
    ['a company without its dot', 'Mihon Ltd.', { company: 'Mihon Ltd' }, [], ['Mihon Ltd.']],
    [
      'a bracket that was opened and not closed',
      '橋本 健（はしもと けん）',
      { name: '橋本 健', yomi: ['はしもと けん', '（はしもと けん'] },
      ['name'],
      ['はしもと けん'],
    ],
    [
      'a word that is no label in front of a name',
      'Atelier Rosa Lind',
      { name: 'Rosa Lind' },
      ['name'],
      ['Atelier'],
    ],
    [
      'a line with something that isn’t in the text',
      '日陽商会\n営業部',
      { company: '日陽商会', dept: ['営業部 二課', '営業部'] },
      ['company'],
      ['営業部'],
    ],
  ])('%s', (_, text, made, stays, listed) => {
    const { person, rest } = onlyWhole(text, read(text, made));
    expect(Object.keys(person)).toEqual(stays);
    expect(rest.map((piece) => piece.text)).toEqual(listed);
  });

  test.each<[line: string, listed: string[]]>([
    // the card says TEL for 電話, and Instagram for インスタ
    ['電話 03-0000-0000', []],
    ['Tel (office): +44 20 7946 0000', []],
    ['+44 20 7946 0000 (work), +44 7700 900000 (mobile)', []],
    ['公式インスタ：@asami_ex', []],
    ['X（旧Twitter）@asami_ex', []],
    ['GitHub: github.com/asami-ex', []],
    ['Direct line: +44 20 7946 0000', []],
    // the narrow kana of old computers
    ['電話 03-0000-0000　ﾌｧｯｸｽ 03-0000-0001', []],
    ['電話 03-0000-0000　ﾀﾞｲﾔﾙｲﾝ 03-0000-0001', []],
    ['電話/ﾌｧｯｸｽ：03-0000-0000 / 03-0000-0001', []],
    ['ﾌｧｯｸｽ03-0000-0000', []],
    ['ﾎｰﾑﾍﾟｰｼﾞ:www.example.jp', []],
    ['オンラインショップ：https://www.example.com/mihon', []],
    ['本社　〒150-0041 東京都渋谷区神南0-0-0', []],
    // a service that no line of the card names
    ['Instagram / Threads @asami.ex', ['Threads']],
    ['@asami.ex（X / Instagram）', ['X / Instagram']],
    ['WhatsApp / WeChat: +86 139 0000 0000', ['WhatsApp / WeChat']],
    ['Mobile / WhatsApp: +44 7700 900000', ['WhatsApp']],
    ['LINE / 電話：090-0000-0000', ['LINE']],
    ['LinkedIn | Instagram | X', ['LinkedIn | Instagram | X']],
    ['Facebook→「みほん工房の日々」', ['Facebook→「みほん工房の日々」']],
    // a remark behind a fact
    ['TEL：03-0000-0000（ダイヤルイン）', ['ダイヤルイン']],
    ['03-0000-0000（予約専用）', ['予約専用']],
    ['+44 20 7946 0000 (home)', ['home']],
    ['E-mail: asami@example.jp（代表）', ['（代表）']],
    // ornaments say nothing
    ['ﾟ･*:.｡..｡.:*･ﾟ･*:.｡. .｡.:*･ﾟ', []],
  ])('a label has to be on the card as well: %s', (line, listed) => {
    const text = `株式会社みほん\n浅見 遥\n${line}`;
    const { person, rest } = onlyWhole(text, readSignature(text));
    expect(person).toMatchObject({ company: '株式会社みほん', name: '浅見 遥' });
    expect(person.title).toBeUndefined();
    expect(rest.map((piece) => piece.text)).toEqual(listed);
  });

  test.each<[what: string, text: string, made: Lines]>([
    ['labels in brackets and in letters set apart', '氏　名：桐谷 直', { name: '桐谷 直' }],
    ['a label right in front', 'TEL03-0000-0000', { tel: '03-0000-0000' }],
    [
      'wide letters',
      'ｎａｏ＠ｅｘａｍｐｌｅ．ｊｐ',
      { mail: ['nao@example.jp', 'ｎａｏ＠ｅｘａｍｐｌｅ．ｊｐ'] },
    ],
    ['the family name first', 'Lind, Rosa', { roma: ['Rosa Lind', 'Lind, Rosa'] }],
    [
      'a remark in front of its number',
      '（代表）03-0000-0000',
      { tel: ['03-0000-0000（代表）', '（代表）03-0000-0000'] },
    ],
    ['a frame', '┃ 桐谷 直 ┃', { name: '桐谷 直' }],
  ])('nothing to say about %s', (_, text, made) => {
    expect(compare(text, read(text, made))).toEqual(FINE);
  });
});
