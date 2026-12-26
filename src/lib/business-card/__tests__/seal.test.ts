/** 印: what the seal shows by itself, and what somebody writes on it. */
import { EMPTY, change, inputsOf, resolve, retype, type Draft } from '../draft';
import { understand } from '../lines';
import { differences } from '../proof';
import type { Person, Shape, Side } from '../types';
import { make } from './print/cards';

const pasted = (text: string): Draft => retype(EMPTY, text);
const sealOf = (draft: Draft): string | undefined => understand(resolve(draft).person).seal?.front;
const drawn = (shapes: readonly Shape[]) =>
  shapes.flatMap(({ kind, letters = [] }) => (kind === 'seal' ? letters : [])).join('');

// ---- the name by itself

const FAMILIES = [
  ...[
    '佐藤',
    '鈴木',
    '高橋',
    '田中',
    '伊藤',
    '渡辺',
    '山本',
    '中村',
    '小林',
    '加藤',
    '吉田',
    '山田',
  ],
  ...['佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水', '山崎', '森', '池田', '橋本'],
  ...[
    '阿部',
    '石川',
    '前田',
    '藤田',
    '小川',
    '岡田',
    '後藤',
    '長谷川',
    '村上',
    '近藤',
    '石井',
    '坂本',
  ],
  ...[
    '遠藤',
    '青木',
    '藤井',
    '西村',
    '福田',
    '太田',
    '三浦',
    '岡本',
    '松田',
    '中島',
    '小野',
    '原田',
  ],
  ...[
    '久保田',
    '小野寺',
    '五十嵐',
    '大久保',
    '佐久間',
    '髙橋',
    '渡邊',
    '𠮷田',
    '浅見',
    '神谷',
    '桐谷',
  ],
];
test.each(FAMILIES)('%s, signed with the family name alone', (family) => {
  const draft = pasted(`株式会社みほん 営業部\n${family}\nmail@example.jp`);
  const { person } = resolve(draft);
  expect(person.name).toBe(family);
  expect(sealOf(draft)).toBe(family);
  expect(understand(person).name!.ask).toBeUndefined();
});

test.each([
  // the family name ends where a list says so
  ['桐谷直樹', '桐谷'],
  ['林美咲', '林'],
  ['長谷川太一', '長谷川'],
  ['平原かおる', '平原'],
  ['大和田伸也', '大和田'],
  // and here it may be the other one, too
  ['林田恵', '林田恵'],
  ['北原白秋', '北原白秋'],
  // on no list: all of a name is no mistake, and half of one would be
  ['雨夜', '雨夜'],
  ['あさみ', 'あさみ'],
  ['アオイ', 'アオイ'],
  ['김민준', '김'],
])('%s without a space', (name, seal) => {
  expect(sealOf(pasted(`株式会社みほん\n${name}\nmail@example.jp`))).toBe(seal);
});
test('it can end in two places, or nobody knows: all of the name, and a question', () => {
  const { seal, name } = understand({ name: '雨夜直樹' });
  expect([seal!.front, name!.ask]).toEqual(['雨夜直樹', 'family']);
});
test('a Chinese name in a Chinese text', () => {
  const text = '陈思远\n市场部经理\n示范科技有限公司\nchen@example.com';
  expect(sealOf(pasted(text))).toBe('陈');
});

test.each([
  ['Dr. Nora Lindqvist', 'NL'],
  ['Dr Fiona Reid FRCS', 'FR'],
  ['Nora Lindqvist, PhD', 'NL'],
  ['Prof. Irene Holt, Ph.D., MBA', 'IH'],
  ['Dr.-Ing. Matthias Vogel', 'MV'],
  ['Univ.-Prof. Dr. med. Eva Lang', 'EL'],
  ['Dipl.-Ing. Jonas Reuter', 'JR'],
  ['Mag. Theresa Lindner', 'TL'],
  ['Arch. Chiara Fontana', 'CF'],
  ['Ing. Tomáš Dvořák', 'TD'],
  ['Ing. Andrés Robles Pardo', 'AP'],
  ['Atty. Ramon B. Santos III', 'RS'],
  ['Wesley Moore, P.Eng.', 'WM'],
  ['John Miller Jr.', 'JM'],
  ['Emi Tanaka (she/her)', 'ET'],
  // and these are names
  ['Lily Ma', 'LM'],
  ['WEI JIE MA', 'WM'],
  ['Ed Harper', 'EH'],
  ['Mag Dillon', 'MD'],
  ['Phil Harper', 'PH'],
  ['Dr. Weber', 'W'],
  ['Yuna', 'Y'],
])('the initials of %s', (name, seal) => {
  expect(understand({ name }).seal!.front).toBe(seal);
});
test('a title in front of a Japanese name', () => {
  expect(understand({ name: 'Dr. 佐藤 健一' }).seal!.front).toBe('佐藤');
});

// ---- what somebody writes on it

