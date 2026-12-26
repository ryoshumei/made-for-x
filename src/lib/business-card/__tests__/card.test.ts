import { INKS, cardPdf, cardSvg, stylesFor, type StyleId } from '..';
import { MAX_MODULES, makeQr, qrText } from '../qr';
import type { Card, Field, Person, Shape } from '../types';
import { PEOPLE, RARE_NAMES, named } from './people';
import { make } from './print/cards';
import { flatten } from './print/flow';
import { asSteps, boundsOf } from './print/read';
import { isFiner, thinnest } from './print/strokes';

const front = { side: 'front' } as const;
const lines = (card: Card, field: Field) => card.shapes.filter((s) => s.field === field);
/** Where the ink of some letters of a line ends: left, top, right and bottom. */
const inkOf = ({ outlines }: Shape, from: number, to?: number) =>
  boundsOf(outlines.slice(from, to).flatMap(asSteps));
const isWhite = (s: Shape) => !!s.letters && !s.ink.cmyk.some(Boolean);

test('where a family name ends is asked only for the seal that shows it', async () => {
  const person = { ...PEOPLE.sato, name: '久保田千景', roma: undefined };
  for (const style of stylesFor(person))
    for (const side of ['front', 'back'] as const) {
      const { unclear } = await make(person, { style, side });
      const isAsked = unclear.some(({ ask }) => ask === 'family');
      expect([style, side, isAsked]).toEqual([style, side, style === 'in' && side === 'front']);
    }
  // typed with a space, or the list knows where: no question
  for (const more of [{ name: '久保田 千景' }, { family: '久保田' }])
    expect((await make({ ...person, ...more }, { ...front, style: 'in' })).unclear).toEqual([]);
});

describe('what a card can’t do is said, not hidden', () => {
  test('too much to say: the lines that don’t fit, and what to leave out', async () => {
    const options = { ...front, style: 'men', qr: true } as const;
    const { problems } = await make(PEOPLE.hasegawa, options);
    expect(problems).toEqual([
      { kind: 'overflow', fields: expect.arrayContaining(['company']), drop: ['yomi'] },
    ]);
    expect((await make(PEOPLE.hasegawa, { ...options, hide: ['yomi'] })).problems).toEqual([]);
  });

  /** Real lines that are longer than most, each on an otherwise ordinary card. */
  const LONG: Person[] = [
    { mail: `${'a'.repeat(64)}@example.com` },
    {
      mail: 'mayumi.hasegawa-montgomery+businesscards@international-communications-holdings.marketing.example.co.jp',
    },
    { mail: 'x@very-long-domain-name-without-any-dot-in-the-first-part.example.com' },
    { url: 'https://example.com/people/2026/mayumi-hasegawa-montgomery/portfolio/index.html' },
    { name: 'Wijesundara Mudiyanselage Nimalsiri Joseph Kavinda Pereira' },
    { name: 'Mary-Jane Watson-Parker-Osborn Jr.', yomi: 'メアリー・ジェーン' },
    { addr: `東京都渋谷区神南0-0-0 ${'みほんサンプル'.repeat(12)}ビル12階` },
    { dept: 'グローバル経営企画推進本部 海外事業統括部 アジア太平洋地域営業戦略室 第三グループ' },
    { company: `株式会社${'みほん'.repeat(90)}` }, // longer than anything that is even tried
  ];
  test.each(LONG.map((more) => [Object.values(more)[0], more]))(
    'leaving out what is suggested makes everything fit: %s',
    async (_, more) => {
      const person = { ...PEOPLE.yamada, roma: undefined, ...more };
      for (const style of stylesFor(person))
        for (const side of ['front', 'back'] as const)
          for (const qr of [false, true]) {
            const { problems } = await make(person, { style, side, qr });
            if (!problems.length) continue;
            const [{ kind, drop }] = problems as [{ kind: string; drop: Field[] }];
            expect([style, side, qr, kind, problems.length]).toEqual([
              ...[style, side, qr, 'overflow', 1],
            ]);
            expect(drop.length).toBeGreaterThan(0);
            expect((await make(person, { style, side, qr, hide: drop })).problems).toEqual([]);
          }
    }
  );

  test('a name no size can fit is the line to change', async () => {
    const person = { name: 'Musterschlegelsteinhausenbergerdorff'.repeat(2) };
    for (const style of stylesFor(person)) {
      const { problems } = await make(person, { ...front, style });
      expect(problems).toEqual([{ kind: 'overflow', fields: ['name'], drop: [] }]);
    }
  });

  test('a QR code too fine to scan', async () => {
    const url = `https://example.com/${'a'.repeat(120)}`;
    const card = await make(
      { name: '森', url: 'example.com', mail: 'm@example.com' },
      { ...front, style: 'men', qr: true }
    );
    expect(card.problems).toEqual([]);
    const long = await make({ name: '森', url }, { ...front, style: 'men', qr: true });
    expect(long.problems).toContainEqual({ kind: 'qr' });
    await expect(cardPdf([long])).rejects.toThrow('qr');
  });

  test('a code with nothing to hold is left away, and the card says so', async () => {
    const who = { name: '佐藤 健一', roma: 'Kenichi Sato' };
    for (const person of [who, { ...who, mail: 'k.sato＠' }, { ...who, tel: '内線 12' }])
      for (const side of ['front', 'back'] as const) {
        const card = await make(person, { style: 'yohaku', side, qr: true });
        expect(card.noCode).toBe(true);
        expect(card.shapes.some((s) => s.kind === 'qr')).toBe(false);
        expect(card.problems).toEqual([]);
      }
    const able = await make(PEOPLE.mori, { ...front, style: 'yohaku', qr: true });
    expect(able).not.toHaveProperty('noCode');
  });

  test('nothing at all', async () => {
    const { problems } = await make({}, { ...front, style: 'yohaku' });
    expect(problems).toEqual([{ kind: 'empty' }]);
    await expect(cardPdf([])).rejects.toThrow('at least one');
  });
});

