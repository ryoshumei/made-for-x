/**
 * The last comparison before a card counts as ready. Three things are shown
 * here: a card that says anything else than what was typed is named, line by
 * line; so is one that nobody could read as it is meant; and a right card is
 * never refused, however its numbers and addresses are written.
 */
import { cardPdf } from '..';
import { postalSlices } from '../postal/slices';
import { differences, type Against } from '../proof';
import { isFirstNumber, isSameNumbers } from '../proofs/numbers';
import { makeQr } from '../qr';
import { fold } from '../text';
import type { Box, Card, Cmd, Field, Person, Shape, Side, StyleId } from '../types';
import { PEOPLE } from './people';
import { ROWS } from './postal';
import { make } from './print/cards';

const { sato, chen, yamada, dubois, mori } = PEOPLE;
const STYLES: StyleId[] = ['yohaku', 'tate', 'dai', 'men', 'in', 'kado'];
type Named = (Field | 'qr')[];
const postal = postalSlices(ROWS).get('150');

/** What is named when somebody typed this, and the card was made from something else. */
async function seen(
  typed: Person,
  made: Partial<Person>,
  against: Against = {},
  side: Side = 'front'
) {
  const options = { style: 'in' as const, side, qr: true, postal };
  const card = await make({ ...typed, ...made }, options);
  return differences(typed, card, { ...options, ...against });
}

describe('a card made from something else', () => {
  const long = { ...sato, mail: 'hana.ishida+shop@example.co.jp', tel: '03-0000-0000（代表）' };
  test.each<[string, Person, Partial<Person>, Named]>([
    ['one digit is another', sato, { tel: '03-0000-0001' }, ['tel']],
    ['one digit is missing', sato, { mobile: '090-0000-000' }, ['mobile']],
    ['two digits are exchanged', sato, { addr: '東京都渋谷区神南0-0-0 F3' }, ['addr']],
    ['a line is missing', sato, { fax: undefined, tel: undefined }, ['tel']],
    ['a line nobody typed', sato, { fax: '03-0000-0001' }, ['fax']],
    ['two lines are exchanged', yamada, { tel: yamada.fax, fax: yamada.tel }, ['tel', 'fax']],
    ['a kanji that looks alike', sato, { name: '佐籐 健一' }, ['name', 'seal']],
    ['a kanji more', sato, { company: '株式会社みほん堂' }, ['company']],
    ['the space in the name is lost', sato, { name: '佐藤健一' }, ['name', 'seal']],
    ['the space between two words is lost', sato, { dept: '営業部 二課' }, ['dept']],
    ['capitals became small ones', dubois, { title: 'photographer' }, ['title']],
    ['an accent is lost', { ...dubois, name: 'Zoë Noël' }, { name: 'Zoë Noel' }, ['name']],
    ['another postcode', sato, { zip: '150-0042' }, ['addr']],
    ['no postcode', sato, { zip: undefined }, ['addr']],
    ['the beginning of a mail address is lost', long, { mail: 'shop@example.co.jp' }, ['mail']],
    ['a dot in it is lost', sato, { mail: 'ksato@example.co.jp' }, ['mail']],
    ['its last letter is lost', sato, { mail: 'k.sato@example.co.j' }, ['mail']],
    ['another website', sato, { url: 'example.com' }, ['url', 'qr']],
    ['another page of it', sato, { url: 'example.co.jp/x' }, ['url', 'qr']],
    ['a remark is lost', long, { tel: '03-0000-0000' }, ['tel']],
  ])('%s', async (_, typed, made, named) => expect(await seen(typed, made)).toEqual(named));

  test.each<[string, Person, Partial<Person>, Named]>([
    ['one digit is another', sato, { tel: '03-0000-0001' }, ['tel']],
    ['another country', dubois, { mobile: '+82 80-0000-0000' }, ['mobile']],
    ['a remark is lost', long, { tel: '03-0000-0000' }, ['tel']],
    [
      'an extension is lost',
      { ...chen, tel: '03-0000-0000 内線12' },
      { tel: '03-0000-0000' },
      ['tel'],
    ],
    ['another title in the list', sato, { title: '部長' }, ['title']],
    ['English of their own is not used', sato, { companyEn: 'Mihon Ltd.' }, ['company']],
    [
      'a number of the address',
      { ...sato, addrEn: undefined },
      { addr: '東京都渋谷区神南0-1-0 3F' },
      ['addr'],
    ],
    ['somebody else', sato, { roma: 'Jun Kanda' }, ['name']],
  ])('on the English side: %s', async (_, typed, made, named) =>
    expect(await seen(typed, made, {}, 'back')).toEqual(named)
  );

  test('a line that was left out, and one with words of its own', async () => {
    expect(await seen(sato, {}, { hide: ['mobile'] })).toEqual(['mobile']);
    expect(await seen(sato, {}, { edits: { dept: '営業二部' } })).toEqual(['dept']);
    expect(await seen(sato, {}, { edits: { tel: '' } })).toEqual(['tel']);
  });
});

