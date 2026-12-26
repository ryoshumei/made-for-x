/**
 * (株)ヤマキ商会　佐藤: a family name alone on the line of a company, as most
 * people sign in Japan. While nobody else is named, the last piece of such a
 * line is somebody before it is a part of the company, and so is the first one.
 * What nobody can tell apart is a question with both readings as answers, and
 * nothing of it is ever lost without a word.
 */
import { answer, EMPTY, resolve, retype } from '../draft';
import { onlyWhole } from '../proofs/pasted';
import { readSignature, type Answers } from '../signature';
import type { Person } from '../types';

const read = (text: string, answers?: Answers) => onlyWhole(text, readSignature(text, answers));
const BELOW = '\n〒150-0041 東京都渋谷区神南0-0-0\nTEL 03-0000-0000';
/** Only the lines that hold words. */
const wordsOf = ({ company, name, title, dept }: Person) => ({ company, name, title, dept });
const words = (person: Person) => wordsOf({ ...person });
const flat = (text = '') => text.normalize('NFKC').replace(/\s+/g, ' ');

// ---- a name that somebody knows

const FIRMS = [
  ...['(株)ヤマキ商会', '（株）ヤマキ商会', '㈱ヤマキ商会', 'ヤマキ商会(株)', 'ヤマキ商会㈱'],
  ...['株式会社 ヤマキ商会', 'ヤマキ商会 株式会社', '株式会社ヤマキ商会', 'ヤマキ商会株式会社'],
  ...['(有)ヤマキ商会', '㈲ヤマキ商会', '有限会社 ヤマキ商会', '合同会社 ヤマキ商会'],
  ...['NPO法人 はなまる', '医療法人 青葉会', '(一社)ヤマキ会', '株式会社 GREEN LEAF'],
  ...['株式会社 オオゾラ 工房', '株式会社 東京 みほん', 'ヤマキ商会', 'みほん製菓'],
  ...['カフェ ひなた', '鮨 なか川', 'サイクルショップ カワセ', 'KODAMA COFFEE'],
  // the last word is what they do, and nobody's first name
  ...['株式会社 青葉 サービス', '㈱みほん フーズ'],
];
/** Usual ones, rare ones, and some that are a place or a word as well. */
const NAMES = ['佐藤', '長谷川', '小鳥遊', '勅使河原', '藤本', '三浦'];
const PLACES = ['千葉', '石川', '大和', '若葉', '森', '泉'];