describe('the styles', () => {
  test('vertical type is only for names in Japanese', () => {
    expect(stylesFor(PEOPLE.sato)).toEqual(['yohaku', 'tate', 'dai', 'men', 'in', 'kado']);
    expect(stylesFor(PEOPLE.dubois)).toEqual(['yohaku', 'dai', 'men', 'in', 'kado']);
  });

  test('大きな名前 starts at the left edge and is as wide as the card, or as high as it can be', async () => {
    for (const name of ['佐藤 健一', '勅使河原 真由美', 'Alexandre Dubois-Lefebvre', '林 葵']) {
      const person = { ...PEOPLE.sato, name };
      const set = async (qr: boolean) =>
        lines(await make(person, { ...front, style: 'dai', qr }), 'name').sort(
          (a, b) => b.box[2] - a.box[2] // of two rows the longer one
        )[0];
      const [plain, coded] = [await set(false), await set(true)];
      for (const { box } of [plain, coded]) {
        expect(box[0]).toBeCloseTo(5.4);
        expect(91 - box[2]).toBeGreaterThan(5.39);
      }
      if (name !== '林 葵') expect(91 - plain.box[2]).toBeCloseTo(5.4);
      // beside a code there may be less room: the same tight setting, only smaller
      const spread = ({ box, size }: Shape) => (box[2] - box[0]) / size!;
      expect(spread(coded)).toBeCloseTo(spread(plain));
    }
  });

  test('大きな名前: a clear gap parts family and given name', async () => {
    const card = await make(PEOPLE.yamada, { ...front, style: 'dai' });
    const [{ outlines, size }] = lines(card, 'name');
    const ink = outlines.map((outline) => {
      const xs = outline.flatMap((s) => (s[0] === 'Z' ? [] : [s[s.length - 2] as number]));
      return [Math.min(...xs), Math.max(...xs)];
    });
    const em = size! * (25.4 / 72);
    const [family, between, given] = ink.slice(1).map(([left], i) => (left - ink[i][1]) / em);
    expect(between - Math.max(family, given)).toBeGreaterThan(0.2);
  });

  test('大きな名前: the reading stands right above the name, away from the other lines', async () => {
    const shop: Person = { name: '早川 澄', yomi: 'はやかわ きよし', company: 'はやかわ商店' };
    const busy: Person = {
      ...shop,
      ...{ dept: '第二設計部', title: '主任', addr: '東京都渋谷区神南0-0-0', url: 'example.jp' },
      ...{ tel: '03-0000-0000', fax: '03-0000-0001', mail: 'hayakawa@example.jp' },
    };
    for (const person of [{ name: shop.name, yomi: shop.yomi }, shop, busy])
      for (const qr of [false, true]) {
        const card = await make(person, { ...front, style: 'dai', qr });
        expect(card.problems).toEqual([]);
        const [[name], [yomi]] = [lines(card, 'name'), lines(card, 'yomi')];
        expect(yomi.box[0]).toBeCloseTo(name.box[0]);
        const near = name.box[1] - yomi.box[3];
        expect(near).toBeGreaterThan(0.8);
        expect(near).toBeLessThan(2.1);
        const above = [...lines(card, 'company'), ...lines(card, 'dept'), ...lines(card, 'title')];
        for (const { box } of above) expect(yomi.box[1] - box[3]).toBeGreaterThan(1.5 * near);
      }
  });

  test('縦書き: the reading stands on the right of the name, each word beside its own', async () => {
    const middle = ([, top, , bottom]: readonly number[]) => (top + bottom) / 2;
    const office = { company: '株式会社みほん設計', dept: '第二設計部', title: '主任' };
    for (const [name, yomi] of [
      ['早川 澄', 'はやかわ きよし'],
      ['東 正太郎', 'あずま しょうたろう'],
      ['久保寺 茜', 'くぼでら あかね'],
    ])
      for (const more of [{}, office]) {
        const card = await make({ ...more, name, yomi }, { ...front, style: 'tate', qr: true });
        expect(card.problems).toEqual([]);
        const [[big], [small]] = [lines(card, 'name'), lines(card, 'yomi')];
        const gap = small.box[0] - big.box[2];
        expect(gap).toBeGreaterThan(0.6);
        expect(gap).toBeLessThan(2);
        const [first, second] = [name, yomi].map((text) => text.indexOf(' '));
        expect(middle(inkOf(small, 0, second))).toBeCloseTo(middle(inkOf(big, 0, first)), 0);
        expect(middle(inkOf(small, second))).toBeCloseTo(middle(inkOf(big, first)), 0);
        for (const field of ['company', 'dept', 'title'] as const)
          for (const { box } of lines(card, field))
            expect(box[0]).toBeGreaterThan(small.box[2] + 2);
      }
  });

  test('縦書き: a reading that can’t be told apart stands beside the whole name', async () => {
    for (const yomi of [
      'はやかわきよし',
      'はやかわ きよし ジョン',
      'ごんのすけひこざえもんの じょう',
    ]) {
      const card = await make({ name: '早川 澄', yomi }, { ...front, style: 'tate' });
      const [[big], [small]] = [lines(card, 'name'), lines(card, 'yomi')];
      const middle = ({ box }: Shape) => (box[1] + box[3]) / 2;
      expect(small.text).toBe(yomi);
      expect(middle(small)).toBeCloseTo(middle(big), 1);
    }
  });

  test.each(['JUN', 'JO', 'QOO', 'KOJI', 'Yuji', 'Ya', 'T.Y.', '笑！'])(
    '縦書き: %s runs down, however its letters are cut',
    async (name) => {
      const card = await make({ name, company: 'みほん' }, { ...front, style: 'tate' });
      expect(card.problems).toEqual([]);
      const [{ box, text }] = lines(card, 'name');
      expect(text).toBe(name);
      expect(box[3] - box[1]).toBeGreaterThan(box[2] - box[0]);
    }
  );

  test('大きな名前 closes up the small type when that lets the name grow', async () => {
    const back = { side: 'back', style: 'dai', qr: true } as const;
    const [{ box }] = lines(await make(PEOPLE.yamada, back), 'name');
    expect([box[0], 91 - box[2]].map((v) => +v.toFixed(2))).toEqual([5.4, 5.4]);
  });

  test.each(Object.entries(PEOPLE))(
    '色の面: the colour ends at the same height on both sides, for %s',
    async (who, person) => {
      for (const qr of [false, true]) {
        const hide: Field[] = who === 'hasegawa' && qr ? ['yomi'] : [];
        const [a, b] = await Promise.all([
          make(person, { style: 'men', side: 'front', qr, hide }),
          make(person, { style: 'men', side: 'back', qr, other: { hide } }),
        ]);
        expect([a.problems, b.problems]).toEqual([[], []]);
        expect(a.shapes[0]).toMatchObject({ kind: 'solid' });
        expect(a.shapes[0].box[3]).toBeCloseTo(b.shapes[0].box[3]);
      }
    }
  );

  test('四隅: the code has a corner of its own, and the address joins the contacts', async () => {
    for (const person of [PEOPLE.sato, PEOPLE.yamada, PEOPLE.hasegawa])
      for (const side of ['front', 'back'] as const) {
        const card = await make(person, { style: 'kado', side, qr: true });
        expect(card.problems).toEqual([]);
        const [left, , right, bottom] = card.shapes.find((s) => s.kind === 'qr')!.box;
        expect([left, right]).toEqual([5.8, 18.8]);
        expect([48.9, 51]).toContain(+bottom.toFixed(1));
        const contacts = (['addr', 'tel', 'mail', 'url'] as const).flatMap((f) => lines(card, f));
        for (const { box } of contacts) expect(box[0]).toBeGreaterThan(right + 2);
        const rows = lines(card, 'addr');
        for (const { box } of rows) expect(91 - box[2]).toBeCloseTo(5.8, 1);
      }
  });

  test('mail and web addresses stay whole wherever the card is wide enough', async () => {
    const mail = 'mayumi.hasegawa@communications.example.co.jp';
    const person = { ...PEOPLE.yamada, mail, url: 'https://www.communications.example.co.jp/' };
    for (const style of ['yohaku', 'dai', 'men', 'in', 'kado'] as const)
      for (const side of ['front', 'back'] as const)
        for (const qr of [false, true]) {
          const card = await make(person, { style, side, qr });
          expect(card.problems).toEqual([]);
          expect(lines(card, 'mail').map((s) => s.text)).toEqual([mail]);
          expect(lines(card, 'url')).toHaveLength(1);
        }
  });

  test('the rest of a mail address that had to be broken has its row to itself', async () => {
    const mail = 'x@very-long-domain-name-without-any-dot-in-the-first-part.example.com';
    const person = { ...PEOPLE.sato, mail, sns: '@mihon' };
    let broken = 0;
    for (const style of stylesFor(person))
      for (const side of ['front', 'back'] as const)
        for (const qr of [false, true]) {
          const card = await make(person, { style, side, qr });
          const rows = lines(card, 'mail');
          if (card.problems.length || rows.length < 2) continue;
          broken++;
          const [, , , bottom] = rows[rows.length - 1].box;
          for (const field of ['url', 'sns'] as const)
            for (const { box } of lines(card, field)) expect(box[1]).toBeGreaterThan(bottom - 0.6);
        }
    expect(broken).toBeGreaterThan(0);
  });

  test('a mail address cut at its @ doesn’t stand above the website it ends with', async () => {
    const site = 'architecture-and-gardens.example.co.jp';
    const person = { ...PEOPLE.sato, mail: `sumi.hayakawa.interior-design@${site}`, url: site };
    let cut = 0;
    for (const style of stylesFor(person))
      for (const side of ['front', 'back'] as const) {
        const card = await make(person, { style, side });
        if (card.problems.length) continue;
        const [mail, [url]] = [lines(card, 'mail'), lines(card, 'url')];
        const isAbove = mail[0].box[3] < url.box[1];
        if (mail.length > 1) cut++;
        // whole, it comes first as always, or shares a row
        if (mail.length > 1 || isAbove)
          expect([style, side, isAbove]).toEqual([style, side, mail.length < 2]);
      }
    expect(cut).toBeGreaterThan(3);
  });

  test('a comma between title and department has a word space after it', async () => {
    const [title, dept] = ['Planner', 'Night School Office'];
    const long = (from: Shape, to: Shape) => (to.box[2] - from.box[0]) / from.size!;
    for (const style of ['yohaku', 'men', 'in', 'kado'] as const) {
      const set = async (person: Person) => make(person, { side: 'back', style });
      const card = await set({ name: 'Sumi Hayakawa', title, dept });
      // as wide as the same words in one line of the same type
      const [one] = lines(await set({ company: `${title}, ${dept}` }), 'company');
      expect(long(lines(card, 'title')[0], lines(card, 'dept')[0])).toBeCloseTo(long(one, one));
    }
  });

  test('numbers that share rows pair up from the first one on, and line up', async () => {
    const card = await make(PEOPLE.yamada, { ...front, style: 'dai' });
    const [tel, mobile, fax] = (['tel', 'mobile', 'fax'] as const).map((f) => lines(card, f));
    expect([tel, mobile, fax].map(([label]) => label.text)).toEqual(['T', 'M', 'F']);
    expect(mobile[1].box[3]).toBeCloseTo(tel[1].box[3]);
    expect(fax[1].box[3]).toBeGreaterThan(tel[1].box[3] + 3);
    expect(fax[1].box[0]).toBeCloseTo(tel[1].box[0]);
  });

  test.each<[StyleId, string, string[]]>([
    ['kado', 'María José Fernández de la Vega', ['María José', 'Fernández de la Vega']],
    [
      'in',
      'Jean Christophe de Montmorency Bouteville',
      ['Jean Christophe', 'de Montmorency Bouteville'],
    ],
    [
      'dai',
      '勅使河原 マリア・フェルナンダ・ゴンザレス',
      ['勅使河原', 'マリア・フェルナンダ・ゴンザレス'],
    ],
    ['tate', '山﨑 ヴィクトリア・アレクサンドラ', ['山﨑', 'ヴィクトリア・', 'アレクサンドラ']],
  ])('%s breaks a long name between its words', async (style, name, rows) => {
    const card = await make({ ...PEOPLE.yamada, name }, { ...front, style });
    expect(card.problems).toEqual([]);
    const set = lines(card, 'name');
    expect(set.map((s) => s.text)).toEqual(rows);
    expect(Math.min(...set.map((s) => s.size!))).toBeGreaterThanOrEqual(10.5);
  });

  test('type on yellow is black, and yellow is never used for type', async () => {
    for (const style of stylesFor(PEOPLE.sato)) {
      const card = await make(PEOPLE.sato, { ...front, style, ink: 'yama' });
      const type = card.shapes.filter((s) => s.text);
      expect(type.every((s) => s.ink.cmyk[3] >= 0.75)).toBe(true);
    }
    const card = await make(PEOPLE.sato, { ...front, style: 'men', ink: 'yama' });
    expect(card.shapes[0]).toMatchObject({ kind: 'solid', ink: INKS.yama });
  });

  test('white strokes on colour are 0.2 mm or more, brackets included', async () => {
    const shop = { ...PEOPLE.yamada, company: 'スーパー・マーケット「まるや」営業事業部' };
    for (const person of [PEOPLE.sato, shop, PEOPLE.hasegawa, named(RARE_NAMES.watanabe2)])
      for (const style of ['men', 'in'] as const)
        for (const side of ['front', 'back'] as const) {
          const card = await make(person, { style, side });
          for (const { outlines } of card.shapes.filter(isWhite))
            for (const outline of outlines)
              expect(thinnest(flatten(asSteps(outline)))).toBeGreaterThan(0.199);
        }
  });

  describe('white kanji with the finest strokes are set larger, and none fills in', () => {
    const fine = (card: Card) =>
      card.shapes
        .filter(isWhite)
        .flatMap(({ outlines, letters }) =>
          outlines.flatMap((o, i) => (isFiner(flatten(asSteps(o)), 0.17) ? [letters![i]] : []))
        );

    test('on a field of colour, where the name stays the largest', async () => {
      const person: Person = {
        ...{ company: '三鷹襲名堂株式会社', dept: '皮膚指導室', title: '露営主任' },
        ...{ name: '鷺沼 響', yomi: 'さぎぬま ひびき', addr: '東京都渋谷区神南0-0-0' },
        ...{ tel: '03-0000-0000', mail: 'saginuma@example.jp', url: 'example.jp' },
      };
      const rare = { ...person, company: '𠮷田襲名堂', dept: '𠮷野讀書室' }; // in Noto Sans, a finer face
      for (const some of [person, rare])
        for (const qr of [false, true]) {
          const card = await make(some, { ...front, style: 'men', qr });
          expect([card.problems, fine(card)]).toEqual([[], []]);
          const size = (field: Field) => lines(card, field)[0].size!;
          expect(size('company')).toBeGreaterThan(10);
          expect(size('name')).toBeGreaterThanOrEqual(17);
          expect(size('yomi')).toBe(8.75); // kana are thick enough
        }
      // black type on yellow has no such trouble
      const card = await make(person, { ...front, style: 'men', ink: 'yama' });
      expect(lines(card, 'company')[0].size).toBe(8.75);
    });

    test('on a seal, whatever the number of letters', async () => {
      for (const family of [
        '鷹',
        '鷲尾',
        '鬮目',
        '曇華院',
        '饗場',
        '鷹羽根',
        '優鉢羅',
        '鷹取露木',
        '東鷹羽露木',
      ])
        for (const side of ['front', 'back'] as const) {
          const person = { name: `${family} 澄`, roma: 'Sumi Example' };
          const card = await make(person, { style: 'in', side });
          expect([family, card.problems, fine(card)]).toEqual([family, [], []]);
          const seal = card.shapes.filter((s) => s.kind === 'seal' && s.text);
          expect(seal.map((s) => s.text).join('')).toBe(family);
          // and all of it stays on the seal
          const [tile] = card.shapes.filter((s) => s.kind === 'seal' && !s.text);
          for (const { box } of seal) {
            expect(Math.min(box[0] - tile.box[0], tile.box[2] - box[2])).toBeGreaterThan(0.7);
            expect(Math.min(box[1] - tile.box[1], tile.box[3] - box[3])).toBeGreaterThan(0.5);
          }
        }
    });
  });

  test('the seal carries the family name, or initials', async () => {
    const seal = async (name: string) => {
      const card = await make({ name }, { ...front, style: 'in' });
      return card.shapes.flatMap((s) => (s.kind === 'seal' && s.text ? [s.text] : [])).join('');
    };
    expect(await seal('佐藤 健一')).toBe('佐藤');
    expect(await seal('勅使河原 真由美')).toBe('勅使河原');
    expect(await seal('佐藤健一')).toBe('佐藤健一'); // where the family name ends can't be known
    expect(await seal('María José Fernández')).toBe('MF');
    expect(await seal('辻\u{E0100} 葵')).toBe('辻\u{E0100}');
  });
});