describe('what the English side was made of', () => {
  const back = { style: 'yohaku', side: 'back' } as const;

  test('a guess that nobody is asked about', async () => {
    const card = await make(sato, back);
    expect(card.guessed).toEqual(['dept', 'title']);
    expect(differences(sato, { ...card, guessed: ['title'] })).toEqual(['dept']);
  });

  test('a line without English that isn’t named', async () => {
    const person = { ...sato, title: '未来係' };
    const card = await make(person, back);
    expect(card.untranslated).toEqual(['title']);
    expect(differences(person, card)).toEqual([]);
    expect(differences(person, { ...card, untranslated: [] })).toEqual(['title']);
  });

  test('an address is compared as a whole, or by its numbers when the list is not there', async () => {
    const person = { ...sato, addrEn: undefined, addr: '東京都渋谷区神南1-2-3 4F' };
    const card = await make(person, { ...back, postal });
    expect(card.problems).toEqual([]);
    expect(differences(person, card, { postal })).toEqual([]);
    expect(differences(person, card)).toEqual([]);
    const other = await make({ ...person, addr: '東京都渋谷区神南1-2-3' }, { ...back, postal });
    expect(differences(person, other, { postal })).toEqual(['addr']);
    expect(differences(person, other)).toEqual(['addr']);
  });

  test('English of the old place gives way to the new one', async () => {
    const person: Person = { ...sato, title: '部長', titleEn: 'Manager', old: ['titleEn'] };
    const card = await make(person, back);
    expect(card.guessed).toContain('title');
    expect(differences(person, card)).toEqual([]);
  });
});

// ---- the drawing

/** The same outlines somewhere else, or larger. */
const moved = (outline: readonly Cmd[], dx: number, dy: number, scale = 1): Cmd[] =>
  outline.map(
    (step) =>
      step.map((v, i) =>
        i === 0 ? v : (v as number) * scale + (i % 2 ? dx : dy)
      ) as unknown as Cmd
  );
type Change = (shapes: Shape[]) => Shape[];
const isLine = (field: Field) => (s: Shape) => s.kind === 'text' && s.field === field && !s.isLabel;
const isLabel = (field: Field) => (s: Shape) => s.field === field && !!s.isLabel;
const isSeal = (s: Shape) => s.kind === 'seal' && !!s.letters;
const isCode = (s: Shape) => s.kind === 'qr';
/** Do this to the shapes it is about. */
const to =
  (which: (s: Shape) => boolean, change: (s: Shape) => Partial<Shape>): Change =>
  (all) =>
    all.map((s) => (which(s) ? { ...s, ...change(s) } : s));
const move = (dx: number, dy: number) => (s: Shape) => ({
  outlines: s.outlines.map((outline) => moved(outline, dx, dy)),
});
/** Two of the shapes stand where the other one was. */
const swap =
  (a: (s: Shape) => boolean, b: (s: Shape) => boolean): Change =>
  (all) => {
    const [one, other] = [all.find(a)!, all.find(b)!];
    const [dx, dy] = [other.box[0] - one.box[0], other.box[3] - one.box[3]];
    return to((s) => s === one, move(dx, dy))(to((s) => s === other, move(-dx, -dy))(all));
  };