const SATO = pasted('株式会社みほん\n佐藤 健一 (Kenichi Sato)\nmail@example.jp');

describe('the seal is a line like the others', () => {
  test.each(['front', 'back'] as Side[])('written on the %s, it changes on both sides', (side) => {
    const draft = change(SATO, side, 'seal', '健');
    for (const one of ['front', 'back'] as Side[])
      expect(inputsOf(draft, one, 'seal')).toEqual([{ part: 'seal', text: '健' }]);
    expect(resolve(draft).person).toEqual({ ...resolve(SATO).person, seal: '健' });
  });
  test('its field says what it shows, and nothing in it means the name again', () => {
    expect(inputsOf(SATO, 'front', 'seal')).toEqual([{ part: 'seal', text: '佐藤' }]);
    const empty = change(change(SATO, 'front', 'seal', 'みほん'), 'front', 'seal', ' ');
    expect(resolve(empty).person).toEqual(resolve(SATO).person);
    expect(empty.hidden).toEqual(SATO.hidden);
  });
  test('it stays with the same family name, and gives way to another one', () => {
    const draft = change(SATO, 'front', 'seal', 'KS');
    expect(sealOf(change(draft, 'front', 'name', '佐藤 謙一'))).toBe('KS');
    expect(sealOf(change(draft, 'front', 'name', '加藤 健一'))).toBe('加藤');
    expect(sealOf(retype(draft, SATO.text.replace('営業部', '')))).toBe('KS');
    expect(sealOf(retype(draft, SATO.text.replace('佐藤', '加藤')))).toBe('加藤');
  });
  test('what it shows by itself is no correction', () => {
    expect(change(SATO, 'front', 'seal', '佐藤').fixes).toEqual({});
  });
});

describe('on the card', () => {
  const person: Person = { name: '佐藤 健一', roma: 'Kenichi Sato', company: '株式会社みほん' };
  const cardOf = (seal: string, side: Side = 'front') =>
    make({ ...person, seal }, { style: 'in', side });

  test.each(['健', 'みほん', '佐藤健一', 'KS', 'Sato', 'ＫＳ', '佐 藤', 'A&B', '印'])(
    '%s, on both sides, and the proof agrees',
    async (seal) => {
      for (const side of ['front', 'back'] as Side[]) {
        const card = await cardOf(seal, side);
        const letters = seal.normalize('NFKC').replace(/ /g, '');
        expect([card.problems, drawn(card.shapes)]).toEqual([[], letters]);
      }
    }
  );
  test('the others have none, whatever was written on it', async () => {
    const card = await make({ ...person, seal: '健' }, { style: 'yohaku', side: 'front' });
    expect(card.shapes.some(({ kind, field }) => kind === 'seal' || field === 'seal')).toBe(false);
  });
  test.each(['小鳥遊', '横須賀', '与謝野', '渡邉濵', '勅使河原', '小鳥遊横須賀'])(
    'the letters of %s nearly touch neither each other nor the edge',
    async (seal) => {
      const { shapes } = await cardOf(seal);
      const boxes = shapes.filter(({ kind }) => kind === 'seal').map(({ box }) => box);
      const [[left, top, right, bottom], ...letters] = boxes;
      for (const [i, [l, t, r, b]] of letters.entries()) {
        expect(Math.min(l - left, t - top, right - r, bottom - b)).toBeGreaterThan(0.5);
        for (const [l2, t2, r2, b2] of letters.slice(i + 1))
          expect(Math.max(l2 - r, l - r2, t2 - b, t - b2)).toBeGreaterThan(0.399);
      }
    }
  );
  test.each(['みほんデザイン', 'MIHON DESIGN', 'WWWWWW'])('%s is too much for it', async (seal) => {
    expect((await cardOf(seal)).problems).toEqual([
      { kind: 'overflow', fields: ['seal'], drop: [] },
    ]);
  });
  test('a letter without a typeface is said once, where it can be changed', async () => {
    expect((await cardOf('佐ⲁ')).problems).toEqual([
      { kind: 'missing', field: 'seal', chars: ['ⲁ'] },
    ]);
    const both = await make({ name: 'ⲁⲛ 花子' }, { style: 'in', side: 'front' });
    expect(both.problems).toMatchObject([{ kind: 'missing', field: 'name' }]);
  });
  test('where the family name ends is no question once somebody wrote the seal', async () => {
    const asks = async (more: Person) =>
      (await make({ name: '雨夜直樹', ...more }, { style: 'in', side: 'front' })).unclear;
    expect(await asks({})).toEqual([{ field: 'name', ask: 'family' }]);
    expect(await asks({ seal: '雨夜' })).toEqual([]);
  });
  test('a seal that says something else is no card', async () => {
    const card = await cardOf('健');
    expect(differences({ ...person, seal: '健' }, card)).toEqual([]);
    expect(differences({ ...person, seal: '建' }, card)).toEqual(['seal']);
    expect(differences(person, card)).toEqual(['seal']);
  });
});
