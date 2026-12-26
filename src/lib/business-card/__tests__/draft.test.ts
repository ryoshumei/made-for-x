import {
  EMPTY,
  answer,
  change,
  confirm,
  hide,
  inputsOf,
  isSure,
  locate,
  place,
  reachOf,
  resolve,
  respell,
  retype,
  show,
  type Draft,
} from '../draft';
import { wordsOf } from '../layout/words';
import { understand } from '../lines';
import { compare } from '../proofs/pasted';
import { codeOf } from '../qr';
import type { Span } from '../signature';
import { textOf } from '../text';
import type { Field, Part, Side } from '../types';
import { around } from './postal';
import { SIGNATURES } from './signatures';

const SATO = `株式会社みほん / Mihon Inc.
営業部 課長
佐藤 健一 (Kenichi Sato)
〒150-0041 東京都渋谷区神南0-0-0 3F
TEL 03-0000-0000（代表） / 携帯 090-0000-0000
k.sato@example.co.jp
https://example.co.jp`;

const pasted = (text: string): Draft => retype(EMPTY, text);
const postalOf = (draft: Draft) => around(resolve(draft).person.zip ?? '000');

/** What each side and its code say, once the page has loaded the postcodes. */
function says(draft: Draft) {
  const { person, wording } = resolve(draft);
  const lines = understand(person, postalOf(draft));
  const side = (which: Side) => {
    const said = wordsOf(lines, which, wording[which]);
    const words = Object.entries(said.words).map(([field, chars]) => [field, textOf(chars)]);
    return {
      ...(Object.fromEntries(words) as Partial<Record<Field, string>>),
      code: codeOf(said.lines, which),
      guessed: said.guessed,
      asks: said.unclear.map(({ ask }) => ask),
    };
  };
  return { front: side('front'), back: side('back') };
}
type Said = ReturnType<typeof says>;

/** Only what is different now, side by side. */
function differs(before: Said, after: Said): Partial<Record<Side, object>> {
  const sides = (['front', 'back'] as const).flatMap((side) => {
    const [old, now] = [before[side], after[side]] as Record<string, unknown>[];
    const keys = [...new Set([...Object.keys(old), ...Object.keys(now)])];
    const changed = keys.filter((key) => JSON.stringify(old[key]) !== JSON.stringify(now[key]));
    return changed.length
      ? [[side, Object.fromEntries(changed.map((key) => [key, now[key]]))]]
      : [];
  });
  return Object.fromEntries(sides);
}
const after = (text: string, side: Side, part: Part, typed: string) => {
  const draft = pasted(text);
  return differs(says(draft), says(change(draft, side, part, typed, postalOf(draft))));
};

const code = (side: string) => expect.stringContaining(side);