const square = ([l, t, r, b]: Box): Cmd[] => [
  ['M', l, t],
  ['L', r, t],
  ['L', r, b],
  ['L', l, b],
  ['Z'],
];
const WHITE = { cmyk: [0, 0, 0, 0], rgb: '#ffffff' } as const;
/** The squares of a code that says this, where the right one stands. */
const codeOf = (text: string) => (s: Shape) => {
  const { modules, dark } = makeQr(text)!;
  const unit = (s.box[2] - s.box[0]) / modules;
  const squares = Array.from({ length: modules ** 2 }, (_, i) => [
    i % modules,
    Math.floor(i / modules),
  ])
    .filter(([x, y]) => dark(x, y))
    .map(([x, y]) => [s.box[0] + x * unit, s.box[1] + y * unit])
    .map(([l, t]) => square([l, t, l + unit, t + unit]));
  return { outlines: squares };
};
/** Two neighbours in a line, each drawn where the other one was. */
const exchanged =
  (first: number) =>
  ({ outlines }: Shape) => {
    const left = (outline: Cmd[]) =>
      Math.min(...outline.flatMap((c) => (c[0] === 'Z' ? [] : [c[1]])));
    const [a, b] = [outlines[first], outlines[first + 1]];
    const by = left(b) - left(a);
    return { outlines: outlines.with(first, moved(b, -by, 0)).with(first + 1, moved(a, by, 0)) };
  };

describe('a drawing that can’t be read as it is meant', () => {
  test.each<[string, Person, Change, Named]>([
    [
      'a letter is empty',
      sato,
      to(isLine('name'), (s) => ({ outlines: s.outlines.with(1, []) })),
      ['name'],
    ],
    [
      'a letter is drawn as another',
      sato,
      to(isLine('mail'), (s) => ({ outlines: s.outlines.with(0, s.outlines[2]) })),
      ['mail'],
    ],
    [
      'two letters stand in each other’s place',
      sato,
      to(isLine('mail'), (s) => ({
        outlines: s.outlines.with(0, s.outlines[2]).with(2, s.outlines[0]),
      })),
      ['mail'],
    ],
    ['two digits are drawn as each other', yamada, to(isLine('fax'), exchanged(10)), []],
    ['the label is missing', yamada, (all) => all.filter((s) => !isLabel('fax')(s)), ['fax']],
    ['two labels are exchanged', yamada, swap(isLabel('tel'), isLabel('fax')), ['tel', 'fax']],
    ['two numbers are exchanged', yamada, swap(isLine('tel'), isLine('fax')), ['tel', 'fax']],
    [
      'two rows are exchanged',
      { ...sato, addr: `${sato.addr} サンプルビルディング南館` },
      (all) => {
        const [first, second] = all.filter(isLine('addr'));
        return swap(
          (s) => s === first,
          (s) => s === second
        )(all);
      },
      ['addr'],
    ],
    ['one line lies on another', sato, to(isLine('mail'), (s) => move(0, -4)(s)), ['mail']],
    ['white on white', sato, to(isLine('mail'), () => ({ ink: WHITE })), ['mail']],
    [
      'a patch covers the name',
      sato,
      (all) => [
        ...all,
        {
          kind: 'solid',
          ink: WHITE,
          box: all.find(isLine('name'))!.box,
          outlines: [square(all.find(isLine('name'))!.box)],
        },
      ],
      ['name'],
    ],
    [
      'too close to the cut',
      sato,
      to(isLine('mail'), (s) => move(2.6 - s.box[0] - 0.3, 0)(s)),
      ['mail'],
    ],
    ['the seal is empty', sato, to(isSeal, () => ({ outlines: [[]] })), ['seal']],
    ['the seal has no letters', sato, (all) => all.filter((s) => !isSeal(s)), ['seal']],
    [
      'the seal shows somebody else',
      sato,
      to(isSeal, () => ({ letters: ['鈴'], text: '鈴' })),
      ['seal'],
    ],
    ['the code is missing', sato, (all) => all.filter((s) => !isCode(s)), ['qr']],
    ['the squares say something else', sato, to(isCode, codeOf('https://example.com')), ['qr']],
    [
      'the code is mirrored',
      sato,
      to(isCode, (s) => ({
        outlines: s.outlines.map((o) =>
          o.map(
            (c) =>
              (c[0] === 'M' || c[0] === 'L' ? [c[0], s.box[0] + s.box[2] - c[1], c[2]] : c) as Cmd
          )
        ),
      })),
      ['qr'],
    ],
  ])('%s', async (_, person, change, named) => {
    const card = await make(person, { style: 'in', side: 'front', qr: true });
    expect(differences(person, card)).toEqual([]);
    const wrong = differences(person, { ...card, shapes: change(card.shapes) });
    if (named.length) expect(wrong).toEqual(expect.arrayContaining(named));
    else expect(wrong).not.toEqual([]);
  });

  test('small type half as large', async () => {
    const card = await make(sato, { style: 'in', side: 'front' });
    const half = to(isLine('mail'), (s) => ({
      size: s.size! / 2,
      outlines: s.outlines.map((o) => moved(o, s.box[0] / 2, s.box[1] / 2, 0.5)),
    }));
    expect(differences(sato, { ...card, shapes: half(card.shapes) })).toEqual(['mail']);
    // and when only its size is said to be right
    const shapes = half(card.shapes).map((s) =>
      isLine('mail')(s) ? { ...s, size: s.size! * 2 } : s
    );
    expect(differences(sato, { ...card, shapes })).toEqual(['mail']);
  });
});