describe('the QR code', () => {
  const person: Person = { name: '佐藤 健一', roma: 'Kenichi Sato', tel: '03-0000-0000 (内線 12)' };

  test('the website if there is one, else a contact in the language of the side', () => {
    expect(qrText({ ...person, url: 'example.com' }, 'front')).toBe('https://example.com');
    expect(qrText({ ...person, url: 'http://example.com/a' }, 'back')).toBe('http://example.com/a');
    expect(qrText(person, 'front')).toBe('MECARD:N:佐藤 健一;TEL:+81300000000,12;;');
    expect(qrText(person, 'back')).toBe('MECARD:N:Kenichi Sato;TEL:+81300000000,12;;');
  });

  test('it says what its side says: rewritten lines count, a cleared one is gone', () => {
    const site: Person = { ...person, url: 'https://example.com' };
    expect(qrText(site, 'front', { url: 'example.jp/a' })).toBe('https://example.jp/a');
    expect(qrText({ url: 'http://example.com' }, 'front', { url: 'example.jp' })).toBe(
      'http://example.jp'
    );
    expect(qrText(site, 'front', { url: '', tel: '06-0000-0000' })).toBe(
      'MECARD:N:佐藤 健一;TEL:+81600000000;;'
    );
    expect(qrText(person, 'back', { name: 'Ken Sato' })).toBe(
      'MECARD:N:Ken Sato;TEL:+81300000000,12;;'
    );
  });

  test('its text is as tidy as the card’s, and a line left out for room stays in it', async () => {
    const pasted: Person = {
      name: '\u2F2D\u2F65\u3000太郎\u200B',
      mail: ' m@example.com ',
      url: ' ',
    };
    const options = { ...front, style: 'men', qr: true } as const;
    const code = async (who: Person, more = {}) =>
      (await make(who, { ...options, ...more })).shapes.find((s) => s.kind === 'qr')?.text;
    expect(await code(pasted)).toBe('MECARD:N:山田 太郎;EMAIL:m@example.com;;');
    expect(await code(PEOPLE.sato, { hide: ['url'] })).toBe('https://example.co.jp');
    expect(await code(PEOPLE.sato, { edits: { url: 'example.jp ' } })).toBe('https://example.jp');
    expect(await code(PEOPLE.sato, { edits: { url: undefined } })).toBe('https://example.co.jp');
  });

  test('one space is enough between two words of a name', () => {
    const said = 'MECARD:N:Katherine J. Morrow PE;EMAIL:k@example.com;;';
    for (const name of ['Katherine J. Morrow, PE', ' Katherine J.  Morrow\u3000 PE '])
      expect(qrText({ name, mail: 'k@example.com' }, 'front')).toBe(said);
  });

  test('signs with a meaning in the format are escaped', () => {
    expect(qrText({ name: 'A;B:C\\D', mail: 'a@example.com' }, 'front')).toBe(
      'MECARD:N:A\\;B\\:C\\\\D;EMAIL:a@example.com;;'
    );
  });

  test('a stronger code gives way to a coarser one, down to 0.3 mm a square', () => {
    const size = (length: number) => makeQr('a'.repeat(length))?.modules;
    expect([size(14), size(26), size(106)]).toEqual([21, 25, 41]); // level M
    expect(size(134)).toBe(41); // level L holds more in the same squares
    expect(size(135)).toBeUndefined();
    expect(13 / MAX_MODULES).toBeGreaterThanOrEqual(0.3);
  });
});

describe('on the screen', () => {
  test('each line is a group with its field’s name, and holds outlines only', async () => {
    const svg = cardSvg(await make(PEOPLE.yamada, { ...front, style: 'yohaku' }));
    const fields = [...svg.matchAll(/data-f="(\w+)"/g)].map(([, f]) => f);
    expect(new Set(fields)).toEqual(
      new Set('company dept title name yomi addr tel mobile fax mail url'.split(' '))
    );
    expect(svg).toMatch(/^<svg [^>]*width="91mm" height="55mm" viewBox="0 0 91 55">/);
    expect(svg).not.toMatch(/<text|<image|<use|font|href|山田|example/);
  });

  test('with the part that is cut off', async () => {
    const card = await make(PEOPLE.sato, { ...front, style: 'tate' });
    expect(cardSvg(card, { bleed: true })).toContain('viewBox="-3 -3 61 97"');
  });
});