describe('a fact corrected on one side changes the other side and the code', () => {
  const noLink = SATO.replace(/\nhttps.*/, '');

  test.each<[what: string, side: Side, part: Part, typed: string, wanted: object]>([
    [
      'a number on the front',
      'front',
      'mobile',
      '080-0000-0001',
      {
        front: { mobile: '080-0000-0001', code: code('TEL:+818000000001;') },
        back: { mobile: '+81 80-0000-0001', code: code('TEL:+818000000001;') },
      },
    ],
    [
      'a number on the back',
      'back',
      'mobile',
      '+81 80-0000-0001',
      {
        front: { mobile: '080-0000-0001', code: code('TEL:+818000000001;') },
        back: { mobile: '+81 80-0000-0001', code: code('TEL:+818000000001;') },
      },
    ],
    [
      'the remark beside a number stays on the other side',
      'back',
      'tel',
      '+81 3-0000-0009 (Main)',
      {
        front: { tel: '03-0000-0009（代表）' },
        back: { tel: '+81 3-0000-0009 (Main)' },
      },
    ],
    [
      'a number with an extension',
      'back',
      'tel',
      '+81 3-0000-0000 ext. 12',
      {
        front: { tel: '03-0000-0000（内線12）（代表）' },
        back: { tel: '+81 3-0000-0000 ext. 12' },
      },
    ],
    [
      'a mail address',
      'back',
      'mail',
      'sato@example.com',
      {
        front: { mail: 'sato@example.com', code: code('EMAIL:sato@example.com;') },
        back: { mail: 'sato@example.com', code: code('EMAIL:sato@example.com;') },
      },
    ],
    [
      'the block number in Japanese',
      'front',
      'addr',
      '東京都渋谷区神南0-0-7 3F',
      {
        front: { addr: '〒150-0041 東京都渋谷区神南0-0-7 3F' },
        back: { addr: '3F, 0-0-7 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan' },
      },
    ],
    [
      'the block number and the floor in English',
      'back',
      'addrEn',
      '5F, 0-0-7 Jinnan, Shibuya-ku, Tokyo 150-0041',
      {
        front: { addr: '〒150-0041 東京都渋谷区神南0-0-7 5F' },
        back: { addr: '5F, 0-0-7 Jinnan, Shibuya-ku, Tokyo 150-0041', guessed: ['dept', 'title'] },
      },
    ],
    [
      'the postcode in English',
      'back',
      'addrEn',
      '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0043',
      // and now it is another town's, so both sides ask
      {
        front: { addr: '〒150-0043 東京都渋谷区神南0-0-0 3F', asks: ['place'] },
        back: {
          addr: '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0043',
          guessed: ['dept', 'title'],
          asks: ['place'],
        },
      },
    ],
  ])('%s', (_, side, part, typed, wanted) =>
    expect(after(noLink, side, part, typed)).toEqual(wanted)
  );

  test('the website, which is what the code holds when there is one', () => {
    expect(after(SATO, 'front', 'url', 'https://example.com/sato')).toEqual({
      front: { url: 'example.com/sato', code: 'https://example.com/sato' },
      back: { url: 'example.com/sato', code: 'https://example.com/sato' },
    });
  });

  test('an account keeps its Japanese words on the front', () => {
    const draft = change(pasted(SATO), 'front', 'sns', 'インスタ @hanako');
    expect(says(draft).back.sns).toBe('Instagram @hanako');
    expect(differs(says(draft), says(change(draft, 'back', 'sns', 'Instagram @taro')))).toEqual({
      front: { sns: 'インスタ @taro' },
      back: { sns: 'Instagram @taro' },
    });
  });

  test('half a number is on both sides, with a question, and in no code', () => {
    const draft = pasted(noLink);
    const half = change(draft, 'back', 'mobile', '+81 90-0000-');
    for (const side of ['front', 'back'] as const) {
      expect(says(half)[side]).toMatchObject({ mobile: '+81 90-0000-', asks: ['phone'] });
      expect(says(half)[side].code).not.toContain('+8190');
    }
    // and every step is taken from the start, not from the one before
    const whole = change(draft, 'back', 'mobile', '+81 90-0000-0002');
    expect(says(whole).front.mobile).toBe('090-0000-0002');
  });

  test('an emptied number is gone on both sides and in the code, and listed', () => {
    for (const side of ['front', 'back'] as const) {
      const without = change(pasted(noLink), side, 'mobile', ' ');
      for (const which of ['front', 'back'] as const) {
        expect(says(without)[which].mobile).toBeUndefined();
        expect(says(without)[which].code).toContain('TEL:+81300000000;');
      }
      expect(resolve(without).rest.map(({ text }) => text)).toEqual(['090-0000-0000']);
      expect(says(place(without, '090-0000-0000', 'mobile'))).toEqual(says(pasted(noLink)));
    }
  });

  test('a number typed on the back, where there was none', () => {
    const wanted = {
      front: { fax: '03-0000-0002' },
      back: { fax: '+81 3-0000-0002' },
    };
    expect(after(SATO, 'back', 'fax', '+81 3-0000-0002')).toEqual(wanted);
    expect(after(SATO, 'front', 'fax', '03-0000-0002')).toEqual(wanted);
  });
});