describe.each(FIRMS)('%s and a family name', (firm) => {
  const company = flat(firm);
  const of = (line: string, mail = '') => read(`${line}${BELOW}${mail}`);
  test.each(NAMES)('%s stands behind it, or in front', (name) => {
    for (const gap of [' ', '　', '  '])
      for (const line of [`${firm}${gap}${name}`, `${name}${gap}${firm}`])
        for (const mail of ['', '\ninfo@example.jp']) {
          const { person, asks, rest } = of(line, mail);
          expect([line, flat(person.company), person.name]).toEqual([line, company, name]);
          expect([asks, rest]).toEqual([[], []]);
        }
  });
  test.each(NAMES)('%s stands beside it with a sign between them', (name) => {
    const lines = [
      `${firm}／${name}`,
      `${firm}/${name}`,
      `${firm}（${name}）`,
      `${firm} (${name})`,
    ];
    // 佐藤＠KODAMA may as well be an account
    const signs = /^[A-Z]/.test(firm) ? ['／'] : ['／', '/', '＠', '@'];
    for (const line of [...lines, ...signs.map((sign) => name + sign + firm)]) {
      const { person, asks, rest } = of(line);
      expect([line, flat(person.company), person.name]).toEqual([line, company, name]);
      expect([asks, rest]).toEqual([[], []]);
    }
  });
  test.each(NAMES)('%s signs a letter', (name) => {
    for (const line of [`${firm}　${name}　拝`, `${firm}　${name} 拝`]) {
      const { person, asks, rest } = of(line);
      expect([line, flat(person.company), person.name]).toEqual([line, company, name]);
      expect([asks, rest.map(({ text }) => text)]).toEqual([[], ['拝']]);
    }
  });
  test.each(NAMES)('%s has a title behind it', (name) => {
    for (const line of [`${firm} ${name}部長`, `${firm}　${name}部長`, `${firm}　${name} 部長`]) {
      const { person, asks, rest } = of(line);
      expect([line, flat(person.company), person.name, person.title]).toEqual([
        ...[line, company, name, '部長'],
      ]);
      expect([asks, rest]).toEqual([[], []]);
    }
  });
  test.each([...PLACES, '東風谷'])('%s: it is the name, or the page asks', (name) => {
    const signed = [
      `${firm}／${name}`,
      `${firm}・${name}`,
      `${firm}（${name}）`,
      `${name}／${firm}`,
    ];
    for (const line of [`${firm} ${name}`, `${firm}　${name}`, `${name}　${firm}`, ...signed]) {
      const text = `${line}${BELOW}`;
      const draft = retype(EMPTY, text);
      const { person, asks } = resolve(draft);
      const isRight = (one: Person) => flat(one.company) === company && one.name === name;
      const lead = asks.some((ask) =>
        ask.options.some((option) => isRight(resolve(answer(draft, ask, option)).person))
      );
      expect([line, isRight(person) || lead]).toEqual([line, true]);
    }
  });
});

test('the name is somebody, whatever else a form or a kana makes of the line', () => {
  for (const [line, company, name] of [
    // the firm ends like a verb, and the line is no sentence for that
    ['石田 株式会社はなまる', '株式会社はなまる', '石田'],
    // 松月堂 is the shop of somebody, and nobody's family
    ['松月堂 佐藤', '松月堂', '佐藤'],
    ['佐藤　松月堂', '松月堂', '佐藤'],
    ['松月堂 林彩花', '松月堂', '林彩花'],
    ['松月堂 佐藤 健一', '松月堂', '佐藤 健一'],
    ['株式会社　ヤマキ商会 佐藤', '株式会社 ヤマキ商会', '佐藤'],
    ['株式会社　ヤマキ商会　佐藤', '株式会社 ヤマキ商会', '佐藤'],
    ['佐藤　株式会社　ヤマキ商会', '株式会社 ヤマキ商会', '佐藤'],
    ['佐藤  株式会社　ヤマキ商会', '株式会社 ヤマキ商会', '佐藤'],
    // nobody is called 工房, and what the form stands nearer to is the firm
    ['松田 株式会社 青葉 工房', '株式会社 青葉 工房', '松田'],
    ['松田 株式会社 東京 みほん', '株式会社 東京 みほん', '松田'],
    ['青葉 株式会社　高木', '青葉 株式会社', '高木'],
    ['青葉　株式会社 高木', '株式会社 高木', '青葉'],
    // the last two words are the name, whether a list knows the first of them
    ['(株)ヤマキ商会　東風谷 早苗', '(株)ヤマキ商会', '東風谷 早苗'],
    ['カフェ ひなた 佐藤 花子', 'カフェ ひなた', '佐藤 花子'],
  ]) {
    const { person } = read(`${line}${BELOW}`);
    expect([line, person.company, person.name]).toEqual([line, company, name]);
  }
});