describe('the code', () => {
  const says = (text: string) => to(isCode, (s) => ({ text, ...codeOf(text || ' ')(s) }));
  const whole = 'MECARD:N:陳 美玲;TEL:+818000000000;EMAIL:mei@example.com;;';
  test.each<[string, Person, string]>([
    ['another website', sato, 'https://example.com'],
    ['another page of it', sato, 'https://example.co.jp/x'],
    [
      'a contact although there is a website',
      sato,
      'MECARD:N:佐藤 健一;TEL:+819000000000;EMAIL:k.sato@example.co.jp;;',
    ],
    ['half a number', chen, whole.replace('8000000000', '')],
    ['a digit less', chen, whole.replace('80000', '8000')],
    ['a digit more', chen, whole.replace('80000', '800000')],
    ['an extension', chen, whole.replace('0;EMAIL', '0,12;EMAIL')],
    ['half a mail address', chen, whole.replace('.com', '')],
    ['half a name', chen, whole.replace('美玲', '美')],
    ['a name without its space', chen, whole.replace(' ', '')],
    ['no name', chen, whole.replace('N:陳 美玲;', '')],
    ['no number', chen, whole.replace('TEL:+818000000000;', '')],
    ['no mail address', chen, whole.replace('EMAIL:mei@example.com;', '')],
    ['a name and nothing else', chen, 'MECARD:N:陳 美玲;;'],
    ['one thing more', chen, whole.replace(';;', ';NOTE:x;;')],
    ['nothing', chen, ''],
  ])('says %s', async (_, person, text) => {
    const card = await make(person, { style: 'yohaku', side: 'front', qr: true });
    expect(differences(person, card)).toEqual([]);
    const wrong = { ...card, shapes: says(text)(card.shapes) };
    expect(differences(person, wrong)).toEqual(['qr']);
  });

  test('a code is there exactly when somebody asked for one', async () => {
    const [on, off] = await Promise.all(
      [true, false].map((qr) => make(chen, { style: 'yohaku', side: 'front', qr }))
    );
    expect(differences(chen, on, { qr: true })).toEqual([]);
    expect(differences(chen, off, { qr: false })).toEqual([]);
    expect(differences(chen, off, { qr: true })).toEqual(['qr']);
    expect(differences(chen, on, { qr: false })).toEqual(['qr']);
  });

  test('nothing to put into one is no fault, unless there is something', async () => {
    const person = { name: '森', addr: '東京都渋谷区神南0-0-0' };
    const card = await make(person, { style: 'yohaku', side: 'front', qr: true });
    expect([card.noCode, card.problems]).toEqual([true, []]);
    expect(differences({ ...person, tel: '03-0000-0000' }, card)).toEqual(['tel', 'qr']);
  });
});

// ---- and the other way round