describe('words change the side they are written for', () => {
  test.each<[side: Side, part: Part, typed: string, wanted: object]>([
    // the other side was written for something else: is it still right?
    [
      'front',
      'company',
      '株式会社みほん商事',
      { front: { company: '株式会社みほん商事' }, back: { asks: ['changed'] } },
    ],
    [
      'back',
      'companyEn',
      'Mihon Trading',
      { front: { asks: ['changed'] }, back: { company: 'Mihon Trading' } },
    ],
    ['front', 'name', '佐藤 太郎', { front: { name: '佐藤 太郎' }, back: { asks: ['changed'] } }],
    ['back', 'roma', 'Ken Sato', { front: { asks: ['changed'] }, back: { name: 'Ken Sato' } }],
    // written in another way, it is still the same company and the same name
    ['front', 'company', '（株）みほん', { front: { company: '（株）みほん' } }],
    ['front', 'name', '佐藤 謙一', { front: { name: '佐藤 謙一' } }],
    ['back', 'titleEn', 'Head', { back: { title: 'Head', guessed: ['dept', 'addr'] } }],
    [
      'back',
      'tel',
      '+81 3-0000-0000 (Reception)',
      { back: { tel: '+81 3-0000-0000 (Reception)' } },
    ],
  ])('on the %s, %s: %s', (side, part, typed, wanted) =>
    expect(after(SATO, side, part, typed)).toEqual(wanted)
  );

  test('whether the other side still fits is asked until somebody says so', () => {
    const changed = change(pasted(SATO), 'front', 'name', '佐藤 太郎');
    expect(says(confirm(changed, 'back', 'name')).back).toMatchObject({
      name: 'Kenichi Sato',
      asks: [],
    });
    expect(says(change(changed, 'back', 'roma', 'Taro Sato')).back).toMatchObject({
      name: 'Taro Sato',
      asks: [],
    });
    // back at the name that went with it, there is nothing to ask
    expect(says(change(changed, 'front', 'name', '佐藤 健一'))).toEqual(says(pasted(SATO)));
  });

  test('a new name makes its old reading a question, and no English is made from that', () => {
    const read = pasted('小野寺 志保\nおのでら しほ\n03-0000-0000');
    expect(says(read).back).toMatchObject({ name: 'Shiho Onodera', guessed: ['name'] });
    const changed = change(read, 'front', 'name', '小野寺 太一');
    expect(says(changed).front).toMatchObject({ yomi: 'おのでら しほ', asks: ['changed'] });
    expect(says(changed).back.name).toBeUndefined();
    const right = change(changed, 'front', 'yomi', 'おのでら たいち');
    expect(says(right)).toMatchObject({
      front: { asks: [] },
      back: { name: 'Taichi Onodera', guessed: ['name'] },
    });
  });

  test('a title without known English keeps the old one, as a question', () => {
    const both = pasted(SATO.replace('課長', '課長 / Manager'));
    expect(says(both).back).toMatchObject({ title: 'Manager', guessed: ['dept', 'addr'] });
    expect(says(change(both, 'front', 'title', '森の案内人')).back).toMatchObject({
      title: 'Manager',
      asks: ['changed'],
    });
    // and one that is known is made again, and marked
    expect(says(change(both, 'front', 'title', '部長')).back).toMatchObject({
      title: 'General Manager',
      guessed: ['dept', 'title', 'addr'],
      asks: [],
    });
  });

  test('a change in the pasted text counts like one on the card, also letter by letter', () => {
    const text = '小野寺 志保\n課長\nShiho Onodera\nManager\n03-0000-0000';
    let typed = EMPTY;
    for (let end = 1; end <= text.length; end++) {
      typed = retype(typed, text.slice(0, end));
      const { front, back } = says(typed);
      expect([...front.asks, ...back.asks]).not.toContain('changed');
    }
    for (const step of ['小野寺 志', '小野寺 ', '小野寺 太', '小野寺 太一'])
      typed = retype(typed, text.replace('小野寺 志保', step));
    expect(says(typed).back).toMatchObject({ name: 'Shiho Onodera', asks: ['changed'] });
  });

  test('a line that only the back has stays there', () => {
    const draft = pasted(SATO.replace('営業部 課長', '課長'));
    expect(
      differs(says(draft), says(change(draft, 'back', 'deptEn', 'Exchange Programmes')))
    ).toEqual({ back: { dept: 'Exchange Programmes' } });
  });

  test('an English word made here follows the Japanese one it is made from', () => {
    expect(after(SATO, 'front', 'title', '部長')).toEqual({
      front: { title: '部長' },
      back: { title: 'General Manager' },
    });
  });

  test('English the person wrote for a title is gone when the title is another one', () => {
    const named = change(pasted(SATO), 'back', 'titleEn', 'Team Lead');
    expect(says(change(named, 'front', 'title', '部長')).back).toMatchObject({
      title: 'General Manager',
      guessed: ['dept', 'title', 'addr'],
    });
    // a new number in the address is no reason to throw the person's English away
    const building = 'Mihon Bldg. 3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041';
    const placed = change(pasted(SATO), 'back', 'addrEn', building, around('150'));
    const moved = change(placed, 'front', 'addr', '東京都渋谷区神南0-0-8 3F', around('150'));
    expect(says(moved).back.addr).toBe(building.replace('0-0-0', '0-0-8'));
    const elsewhere = change(placed, 'front', 'addr', '東京都渋谷区道玄坂0-0-8', around('150'));
    expect(says(elsewhere).back.addr).not.toContain('Jinnan');
  });

  describe('an English address is for one place', () => {
    const both = SATO.replace('3F\n', '3F\n3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041\n');
    const [other, code] = ['東京都渋谷区道玄坂0-0-0 3F', '150-0043'];
    const corrected = change(pasted(both), 'front', 'addr', other, around('150'));

    test('when the Japanese address is another place, it is made anew and marked', () => {
      expect(says(corrected).back).toMatchObject({
        addr: '3F, 0-0-0 Dogenzaka, Shibuya-ku, Tokyo 150-0041, Japan',
        guessed: expect.arrayContaining(['addr']),
      });
      expect(says(change(corrected, 'front', 'zip', code, around('150'))).back.addr).toBe(
        '3F, 0-0-0 Dogenzaka, Shibuya-ku, Tokyo 150-0043, Japan'
      );
    });

    test('back at the first place, the person’s own English is there again', () => {
      const back = change(corrected, 'front', 'addr', '東京都渋谷区神南0-0-0 3F', around('150'));
      expect(says(back)).toEqual(says(pasted(both)));
    });

    test('it stays when only a number or the building changes', () => {
      for (const [typed, wanted] of [
        ['東京都渋谷区神南0-0-9 3F', '3F, 0-0-9 Jinnan, Shibuya-ku, Tokyo 150-0041'],
        ['東京都渋谷区神南0-0-0 みほんビル3F', '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041'],
      ])
        expect(
          says(change(pasted(both), 'front', 'addr', typed, around('150'))).back
        ).toMatchObject({ addr: wanted, guessed: ['dept', 'title'] });
    });

    test('English written on the card for a place goes with that place', () => {
      const own = change(corrected, 'back', 'addrEn', '3F, 0-0-0 Dogenzaka, Tokyo', around('150'));
      expect(says(own).back).toMatchObject({ addr: '3F, 0-0-0 Dogenzaka, Tokyo 150-0041' });
      let moved = change(own, 'front', 'zip', '530-0001', around('150'));
      moved = change(moved, 'front', 'addr', '大阪府大阪市北区梅田0-0-0', around('530'));
      expect(says(moved).back.addr).toBe('0-0-0 Umeda, Kita-ku, Osaka 530-0001, Japan');
    });

    test('another town in English only is a question', () => {
      const english = '3F, 0-0-0 Dougen-zaka, Shibuya-ku, Tokyo 150-0041';
      const draft = change(pasted(both), 'back', 'addrEn', english, around('150'));
      expect(says(draft)).toMatchObject({
        front: { addr: '〒150-0041 東京都渋谷区神南0-0-0 3F', asks: ['changed'] },
        back: { addr: english, asks: [] },
      });
    });
  });

  test('a signature in English only says the same on both sides, and goes on doing so', () => {
    const { text } = SIGNATURES.find(({ kind }) => kind === 'English only')!;
    for (const side of ['front', 'back'] as const) {
      const part = inputsOf(pasted(text), side, 'name')[0].part;
      expect(after(text, side, part, 'Jiro Yamada')).toMatchObject({
        front: { name: 'Jiro Yamada' },
        back: { name: 'Jiro Yamada' },
      });
    }
    // Japanese typed over it is for the front, and the English stays where it is
    expect(after(text, 'front', 'name', '山田 次郎')).toMatchObject({
      front: { name: '山田 次郎' },
    });
    expect(says(change(pasted(text), 'front', 'name', '山田 次郎')).back.name).toBe('Taro Yamada');
  });
});