/** The last word of the firm, or somebody's first name? A gap says it, and then nobody has to. */
test.each([
  ...[
    '株式会社 青葉 ソレイユ',
    '株式会社青葉 ソレイユ',
    '(株) みほん ひなた',
    '有限会社大空 ライン',
  ],
  ...['株式会社 東京 ビル サービス', '株式会社山田 センター', '(株)みほん エコ', '㈱東京 はり'],
  ...['COFFEE STAND ひなた', '株式会社 GREEN LEAF カフェ'],
])('%s: the widest gap is where somebody begins', (firm) => {
  for (const name of [...NAMES, ...PLACES])
    for (const gap of ['　', '  ']) {
      const line = firm + gap + name;
      const { person, asks, rest } = read(`${line}${BELOW}`);
      expect([line, flat(person.company), person.name]).toEqual([line, flat(firm), name]);
      expect([asks, rest]).toEqual([[], []]);
    }
});
test('a gap says it in front of the firm as well', () => {
  for (const [line, company, name] of [
    ['平野　青葉 精密 電工株式会社', '青葉 精密 電工株式会社', '平野'],
    ['酒井　五十嵐 フーズ(有)', '五十嵐 フーズ(有)', '酒井'],
    ['平野 青葉　精密 電工株式会社', '精密 電工株式会社', '平野 青葉'],
    ['佐藤　株式会社青葉 クリニック', '株式会社青葉 クリニック', '佐藤'],
    ['佐藤 株式会社青葉 クリニック', '株式会社青葉 クリニック', '佐藤'],
    // a first name no list has: nothing of a firm stands in front of its form
    ['服部 故里庵 一般社団法人 みほん協会', '一般社団法人 みほん協会', '服部 故里庵'],
    ['服部 故里庵　一般社団法人　みほん協会', '一般社団法人 みほん協会', '服部 故里庵'],
    ['服部 故里庵 みほん 精機株式会社', 'みほん 精機株式会社', '服部 故里庵'],
  ]) {
    const { person, asks } = read(`${line}${BELOW}`);
    expect([line, person.company, person.name, asks]).toEqual([line, company, name, []]);
  }
});
test('names from abroad stay whole, wherever the gap is', () => {
  for (const name of [
    'マイケル 佐藤',
    'マリア 佐藤',
    'ジャネット 森',
    'ブラウン 恵',
    'スミス 美里',
  ])
    for (const firm of ['(株)ヤマキ商会', '株式会社 みほん', 'みほん株式会社'])
      for (const line of [
        `${firm} ${name}`,
        `${firm}　${name}`,
        `${firm} ${name.replace(' ', '　')}`,
      ]) {
        const { person, asks } = read(`${line}${BELOW}`);
        expect([line, person.company, person.name, asks]).toEqual([line, firm, name, []]);
      }
});

test('珈琲店 ひなた　佐藤: no department of a firm nobody names, but a shop called ひなた', () => {
  for (const shop of ['珈琲店 ひなた', '美容室 ソレイユ', 'デザイン室 あまね', 'STUDIO みなと'])
    for (const gap of [' ', '　', '\n']) {
      const line = `${shop}${gap}佐藤`;
      const { person, asks } = read(`${line}${BELOW}`);
      expect([line, words(person), asks]).toEqual([
        line,
        words({ company: shop, name: '佐藤' }),
        [],
      ]);
    }
  for (const [text, person] of [
    ['デザイン室 佐藤 健一', { dept: 'デザイン室', name: '佐藤 健一' }],
    ['美容室 マイケル 佐藤', { dept: '美容室', name: 'マイケル 佐藤' }],
    ['営業部 ひなた 佐藤', { dept: '営業部', name: 'ひなた 佐藤' }],
    [
      'みほん株式会社\nデザイン室 ひなた 佐藤',
      { company: 'みほん株式会社', dept: 'デザイン室', name: 'ひなた 佐藤' },
    ],
  ] as [string, Person][])
    expect([text, words(read(`${text}${BELOW}`).person)]).toEqual([text, words(person)]);
});