/** Every way to write something that a card has to take, and that needs no question. */
const RIGHT: Person[] = [
  ...[sato, chen, yamada, dubois, mori],
  ...[
    '+33 1 00 00 00 00',
    '+41 44 000 00 10',
    '+47 21 00 10 00',
    '+1 (212) 555-0100 x12',
    '03 0010 0010',
    '03-0000-0000 (ext12)',
    '03-0000-0000 / 03-0000-0001',
    '03(0000)0000（代）',
    '+81 (0)3-0000-0000',
    '0081-3-0000-0000',
    '010-81-3-0000-0000',
    '0300000000',
    '0120-000-000',
    '０３－００００－００００　内線１２',
    '第1営業部直通 03-0000-0000',
    // hours, floors and signs stand as they are, in front, behind or in brackets
    '平日 9:00-17:00 03-0000-0000',
    '03-0000-0000（9:00-17:00）',
    'B1 03-0000-0000',
    '03-0000-0000（※）',
    '03-0000-0000（第1営業部直通）内線12',
    '03-0000-0000 内線12 9:00-17:00',
    '03-0000-0000 内線12、06-0000-0000（代表）',
  ].map((tel) => ({
    name: '三島 遥',
    addr: '東京都渋谷区神南0-0-0',
    tel,
    mail: 'haruka@example.jp',
  })),
  ...[
    { addr: '〒150-0041 東京都渋谷区神南0-0-0' },
    { addr: '150-0041 東京都渋谷区神南0-0-0' },
    { addr: '〒1500041東京都渋谷区神南0-0-0' },
    { zip: '1500041', addr: '東京都渋谷区神南0-0-0' },
    { zip: '〒150-0041' },
    // two postcodes: a question, and no fault
    { zip: '150-0042', addr: '〒150-0041 東京都渋谷区神南0-0-0' },
    {
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0',
      addrEn: '0-0-0 Jinnan, Tokyo 150-0042, Japan',
    },
    {
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0',
      addrEn: '0-0-0 Jinnan, Shibuya-ku, Tokyo, Japan',
    },
    { addr: '〒150-0041 東京都渋谷区神南0-0-0', addrEn: '0-0-0 Jinnan, Shibuya-ku, Tokyo' },
    { addrEn: '0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan' },
    { zip: 'N1 0AA', addr: '0 Mill Lane, London, UK' },
    { zip: '75008', addr: '0 rue des Lilas, Paris, France' },
    { zip: '518000', addr: '深圳市南山区科技园0栋' },
  ].map((place) => ({ name: '三島 遥', mail: 'haruka@example.jp', ...place })),
  { name: 'Haruka MISHIMA, Ph.D.', mail: 'haruka@example.com, office@example.com' },
  { name: '三島 遥', mail: "o'hara+shop=1&co@example.com", sns: 'インスタ: @haruka_m / X @haruka' },
  { name: '三島 遥', url: 'https://example.com/', tel: 'たぶん03-000', mail: 'haruka＠example' },
  { name: '三島 遥', url: 'example.com, shop.example.com/a?b=1', title: '課長', dept: '営業部' },
  { companyEn: 'Mihon Ltd.', titleEn: 'Clerk', deptEn: 'Sales', roma: 'Haruka Mishima' },
];

describe('a phone number that lost something', () => {
  test.each([
    ['(212) 555-0100', '+1 555-0100', '1'],
    ['212-555-0100', '+1 555-0100', '1'],
    ['1-212-555-0100', '+1 555-0100', '1'],
    ['+45 00 00 00 10', '+45 00 00 10', '45'],
    ['+81 (0)3-0000-0000', '+33 3 0000 0000', '33'],
    ['第1営業部 03-0000-0001', '+81 3-0000-0000 (Sales)', '81'],
    ['03-0000-0000 内線12', '+81 3-0000-0000', '81'],
    ['03-0000-0000 内線12、06-0000-0000', '+81 3-0000-0000 ext. 12', '81'],
    ['03-0000-0000（第1営業部）内線12', '+81 3-0000-0000 (Sales Department 1)', '81'],
    ['03-0000-0000（代表）', '+81 3-0000-0000', '81'],
  ])('%s is not %s', (typed, shown, code) => {
    expect(isSameNumbers(fold(typed), shown, 'tel', [code])).toBe(false);
  });

  test.each([
    ['212-555-0100', '+15550100', undefined, '1'],
    ['平日 9:00-17:00 03-0000-0000', '+81000000000', undefined, '81'],
    ['03-0000-0000 / 06-0000-0000', '+81600000000', undefined, '81'],
    ['03-0000-0000 内線12', '+81300000000', undefined, '81'],
    ['03-0000-0000（第1営業部）内線12', '+81300000000', '1', '81'],
  ])('the code for %s is not %s', (typed, dial, extension, code) => {
    expect(isFirstNumber(fold(typed), dial, extension, [code])).toBe(false);
  });
});

describe('a right card is never refused', () => {
  test.each(STYLES)('%s', async (style) => {
    const refused: unknown[] = [];
    for (const person of RIGHT)
      for (const side of ['front', 'back'] as const)
        for (const qr of [true, false]) {
          const card = await make(person, { style, side, qr, postal });
          const differs = card.problems.filter(({ kind }) => kind === 'differs');
          if (differs.length) refused.push([person, side, differs]);
        }
    expect(refused).toEqual([]);
  });
});

test('a card that differs can’t be made into a file', async () => {
  const card = await make(sato, { style: 'yohaku', side: 'front' });
  const wrong: Card = { ...card, problems: [{ kind: 'differs', field: 'tel' }] };
  await expect(cardPdf([wrong])).rejects.toThrow('differs');
});