describe('a correction and the text', () => {
  test('it holds while the text around it is edited', () => {
    const draft = change(pasted(SATO), 'front', 'mobile', '080-0000-0001');
    const edited = retype(draft, SATO.replace('課長', '部長'));
    expect(says(edited).front).toMatchObject({ mobile: '080-0000-0001', title: '部長' });
  });

  test('the text has the last word where it is changed itself, until it is changed back', () => {
    const draft = change(pasted(SATO), 'front', 'mobile', '080-0000-0001');
    const edited = retype(draft, SATO.replace('090-0000-0000', '070-0000-0003'));
    expect(says(edited).front.mobile).toBe('070-0000-0003');
    expect(says(retype(edited, SATO)).front.mobile).toBe('080-0000-0001');
  });

  test('somebody else’s signature brings a clean card', () => {
    const draft = hide(change(pasted(SATO), 'front', 'name', '佐藤 謙一'), 'front', 'mobile');
    const other = `林 さくら\nイラストレーター\n080-0000-0000`;
    expect(retype(draft, other)).toEqual(pasted(other));
    expect(retype(draft, '')).toEqual(EMPTY);
  });

  test('without any text, lines can be typed straight onto the card', () => {
    let draft = change(EMPTY, 'front', 'name', '林 さくら');
    draft = change(draft, 'front', 'mail', 'hayashi@example.com');
    expect(says(draft).front).toMatchObject({ name: '林 さくら', mail: 'hayashi@example.com' });
    expect(retype(draft, 'イラストレーター').fixes).toEqual(draft.fixes);
  });

  test('typing what the text says already is no correction', () => {
    const draft = pasted(SATO);
    for (const field of ['company', 'title', 'addr', 'tel', 'mail', 'url'] as const)
      for (const side of ['front', 'back'] as const)
        for (const { part, text } of inputsOf(draft, side, field, around('150'))) {
          const same = change(draft, side, part, text, around('150'));
          expect(says(same).front).toEqual(says(draft).front);
          // a guess that was typed again is the person's own word from now on
          const { guessed, ...back } = says(draft).back;
          const left = guessed.filter((f) => side === 'front' || f !== field);
          expect(says(same).back).toEqual({ ...back, guessed: left });
        }
  });

  test('a piece nobody could place goes where the person puts it', () => {
    const { rest } = resolve(pasted(`${SATO}\n猫とコーヒー\n03-0000-0005`));
    expect(rest.map(({ text }) => text)).toEqual(['猫とコーヒー', '03-0000-0005']);
    let draft = pasted(`${SATO}\n猫とコーヒー\n03-0000-0005`);
    draft = place(place(draft, '猫とコーヒー', 'title'), '03-0000-0005', 'tel');
    expect(says(draft).front).toMatchObject({
      title: '課長 猫とコーヒー',
      tel: '03-0000-0000（代表） / 03-0000-0005',
    });
    expect(resolve(draft).rest).toEqual([]);
    expect(resolve(draft).at.title).toHaveLength(2);
    // a line called like something every object has is just a line
    expect(resolve(pasted('toString')).rest).toHaveLength(1);
  });
});