test('an artist is called like a shop, and some families are as well', () => {
  for (const [firm, name] of [
    ...[
      ['(株)ミライ', '平井 石庵'],
      ['劇団みどり', '北村 健堂'],
      ['はしもと醤油醸造元', '飯田 息軒'],
    ],
    ...[
      ['(株)銀河　東日本営業本部', '服部 故里庵'],
      ['東洋(株)', '原田 一碧楼'],
      ['ミライ合同会社', '神谷 淇園'],
    ],
    ...[
      ['みほん銀行 本店営業部', '辻堂 新'],
      ['オオゾラデザイン', '舎利寺 庄八'],
      ['(株)協和', '高山 柏軒'],
    ],
    ...[
      ['山本デザイン事務所', '辻 大学'],
      ['みほん工業株式会社', '上田 米'],
      ['東洋(株)', '宮田 芹舎'],
    ],
  ])
    for (const text of [`${firm}\n${name}${BELOW}`, `${firm}\n理事 ${name}${BELOW}`]) {
      const { person, asks, rest } = read(text);
      expect([text, person.name, asks, rest]).toEqual([text, name, [], []]);
    }
  expect(read(`書道家\n平井 石庵${BELOW}`)).toMatchObject({
    person: { name: '平井 石庵' },
    asks: [],
  });
  expect(read(`みどり玩具\nながの 鋭利庵${BELOW}`).person.name).toBe('ながの 鋭利庵');
});

test('a spelling or a reading below it is the same person', () => {
  for (const more of ['Kenichi Sato', 'さとう', 'Sato']) {
    const { person } = read(`(株)ヤマキ商会　佐藤\n${more}${BELOW}`);
    expect([more, person.company, person.name]).toEqual([more, '(株)ヤマキ商会', '佐藤']);
  }
});

test('whoever is only quoted below is another one', () => {
  const text = `(株)ヤマキ商会　佐藤${BELOW}\n\n2026年12月1日(火) 10:00 鈴木 一郎 <suzuki@example.com>:\n> お世話になっております。\n> みほん商事株式会社\n> 鈴木 一郎\n> TEL 06-0000-0000`;
  const { person } = read(text);
  expect(person).toMatchObject({ company: '(株)ヤマキ商会', name: '佐藤' });
});

test('佐藤部長 on the line of the firm, or right below it', () => {
  for (const [text, title] of [
    [`(株)ヤマキ商会 佐藤部長${BELOW}`, '部長'],
    [`(株)ヤマキ商会\n佐藤部長${BELOW}`, '部長'],
    [`株式会社ヤマキ商会　宮崎課長${BELOW}`, '課長'],
    [`(株)ヤマキ商会　営業部　佐藤係長${BELOW}`, '係長'],
    [`(株)ヤマキ商会　佐藤店長${BELOW}`, '店長'],
    // 藤本, and not 藤 who is the 本部長
    [`(株)ヤマキ商会　藤本部長${BELOW}`, '部長'],
  ]) {
    const { person, rest } = read(text);
    const name = /宮崎|藤本/.exec(text)?.[0] ?? '佐藤';
    expect([text, person.name, person.title]).toEqual([text, name, title]);
    expect(person.company).toMatch(/ヤマキ商会$/);
    expect(rest).toEqual([]);
  }
  // a firm in Latin letters ends where they end, and is no part of the title
  for (const [line, company] of [
    ['KODAMA COFFEE　佐藤部長', 'KODAMA COFFEE'],
    ['株式会社 GREEN LEAF 東風谷部長', '株式会社 GREEN LEAF'],
  ])
    expect([line, read(`${line}${BELOW}`).person.company]).toEqual([line, company]);
  // but above a letter it is somebody the letter is for
  const letter = `株式会社みほん 鈴木部長\nいつもお世話になっております。\n\n(株)ヤマキ商会${BELOW}`;
  expect(read(letter).person.name).toBeUndefined();
});

// ---- what nobody can tell apart