describe('a name and an address nobody can say in English yet', () => {
  const HANA = '志村 華\n東京都渋谷区神南1-2-3\n03-0000-0000';

  test('the back asks for what would bring it: the reading, the postcode', () => {
    const draft = pasted(HANA);
    const { front, back } = says(draft);
    expect([front.name, back.name, back.addr]).toEqual(['志村 華', undefined, undefined]);
    expect(inputsOf(draft, 'back', 'name')).toEqual([
      { part: 'yomi', text: '' },
      { part: 'roma', text: '' },
    ]);
    expect(inputsOf(draft, 'back', 'addr')).toEqual([
      { part: 'zip', text: '' },
      { part: 'addrEn', text: '' },
    ]);
    // with English there is one field, as for every line
    expect(inputsOf(pasted(SATO), 'back', 'name')).toEqual([
      { part: 'roma', text: 'Kenichi Sato' },
    ]);
  });

  test('a reading typed there brings the English, and leaves the front as it is', () => {
    const draft = change(pasted(HANA), 'back', 'yomi', 'しむら はな');
    expect(says(draft).back).toMatchObject({ name: 'Hana Shimura', guessed: ['name'] });
    expect(resolve(draft).wording.front.hide).toEqual(['yomi']);
    const shown = says(show(draft, 'front', 'yomi'));
    expect(differs(says(pasted(HANA)), shown).front).toEqual({ yomi: 'しむら はな' });
    // the fields that are open stay, and show what the card says now
    expect(inputsOf(draft, 'back', 'name', null, ['yomi', 'roma'])).toEqual([
      { part: 'yomi', text: 'しむら はな' },
      { part: 'roma', text: 'Hana Shimura' },
    ]);
    expect(change(draft, 'back', 'yomi', '').fixes).toEqual({});
  });

  test('a postcode belongs to both sides', () => {
    const draft = change(pasted(HANA), 'back', 'zip', '150-0041');
    expect(says(draft).front.addr).toBe('〒150-0041 東京都渋谷区神南1-2-3');
    expect(says(draft).back.addr).toBe('1-2-3 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan');
  });

  test('a name in letters no typeface here has is written as it is read, and is no other name', () => {
    const draft = pasted('김하늘（キム・ハヌル）\nHaneul Kim\nsky@example.com');
    const kana = respell(draft, 'yomi');
    expect(says(kana).front).toMatchObject({ name: 'キム・ハヌル', asks: [] });
    expect(says(kana).front.yomi).toBeUndefined();
    expect(says(kana).back).toMatchObject({ name: 'Haneul Kim', asks: [], guessed: [] });
    const latin = respell(draft, 'roma');
    expect(says(latin).front).toMatchObject({ name: 'Haneul Kim', yomi: 'キム・ハヌル', asks: [] });
    expect(says(latin).back).toMatchObject({ name: 'Haneul Kim', asks: [] });
    expect(respell(pasted('김하늘'), 'yomi')).toEqual(pasted('김하늘'));
  });
});

describe('leaving out, and saying yes', () => {
  test('a line is left out on one side and comes back as it was', () => {
    const draft = hide(pasted(SATO), 'front', 'mail');
    expect(says(draft).front.mail).toBeUndefined();
    expect(says(draft).back.mail).toBe('k.sato@example.co.jp');
    expect(says(show(draft, 'front', 'mail'))).toEqual(says(pasted(SATO)));
  });

  test('an emptied line of words is left out on its side', () => {
    for (const part of ['companyEn', 'titleEn', 'addrEn'] as const) {
      const emptied = change(pasted(SATO), 'back', part, ' ');
      const field = { companyEn: 'company', titleEn: 'title', addrEn: 'addr' }[part] as Field;
      expect(emptied.hidden).toEqual({ front: [], back: [field] });
      expect(says(emptied).front).toEqual(says(pasted(SATO)).front);
    }
  });

  test('a number left out is not in the code either; a website may be in the code alone', () => {
    const noLink = pasted(SATO.replace(/\nhttps.*/, ''));
    expect(says(noLink).front.code).toContain('TEL:+819000000000;');
    const front = says(hide(noLink, 'front', 'mobile')).front;
    expect(front.code).toContain('TEL:+81300000000;');
    expect(front.code).not.toContain('9000000000');
    expect(says(hide(pasted(SATO), 'front', 'url')).front.code).toBe('https://example.co.jp');
    const nothing = (['tel', 'mobile', 'mail'] as const).reduce(
      (draft, field) => hide(draft, 'front', field),
      noLink
    );
    expect(says(nothing).front.code).toBeUndefined();
  });

  test('a guess the person has seen is their own English', () => {
    let draft = change(pasted(SATO), 'front', 'fax', '03-0000-0001（営業部直通）');
    expect(says(draft).back.guessed).toEqual(['dept', 'title', 'addr', 'fax']);
    const before = says(draft).back;
    for (const field of ['dept', 'title', 'addr', 'fax'] as const)
      draft = confirm(draft, 'back', field, around('150'));
    expect(says(draft).back).toEqual({ ...before, guessed: [] });
  });

  test('a question is asked until it is answered, and again when the line changes', () => {
    const draft = pasted(SATO.replace('090-0000-0000', '090-0000-00'));
    const odd = change(draft, 'front', 'mobile', '090-0000-00');
    const linesOf = (d: Draft) => understand(resolve(d).person);
    expect(says(odd).front.asks).toEqual(['phone']);
    expect(isSure(odd, linesOf(odd), 'mobile')).toBe(false);
    const sure = confirm(odd, 'front', 'mobile');
    expect(isSure(sure, linesOf(sure), 'mobile')).toBe(true);
    const again = change(sure, 'front', 'mobile', '090-0000-000');
    expect(isSure(again, linesOf(again), 'mobile')).toBe(false);
  });

  test('two addresses with different numbers are one question, on the back', () => {
    const both = SATO.replace('3F\n', '3F\n3F, 0-0-9 Jinnan, Shibuya-ku, Tokyo 150-0041\n');
    expect(says(pasted(both))).toMatchObject({
      front: { asks: [] },
      back: { asks: ['addresses'] },
    });
    const right = change(pasted(both), 'front', 'addr', '東京都渋谷区神南0-0-9 3F');
    expect(says(right).back.asks).toEqual([]);
  });
});