/** Both answers, and what the card says with each of them. The first one shown is the one it says by itself. */
type Doubt = [line: string, [piece: string, two: Person], [whole: string, one: Person]];
const AS_ONE: Doubt[] = [
  // a shop is called like a family, and somebody works at a shop
  ['鮨 中川', ['鮨', { company: '鮨', name: '中川' }], ['鮨 中川', { company: '鮨 中川' }]],
  [
    'カフェ ひなた',
    ['カフェ', { company: 'カフェ', name: 'ひなた' }],
    ['カフェ ひなた', { company: 'カフェ ひなた' }],
  ],
  // a word that is a given name, a family in kana, and one no list has
  [
    '(株)ヤマキ商会　ひなた',
    ['(株)ヤマキ商会', { company: '(株)ヤマキ商会', name: 'ひなた' }],
    ['(株)ヤマキ商会 ひなた', { company: '(株)ヤマキ商会 ひなた' }],
  ],
  [
    '(株)ヤマキ商会　さとう',
    ['(株)ヤマキ商会', { company: '(株)ヤマキ商会', name: 'さとう' }],
    ['(株)ヤマキ商会 さとう', { company: '(株)ヤマキ商会 さとう' }],
  ],
  [
    '株式会社 ヤマキ商会 東風谷',
    ['株式会社 ヤマキ商会', { company: '株式会社 ヤマキ商会', name: '東風谷' }],
    ['株式会社 ヤマキ商会 東風谷', { company: '株式会社 ヤマキ商会 東風谷' }],
  ],
  // the same in front of it, and a place
  [
    '東風谷 カフェ ひなた',
    ['カフェ ひなた', { company: 'カフェ ひなた', name: '東風谷' }],
    ['東風谷 カフェ ひなた', { company: '東風谷 カフェ ひなた' }],
  ],
  [
    '石川 みほん工業 株式会社',
    ['みほん工業 株式会社', { company: 'みほん工業 株式会社', name: '石川' }],
    ['石川 みほん工業 株式会社', { company: '石川 みほん工業 株式会社' }],
  ],
  // two families can be one firm, and brackets can hold a place
  [
    '(株)木村・佐藤',
    ['(株)木村', { company: '(株)木村', name: '佐藤' }],
    ['(株)木村・佐藤', { company: '(株)木村・佐藤' }],
  ],
  [
    '(株)ヤマキ商会（千葉）',
    ['(株)ヤマキ商会', { company: '(株)ヤマキ商会', name: '千葉' }],
    ['(株)ヤマキ商会（千葉）', { company: '(株)ヤマキ商会（千葉）' }],
  ],
  // and a rank with somebody no list has in front of it
  [
    '株式会社ヤマキ商会　東風谷部長',
    ['部長', { company: '株式会社ヤマキ商会', name: '東風谷', title: '部長' }],
    ['東風谷部長', { company: '株式会社ヤマキ商会', title: '東風谷部長' }],
  ],
  [
    '株式会社ヤマキ商会　東風谷 部長',
    ['部長', { company: '株式会社ヤマキ商会', name: '東風谷', title: '部長' }],
    ['東風谷 部長', { company: '株式会社ヤマキ商会', title: '東風谷 部長' }],
  ],
];
const AS_TWO: Doubt[] = [
  // a firm with a name of its own: the one in Chiba, or somebody there
  [
    'KODAMA COFFEE 千葉',
    ['KODAMA COFFEE', { company: 'KODAMA COFFEE', name: '千葉' }],
    ['KODAMA COFFEE 千葉', { company: 'KODAMA COFFEE 千葉' }],
  ],
  [
    '株式会社 ヤマキ商会 大和',
    ['株式会社 ヤマキ商会', { company: '株式会社 ヤマキ商会', name: '大和' }],
    ['株式会社 ヤマキ商会 大和', { company: '株式会社 ヤマキ商会 大和' }],
  ],
  [
    'カフェ ひなた・佐藤',
    ['カフェ ひなた', { company: 'カフェ ひなた', name: '佐藤' }],
    ['カフェ ひなた・佐藤', { company: 'カフェ ひなた・佐藤' }],
  ],
  // the form closes the name behind it, and nothing says where it begins
  [
    '山田 オオゾラ 株式会社',
    ['オオゾラ 株式会社', { company: 'オオゾラ 株式会社', name: '山田' }],
    ['山田 オオゾラ 株式会社', { company: '山田 オオゾラ 株式会社' }],
  ],
  // the form stands nearer to the name than to the firm
  [
    '佐藤 株式会社　ヤマキ商会',
    ['株式会社 ヤマキ商会', { company: '株式会社 ヤマキ商会', name: '佐藤' }],
    ['佐藤 株式会社 ヤマキ商会', { company: '佐藤 株式会社 ヤマキ商会' }],
  ],
];