describe('questions about the text', () => {
  const TWO = `株式会社みほん
営業部 小野寺 志保
携帯 090-0000-0001 onodera@example.jp
開発部 長谷川 太一
携帯 090-0000-0002 hasegawa@example.jp`;
  const [OSAKA, KYOTO] = ['大阪府大阪市北区梅田0-0-0', '京都府京都市中京区三条0-0-0'];
  const OFFICES = `小野寺 志保\n【大阪】${OSAKA}\nTEL 06-0000-0000\n【京都】${KYOTO}\nTEL 075-000-0000`;

  test('two people are one question, and their facts never mix', () => {
    const draft = pasted(TWO);
    const [ask, ...others] = resolve(draft).asks;
    expect([ask.kind, ask.options, others]).toEqual(['person', ['小野寺 志保', '長谷川 太一'], []]);
    const facts = (d: Draft) => {
      const { name, dept, mobile, mail } = says(d).front;
      return [name, dept, mobile, mail].join(' ');
    };
    expect(facts(draft)).toBe('小野寺 志保 営業部 090-0000-0001 onodera@example.jp');
    const other = answer(draft, ask, '長谷川 太一');
    expect(facts(other)).toBe('長谷川 太一 開発部 090-0000-0002 hasegawa@example.jp');
    expect(resolve(other).asks).toMatchObject([{ kind: 'person', isAnswered: true }]);
  });

  test('two offices are one question, and each has its own number', () => {
    const draft = pasted(OFFICES);
    const [ask] = resolve(draft).asks;
    expect([ask.kind, ask.options.length]).toEqual(['place', 2]);
    expect(says(draft).front).toMatchObject({ addr: OSAKA, tel: '06-0000-0000' });
    expect(says(answer(draft, ask, ask.options[1])).front).toMatchObject({
      addr: KYOTO,
      tel: '075-000-0000',
    });
  });

  test('a second number without a word: a fax, one more phone, or not on the card', () => {
    const draft = pasted('志村 花\n03-0000-0000\n03-0000-0001');
    const [ask, ...others] = resolve(draft).asks;
    expect([ask.kind, ask.about, ask.chosen, others]).toEqual(['what', '03-0000-0001', 'none', []]);
    const front = (option: string) => {
      const now = answer(draft, ask, option);
      expect(resolve(now).asks).toMatchObject([{ kind: 'what', isAnswered: true }]);
      return says(now).front;
    };
    expect(front('fax')).toMatchObject({ tel: '03-0000-0000', fax: '03-0000-0001' });
    expect(front('tel')).toMatchObject({ tel: '03-0000-0000 / 03-0000-0001' });
    expect(front('tel').code).toContain('TEL:+81300000000;');
    expect(front('none')).toEqual(says(draft).front);
    expect(resolve(answer(draft, ask, 'none')).rest).toMatchObject([{ text: '03-0000-0001' }]);
  });

  test('a line typed by hand is no question any more', () => {
    const draft = pasted(OFFICES);
    expect(resolve(change(draft, 'front', 'addr', KYOTO)).asks).toEqual([]);
    expect(resolve(change(draft, 'front', 'name', '小野寺 香')).asks).toHaveLength(1);
  });

  test('the country of a number is asked once, and all numbers follow', () => {
    const draft = pasted('Nora Lind\nPhone: (503) 555-0131\nMobile: (503) 555-0132');
    expect(says(draft).front.asks).toEqual(['country', 'country']);
    expect(says(draft).front.code).toBeUndefined();
    const { front, back } = says(locate(draft, 'US'));
    expect(front).toMatchObject({ tel: '(503) 555-0131', asks: [] });
    expect(back).toMatchObject({ tel: '+1 503 555 0131', mobile: '+1 503 555 0132', asks: [] });
    expect(back.code).toContain('TEL:+15035550132;');
  });
});

describe('what the note under a field says is true', () => {
  const BOTH_WAYS = `株式会社みほん / Mihon Inc.
営業部 課長
佐藤 健一 (Kenichi Sato)
〒150-0041 東京都渋谷区神南0-0-0
0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041
TEL 03-0000-0000
sato@example.co.jp`;

  const NEW: Partial<Record<Part, string>> = {
    ...{ company: '有限会社ひなた', companyEn: 'Hinata Ltd.', dept: '広報部', deptEn: 'Garden' },
    ...{ title: '部長', titleEn: 'Pilot', name: '森 花子', roma: 'Hanako Mori' },
    ...{ tel: '03-0000-0009', mail: 'mori@example.jp', addr: '東京都渋谷区神南0-0-7' },
    ...{ addrEn: '0-0-7 Jinnan, Shibuya-ku, Tokyo 150-0041' },
  };
  test.each<[side: Side, field: Field, reach: string, text: string]>([
    ['front', 'company', 'asks', BOTH_WAYS],
    ['back', 'company', 'asks', BOTH_WAYS],
    ['front', 'dept', 'guess', BOTH_WAYS],
    ['back', 'dept', 'none', BOTH_WAYS],
    ['front', 'name', 'asks', BOTH_WAYS],
    ['front', 'addr', 'numbers', BOTH_WAYS],
    ['back', 'addr', 'numbers', BOTH_WAYS],
    ['back', 'tel', 'both', BOTH_WAYS],
    ['front', 'mail', 'both', BOTH_WAYS],
    ['back', 'name', 'both', 'Nora Lind\nHibari Inc.\nnora@example.com'],
    ['front', 'name', 'none', '森 花子\n03-0000-0000'],
    // what isn't there yet, and what was made here
    ['back', 'company', 'none', '有限会社すずめ\n森 花子\n03-0000-0000'],
    ['back', 'title', 'none', '森 花子\n庭園案内人\n03-0000-0000'],
    ['back', 'name', 'none', '森 花子（もり はなこ）\n03-0000-0000'],
  ])('on the %s, %s: %s', (side, field, reach, text) => {
    const draft = pasted(text);
    const now = resolve(draft);
    const isGuess = says(draft).back.guessed.includes(field);
    expect(reachOf(now, side, field, isGuess)).toBe(reach);
    const { part } = inputsOf(draft, side, field, postalOf(draft)).slice(-1)[0];
    const changed = says(change(draft, side, part, NEW[part]!, postalOf(draft)));
    const other = side === 'front' ? 'back' : 'front';
    const [was, is] = [says(draft)[other], changed[other]];
    if (reach === 'both' || reach === 'numbers' || reach === 'guess')
      expect(is[field]).not.toBe(was[field]);
    else expect(is[field]).toBe(was[field]);
    expect(is.asks.includes('changed')).toBe(reach === 'asks');
  });

  test.each([
    ['写真 @mihon', 'Photos @hinata', 'accounts', '写真 @hinata'],
    ['インスタ みほん', 'Instagram: Mihon', 'none', 'インスタ みほん'],
    ['Instagram @mihon', 'Instagram @hinata', 'both', 'Instagram @hinata'],
  ])('an account on the back: %s', (typed, now, reach, front) => {
    const draft = change(pasted('森 花子 (Hanako Mori)\n03-0000-0000'), 'front', 'sns', typed);
    expect(says(draft).front.sns).toBe(typed);
    expect(reachOf(resolve(draft), 'back', 'sns', false)).toBe(reach);
    expect(says(change(draft, 'back', 'sns', now)).front.sns).toBe(front);
  });
});

describe('the English side in Japanese', () => {
  const back = (text: string, part: Part) => change(pasted(SATO), 'back', part, text);

  test('is asked about, and nothing else about that line', () => {
    const draft = back('みほん', 'companyEn');
    expect(says(draft)).toMatchObject({
      front: { company: '株式会社みほん', asks: [] },
      back: { company: 'みほん', asks: ['japanese'] },
    });
    // the front was changed as well: one thing after the other
    expect(says(change(draft, 'front', 'company', '有限会社ひなた')).back.asks).toEqual([
      'japanese',
    ]);
  });

  test('until they say that it is meant so, or write another word', () => {
    const draft = back('みほん', 'companyEn');
    const now = resolve(confirm(draft, 'back', 'company'));
    const lines = understand(now.person);
    expect(isSure(confirm(draft, 'back', 'company'), lines, 'company')).toBe(true);
    expect(isSure(draft, lines, 'company')).toBe(false);
    expect(says(change(draft, 'back', 'companyEn', 'Mihon')).back.asks).toEqual([]);
  });

  test('a mail address or a site is the same in every language', () => {
    const draft = pasted('森 花子 (Hanako Mori)\nmori@example.jp\nhttps://みほん.example.jp');
    expect(says(draft).back).toMatchObject({ url: 'みほん.example.jp', asks: [] });
  });
});

describe('whatever is done to a card, no word of the text is gone without being listed', () => {
  /** What stands on a line, what was corrected, and what is listed. */
  const lost = (draft: Draft): string[] => {
    const { person, at, rest, corrected, asks } = resolve(draft);
    const known = [...rest, ...corrected.map((span) => ({ text: '', at: span }))];
    const { more } = compare(draft.text, { person, at, rest: known, asks });
    // one number for two lines may well stay on one of them
    const isShown = ([from]: Span) =>
      Object.values(at).some((all) => all.some(([a]) => a === from));
    return more.filter((span) => !isShown(span)).map((span) => draft.text.slice(...span));
  };
  const PARTS: Part[] = ['company', 'dept', 'title', 'name', 'yomi', 'zip', 'addr', 'tel', 'mail'];

  test.each(SIGNATURES)('$kind', ({ text }) => {
    const draft = pasted(text);
    const { person, rest } = resolve(draft);
    for (const part of Object.keys(person) as Part[]) {
      expect(lost(change(draft, 'front', part, ''))).toEqual([]);
      expect(lost(change(draft, 'front', part, '株式会社みほん'))).toEqual([]);
    }
    for (const piece of rest)
      for (const part of PARTS) expect(lost(place(draft, piece.text, part))).toEqual([]);
  });
});

test('every signature: what the fields show is what the sides say', () => {
  for (const { text } of SIGNATURES) {
    const draft = pasted(text);
    const said = says(draft);
    const lines = understand(resolve(draft).person, postalOf(draft));
    for (const field of ['company', 'dept', 'title', 'name', 'tel', 'mobile', 'mail'] as const) {
      const [back] = inputsOf(draft, 'back', field, postalOf(draft));
      expect(back.text).toBe(said.back[field] ?? '');
      const [front] = inputsOf(draft, 'front', field);
      expect(front.text).toBe(lines[field]?.typed ?? '');
    }
  }
});