describe.each([
  ...AS_ONE.map(([line, two, one]) => ({ line, two, one, shown: one })),
  ...AS_TWO.map(([line, two, one]) => ({ line, two, one, shown: two })),
])('$line is a question', ({ line, two, one, shown: [shown, card] }) => {
  const text = `${line}${BELOW}`;
  const ask = {
    ...{ kind: 'whole', about: one[0], line: two[1].title ? 'title' : 'company' },
    options: [two[0], one[0]],
  };
  test('with both readings as answers', () => {
    const { person, asks } = read(text);
    expect(words(person)).toEqual(words(card));
    expect(asks).toEqual([{ ...ask, chosen: shown, isAnswered: false }]);
  });
  test('and one can go back from either of them', () => {
    let draft = retype(EMPTY, text);
    for (const [option, said] of [two, one, two]) {
      draft = answer(draft, resolve(draft).asks[0], option);
      const { person, asks, rest } = resolve(draft);
      expect(words(person)).toEqual(words(said));
      expect(asks).toEqual([{ ...ask, chosen: option, isAnswered: true }]);
      expect(rest).toEqual([]);
    }
  });
});

test('青葉 株式会社 高木: the form can belong to either of them', () => {
  const text = `青葉 株式会社 高木${BELOW}`;
  const [ask, ...more] = read(text).asks;
  expect(more).toEqual([]);
  expect(ask).toMatchObject({ kind: 'whole', about: '青葉 株式会社 高木', isAnswered: false });
  expect(ask.options).toEqual(['青葉 株式会社', '株式会社 高木']);
  let draft = retype(EMPTY, text);
  for (const [option, name] of [
    ['青葉 株式会社', '高木'],
    ['株式会社 高木', '青葉'],
    ['青葉 株式会社', '高木'],
  ]) {
    draft = answer(draft, resolve(draft).asks[0], option);
    const { person, asks } = resolve(draft);
    expect(words(person)).toEqual(words({ company: option, name }));
    expect(asks).toMatchObject([{ options: ask.options, chosen: option, isAnswered: true }]);
  }
  // a wider gap says it
  for (const [line, name] of [
    ['青葉 株式会社　高木', '高木'],
    ['青葉　株式会社 高木', '青葉'],
  ]) {
    const { person, asks } = read(`${line}${BELOW}`);
    expect([line, person.name, asks]).toEqual([line, name, []]);
  }
});

test('株式会社 みほん ソレイユ 佐藤: the word between them can belong to either', () => {
  for (const [line, shown] of [
    ['株式会社 みほん ソレイユ 佐藤', '佐藤'],
    ['株式会社 みほん　ソレイユ 佐藤', 'ソレイユ 佐藤'],
    ['株式会社みほん さくら 佐藤', '佐藤'],
    ['株式会社みほん　さくら 佐藤', 'さくら 佐藤'],
  ]) {
    const [firm, word] = [line.split(/[ 　](?=ソレ|さく)/)[0], /ソレイユ|さくら/.exec(line)![0]];
    let draft = retype(EMPTY, `${line}${BELOW}`);
    const { person, asks } = resolve(draft);
    expect([line, person.name, asks.length]).toEqual([line, shown, 1]);
    expect([...asks[0].options].sort()).toEqual([firm, `${firm} ${word}`]);
    for (const [company, name] of [
      [firm, `${word} 佐藤`],
      [`${firm} ${word}`, '佐藤'],
      [firm, `${word} 佐藤`],
    ]) {
      draft = answer(draft, resolve(draft).asks[0], company);
      const now = resolve(draft);
      expect(words(now.person)).toEqual(words({ company, name }));
      expect(now.asks).toMatchObject([{ options: asks[0].options, chosen: company }]);
    }
  }
});

// ---- and nothing pays for it

const WHOLE = [
  // two or three words, and none of them is somebody
  ...['株式会社 ヤマキ 商会', '(株)オオゾラ ホールディングス', '青葉 本店 株式会社'],
  ...['株式会社 東京 みほん', '株式会社 みほん こもれび', 'みほん 工房 株式会社'],
  ...['株式会社 石川 研究所', 'NPO法人 まちの図書室', '医療法人 みほん会 青葉クリニック'],
  ...['カフェ こもれび', '喫茶 月あかり', '鮨 一休', '居酒屋 琥珀', '整体院 楽', 'スナック 薫'],
  ...['美容室 ルフラン', 'カフェ 小さな 森', '喫茶 山の 泉', 'パン工房 木の実', '花屋 青空'],
  // nobody is called only 株式会社, and a form closes the whole of a name
  ...['株式会社 佐藤', '佐藤 株式会社', '（株）中川', 'NPO法人 ひなた', '有限会社 青葉'],
  ...['佐藤 製菓 株式会社', '山田 工房 株式会社', '株式会社 佐藤 商会', '株式会社 山田 健一'],
  // Latin letters hold no family name of this kind
  ...['株式会社 GREEN LEAF HOUSE', 'KODAMA COFFEE ROASTERS'],
  // and a sign can be a part of the name
  ...['木村・佐藤法律事務所', '佐藤・森法律事務所', '(株)佐藤・鈴木設計', '鮨・中川'],
  ...['カフェ・ひなた', '株式会社 ベルモント・ホテル', 'レストラン みほん・別館'],
  ...['(株)ヤマキ商会（東京）', '株式会社みほん（佐藤グループ）', '株式会社 サンプル・システム'],
];
test.each(WHOLE)('%s is all of the name, and no question', (firm) => {
  for (const text of [`${firm}${BELOW}`, `${firm}${BELOW}\ninfo@example.jp`]) {
    const { person, asks, rest } = read(text);
    const company = flat(person.company);
    expect(words({ ...person, company })).toEqual(words({ company: flat(firm) }));
    expect([asks, rest]).toEqual([[], []]);
  }
});

test.each([
  ...[
    '(株)みほん　青葉',
    '株式会社 みほん 佐藤',
    '鮨 中川',
    'カフェ ひなた',
    '石川 みほん工業 株式会社',
  ],
  ...['KODAMA COFFEE 千葉', '(株)ヤマキ商会　東風谷', '青葉 株式会社 高木'],
  ...['(株)ヤマキ商会／佐藤', '(株)ヤマキ商会（佐藤）', '(株)木村・佐藤'],
])('with somebody else on the card %s stays what it was', (firm) => {
  for (const who of ['浅見 遥', '代表 浅見 遥', 'Haruka Asami']) {
    const { person, asks } = read(`${firm}\n${who}${BELOW}`);
    expect([person.name ?? person.roma, asks.filter((ask) => !ask.isAnswered).length]).toEqual([
      ...[who.replace('代表 ', ''), firm === '青葉 株式会社 高木' ? 1 : 0],
    ]);
  }
});
test('and so it does beside a name no list has', () => {
  const { person } = read(`株式会社 みほん 青葉\n東風谷${BELOW}`);
  expect(person.company).toBe('株式会社 みほん 青葉');
});
