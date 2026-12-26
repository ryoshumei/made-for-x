/**
 * What stands together stays together: the name of a firm in every way it is
 * written, a name signed above its fuller one, an office and its place, a
 * notice of an event. And the rule for everything no list knows: what came
 * apart is a question, with both as answers.
 */
import { answer, EMPTY, change, resolve, type Draft } from '../draft';
import { onlyWhole } from '../proofs/pasted';
import { readSignature, type Answers, type Choice } from '../signature';
import type { Person } from '../types';

const read = (text: string, answers?: Answers) => onlyWhole(text, readSignature(text, answers));
const listed = (text: string) => read(text).rest.map((piece) => piece.text);
const asked = (text: string, kind: Choice['kind'] = 'whole') =>
  read(text).asks.filter((ask) => ask.kind === kind);
const BELOW = '\n浅見 遥\nTEL 03-0000-0000\nasami@example.jp';

// ---- the name of a firm

const LATIN = [
  ...['BLUE RIVER DESIGN', 'North Pole Travel', 'KYOTO FUTURE LAB', 'Lemon Tree Partners'],
  ...['OSAKA MARINE SERVICE', 'Little Bird Music School', 'HOKKAIDO SNOW PLANNING', 'OPEN SKY'],
  ...['THE GARDEN HOTEL', 'Silver Moon Consulting', 'NAGOYA ART AND CRAFT', 'STUDIO 27'],
];
const JAPANESE = [
  ...[
    '東京 ミライ',
    '北海道 デイリー',
    'ミライ ホールディングス',
    'そらいろ グループ',
    '大阪 あおば',
  ],
  ...['アオバ システムズ', 'みずたま ロジスティクス', '九州 テクノ'],
];
const SPELLINGS: ((name: string) => string)[] = [
  ...[(name: string) => `株式会社 ${name}`, (name: string) => `株式会社${name}`],
  ...[(name: string) => `${name} 株式会社`, (name: string) => `${name}株式会社`],
  ...[(name: string) => `（株）${name}`, (name: string) => `合同会社　${name}`],
];

describe('a legal form says where the name begins or ends', () => {
  test.each([...LATIN, ...JAPANESE])('%s', (name) => {
    for (const write of SPELLINGS) {
      const firm = write(name);
      const said = firm.replace('　', ' ');
      for (const text of [`${firm}${BELOW}`, `${firm}\n営業部 課長${BELOW}`]) {
        const { person, asks, rest } = read(text);
        expect(person.company).toBe(said);
        expect([asks, rest]).toEqual([[], []]);
      }
      // and a department on the same line is none of its name
      const { person, asks } = read(`${firm} 営業部${BELOW}`);
      expect(person).toMatchObject({ company: said, dept: '営業部' });
      expect(asks).toEqual([]);
    }
  });

  test.each([
    ['株式会社Mihon Sales Manager', { company: '株式会社Mihon', title: 'Sales Manager' }],
    ['株式会社 天音 経営企画部 広報グループ', { dept: '経営企画部 広報グループ' }],
    ['独立行政法人 みほん研究センター', { company: '独立行政法人 みほん研究センター' }],
    ['酒蔵 白根山　（株）みほん酒店', { company: '酒蔵 白根山 （株）みほん酒店' }],
    ['東洋産業（株）　健康福祉部', { company: '東洋産業（株）', dept: '健康福祉部' }],
    ['有限責任 みほん監査法人', { company: '有限責任 みほん監査法人' }],
  ])('%s', (line, person) => {
    expect(read(`${line}${BELOW}`).person).toMatchObject(person);
    expect(listed(`${line}${BELOW}`)).toEqual([]);
  });

  // nobody is called only 株式会社: the form belongs to the name it stands nearest to
  const GAPS = ['', ' ', '　', '  ', '　　', '\t'];
  const NAMES = [
    ...['白浜酒造店', '技術サービス', '総合管理', 'さくら', '中央開発', '山田商店'],
    ...['まちの窓口', '暮らしの相談室', '川をきれいにする会'],
  ];
  test.each(NAMES)('%s, however wide the gap between them is', (name) => {
    const solid = (text = '') => text.replace(/\s/g, '');
    for (const gap of GAPS)
      for (const form of ['株式会社', '（株）', '㈲', 'NPO法人']) {
        const firms = [
          `${form}${gap}${name}`,
          ...(form.endsWith('法人') ? [] : [`${name}${gap}${form}`]),
        ];
        for (const firm of firms) {
          const { person, asks, rest } = read(`${firm}\n代表 浅見 遥\nTEL 03-0000-0000`);
          expect(solid(person.company)).toBe(solid(firm).replace('㈲', '(有)'));
          expect(person).toMatchObject({ title: '代表', name: '浅見 遥' });
          expect(person.dept).toBeUndefined();
          expect([asks, rest]).toEqual([[], []]);
        }
      }
  });
  test.each<[line: string, person: Person]>([
    // two names on one line: the form goes with the nearer one
    ['白根山　㈱みほん酒店', { company: '白根山 (株)みほん酒店' }],
    ['白根山　株式会社 みほん酒店', { company: '白根山 株式会社 みほん酒店' }],
    ['みほん酒店（株）　白根山', { company: 'みほん酒店（株） 白根山' }],
    // and with no department, however near that is
    ['みほん　株式会社 営業部', { company: 'みほん 株式会社', dept: '営業部' }],
    ['みほん  株式会社  営業部', { company: 'みほん 株式会社', dept: '営業部' }],
    ['MIHON  株式会社  営業部', { company: 'MIHON 株式会社', dept: '営業部' }],
    ['（株）　みほん　　営業部', { company: '（株） みほん', dept: '営業部' }],
    [
      '特定非営利活動法人　川をきれいにする会　事務局長',
      { company: '特定非営利活動法人 川をきれいにする会', title: '事務局長' },
    ],
  ])('%s', (line, person) => {
    const all = read(`${line}${BELOW}`);
    expect(all.person).toMatchObject({ name: '浅見 遥', ...person });
    expect([all.asks, all.rest]).toEqual([[], []]);
  });
  test('佐藤 健一  株式会社  みほん: somebody, and their firm', () => {
    const { person, rest } = read('佐藤 健一  株式会社  みほん\nTEL 03-0000-0000');
    expect(person).toMatchObject({ company: '株式会社 みほん', name: '佐藤 健一' });
    expect(rest).toEqual([]);
  });

  test('somebody who stands behind the firm is none of its name', () => {
    const { person } = read('株式会社Mihon Haruka Asami\nTEL 03-0000-0000');
    expect(person).toMatchObject({ company: '株式会社Mihon', roma: 'Haruka Asami' });
  });
});

test.each([
  ...['MIHON (THAILAND) CO., LTD.', 'TOYO MIHON (VIETNAM) CO., LTD.', 'Asami (Thailand) Co., Ltd.'],
  ...['Mihon (Shanghai) Trading Co., Ltd.', 'MIHON (CHINA) INVESTMENT CO., LTD.'],
  ...['Fernway (Australia) Pty Ltd', 'Example Trading (H.K.) Ltd.', 'MIHON VIETNAM CO., LTD.'],
])('the country stands inside of the name: %s', (firm) => {
  const text = `${firm}\nManaging Director\n浅見 遥 / Haruka Asami\nTel. +66 2 000 0000`;
  const { person, asks, rest } = read(text);
  expect(person).toMatchObject({ companyEn: firm, name: '浅見 遥', roma: 'Haruka Asami' });
  expect(person.addr).toBeUndefined();
  expect([asks, rest]).toEqual([[], []]);
});
test('a title in front of it is none of its name', () => {
  const { person } = read('Nora Lindqvist\nSales Manager, Fernway (Pty) Ltd\nnora@example.com');
  expect(person).toMatchObject({ company: 'Fernway (Pty) Ltd', title: 'Sales Manager' });
});
test('Fernway AB, Göteborg is a firm and its town, and no town in Alberta', () => {
  const { person } = read('Nora Lindqvist\nDesigner\nFernway AB, Göteborg\nnora@example.se');
  expect(person).toMatchObject({ company: 'Fernway AB', title: 'Designer' });
  expect(person.addr).toBeUndefined();
});

test.each<[lines: string, person: Person]>([
  // what somebody is the head of is a part of the title, when the company stands elsewhere
  [
    '株式会社みほん書房\n第三編集部 『月刊 庭と暮らし』編集長',
    { company: '株式会社みほん書房', dept: '第三編集部', title: '『月刊 庭と暮らし』編集長' },
  ],
  [
    'みほん大学 経済学部\n写真サークル「Small Hours」代表',
    { company: 'みほん大学', dept: '経済学部', title: '写真サークル「Small Hours」代表' },
  ],
  ['「みほん塾」塾長', { company: 'みほん塾', title: '塾長' }],
  // the letters in front of a job say which one
  ['株式会社みほん\nIT エンジニア', { title: 'IT エンジニア' }],
  ['株式会社みほん\nUX/UI デザイナー', { title: 'UX/UI デザイナー' }],
  // a clinic by itself, and a part of the hospital above it
  ['みほん総合病院\n循環器内科 部長', { company: 'みほん総合病院', dept: '循環器内科' }],
  ['みほん内科\n院長', { company: 'みほん内科', title: '院長' }],
  // a shop, and which one of it
  ['スタイリスト\nLuce 吉祥寺店', { company: 'Luce 吉祥寺店', title: 'スタイリスト' }],
  ['株式会社みほん\nLuce 吉祥寺店', { company: '株式会社みほん', dept: 'Luce 吉祥寺店' }],
])('%s', (lines, person) => {
  const text = `${lines}${BELOW}`;
  expect(read(text).person).toMatchObject({ name: '浅見 遥', ...person });
  expect(read(text).asks).toEqual([]);
  expect(listed(text)).toEqual([]);
});
test('what else they belong to stands in brackets, and in the list', () => {
  const text = '弁護士 浅見 遥（第二東京弁護士会）\nみほん法律事務所\nTEL 03-0000-0000';
  expect(read(text).person).toMatchObject({ company: 'みほん法律事務所', title: '弁護士' });
  expect(listed(text)).toEqual(['第二東京弁護士会']);
  // and without another company it is where they work
  expect(read('浅見 遥（みほん紙業）\nTEL 03-0000-0000').person.company).toBe('みほん紙業');
});
test('a town alone is no English address beside a whole one', () => {
  const text = 'Nora Lindqvist\nMihon School, Fukuoka\n〒810-0000 福岡市中央区見本0-0-0';
  expect(read(text).person).toMatchObject({ company: 'Mihon School', zip: '810-0000' });
  expect(read(text).person.addrEn).toBeUndefined();
  expect(listed(text)).toEqual(['Fukuoka']);
});

// ---- the number of a house

describe('the number of a house stays with its street', () => {
  const FRONTS = [
    ...['Tokyo: ', 'Kamakura: ', 'Office: ', 'Head Office. ', 'Studio ', 'Gallery: '],
    ...['Mihon Kobo: ', 'Gallery ', 'Salon '],
  ];
  test.each([
    ...['0-0-0 Kamimeguro, Meguro-ku, Tokyo 153-0051', '000 Rue de l’Exemple, 75011 Paris'],
    ...['0-00-0-000 Umeda, Kita-ku, Osaka 530-0001', '00 High Street, London N1 0AA'],
  ])('%s', (place) => {
    for (const front of FRONTS) {
      const { person } = read(`Hana Shirasu\n${front}${place}\nhana@example.com`);
      expect(person.addr).toContain(place);
      expect([person.company, person.dept, person.tel]).toEqual([undefined, undefined, undefined]);
    }
  });

  test.each<[line: string, person: Person, listed: string[]]>([
    // a licence, hours and a phone are none
    ['Licence: 000 High Street, London N1 0AA', {}, ['Licence: 000']],
    ['Open: 10-18 Baker Street 0, London NW1 0AA', {}, ['Open: 10-18']],
    ['TEL: 0000-0000 Kowloon, Hong Kong', { tel: '0000-0000', addr: 'Kowloon, Hong Kong' }, []],
    ['Cafe 00 Kamimeguro, Meguro-ku, Tokyo 153-0051', { company: 'Cafe 00' }, []],
    // and a place says where, and not what number follows
    ['Berlin: 10115 Berlin, Musterstraße 0', { addr: '10115 Berlin, Musterstraße 0' }, ['Berlin']],
    ['London: 020 7946 0000', { tel: '020 7946 0000' }, ['London']],
    ['Osaka: 530-0001', { zip: '530-0001' }, ['Osaka']],
  ])('%s', (line, person, rest) => {
    const text = `Hana Shirasu\n${line}\nhana@example.com`;
    expect(read(text).person).toMatchObject(person);
    expect(listed(text)).toEqual(rest);
  });
});

// ---- the name of somebody

test.each([
  ['李 俊傑（り しゅんけつ）', 'LI JUNJIE'],
  ['王 芳（おう ほう）', 'Wang Fang'],
  ['陳 志強（ちん しきょう）', 'Chen Zhiqiang'],
])('read the way of this country, and spelled in their own: %s %s', (name, roma) => {
  const { person, asks } = read(`株式会社みほん\n${name}\n${roma}\nTEL 03-0000-0000`);
  const [, kanji, yomi] = /^(.+)（(.+)）$/.exec(name)!;
  expect(person).toEqual({ ...person, name: kanji, yomi, roma, company: '株式会社みほん' });
  expect([person.title, person.dept, asks]).toEqual([undefined, undefined, []]);
});

test.each([
  ['Nora', 'Nora V. Lindqvist'],
  ['Theo', 'Theo Castellanos'],
  ['N. Lindqvist', 'Nora Lindqvist'],
])('%s, signed above %s', (short, whole) => {
  const text = `Thanks a lot,\n${short}\n\n${whole}\nHead of Design\nFernway Ltd\nhello@example.com`;
  const { person, asks } = read(text);
  expect(person).toMatchObject({ name: whole, roma: whole, title: 'Head of Design' });
  expect(asks).toEqual([]);
  expect(listed(text)).not.toContain(short);
});
test.each(['遥', '浅見'])('%s, signed above 浅見 遥', (short) => {
  const text = `ご確認をお願いいたします。\n${short}\n\n株式会社みほん\n浅見 遥\nasami@example.jp`;
  expect(read(text).person.name).toBe('浅見 遥');
  expect(read(text).asks).toEqual([]);
  expect(listed(text)).not.toContain(short);
});
test('a name that only sounds alike is still a question, with the fuller one on the card', () => {
  const text = 'Thanks,\nBeth\n\nElizabeth Fernway\nHead of Design\nbeth@example.com';
  expect(read(text).asks).toMatchObject([{ kind: 'person', chosen: 'Elizabeth Fernway' }]);
});

// ---- offices

test.each([
  ['山梨県 東部総合事務所', undefined],
  ['東京都 福祉局', undefined],
  ['横浜市 青葉区役所', undefined],
  ['松本市 総務部', '総務部'],
  ['世田谷区 福祉課', '福祉課'],
])('the place in front of an office: %s', (line, dept) => {
  const { person, rest, asks } = read(`${line}${BELOW}`);
  expect(person.company).toBe(dept ? line.split(' ')[0] : line);
  expect(person.dept).toBe(dept);
  expect([rest, asks]).toEqual([[], []]);
});

test.each([
  ['環境省 自然環境局\n国立公園課', '環境省 自然環境局', '国立公園課'],
  [
    '厚生労働省 大阪労働局\n北浜労働基準監督署 監督課',
    '厚生労働省 大阪労働局',
    '北浜労働基準監督署 監督課',
  ],
  [
    '国土交通省 関東地方整備局\n利根川上流河川事務所 工務課',
    '国土交通省 関東地方整備局 利根川上流河川事務所',
    '工務課',
  ],
  ['総務省\n情報流通行政局 総務課', '総務省', '情報流通行政局 総務課'],
])('a ministry stays above its office: %s', (lines, company, dept) => {
  const { person, rest, asks } = read(`${lines}${BELOW}`);
  expect(person).toMatchObject({ company, dept });
  expect([rest, asks]).toEqual([[], []]);
});
test('a department of a school', () => {
  expect(read('國立示範大學 資訊工程系\n陳雅婷 副教授\nchen@example.com').person).toMatchObject({
    ...{ company: '國立示範大學', dept: '資訊工程系', name: '陳雅婷', title: '副教授' },
  });
  expect(read(`みほん大学大学院 物質理工学院 材料系${BELOW}`).person.dept).toMatch(/材料系$/);
});

// ---- what only says something about something else

test('what stands in front of a colon and ends with 名 is no firm', () => {
  const text = `PAPER BOAT WORKS${BELOW}\nApp Store 販売者名：Haruka Asami`;
  expect(read(text).person).toMatchObject({ company: 'PAPER BOAT WORKS', roma: 'Haruka Asami' });
});
test('a licence is listed whole, with the office it comes from', () => {
  const licence = '金融商品取引業者　近畿財務局長（金商）第0000号';
  expect(read(`みほん投資顧問株式会社${BELOW}\n${licence}`).person.title).toBeUndefined();
  expect(listed(`みほん投資顧問株式会社${BELOW}\n${licence}`)).toEqual([licence]);
});

// ---- the pages of somebody

test.each([
  ['YouTube：みほんチャンネル', 'みほんチャンネル'],
  ['Facebook→「風の音日記」', '「風の音日記」'],
  ['Instagram: みほん工房', 'みほん工房'],
])('what a page is called is no title, and no second firm: %s', (line, called) => {
  const text = `株式会社ひな形${BELOW}\n${line}`;
  const { person, asks } = read(text);
  expect(person).toEqual({ ...read(`株式会社ひな形${BELOW}`).person });
  expect(asks).toEqual([]);
  expect(listed(text).join('\n')).toContain(called);
});
test('a page called like a firm, and no firm anywhere: it is theirs', () => {
  const text = '浅見 遥\nasami@example.jp\nInstagram：株式会社みほん';
  expect(read(text).person.company).toBe('株式会社みほん');
});
test('a person behind LinkedIn is no account', () => {
  const { person } = read('株式会社みほん\n浅見 遥\nLinkedIn: Haruka Asami');
  expect(person).toMatchObject({ name: '浅見 遥', roma: 'Haruka Asami' });
  expect(person.sns).toBeUndefined();
});

// ---- events

test.each([
  '個展「風の音」2027.3.4 thu – 3.14 sun 於 ギャラリーみほん',
  '次回展「風の音」3/4～3/14',
  '【写真展】2027年3月4日〜14日　会場：みほん画廊',
  '3/21（日） 春のワークショップ 11:00〜 会場 みほん文化会館',
  'Solo show "Tides", 12–24 March at Gallery Example',
  '個展「風の音」\n2027.3.4 – 3.14\nギャラリーみほん',
])('a notice of an event names no firm of the person: %s', (notice) => {
  const text = `浅見 遥\n陶芸家\nasami@example.jp\n${notice}`;
  const { person, asks } = read(text);
  expect(person).toEqual({
    name: '浅見 遥',
    title: '陶芸家',
    mail: 'asami@example.jp',
    family: person.family,
  });
  expect(asks).toEqual([]);
  expect(listed(text).join('\n')).toContain(notice.split('\n').at(-1));
});
test('a workshop somebody leads is their work, and 12 March Street their address', () => {
  expect(read('ワークショップ講師\n浅見 遥\nasami@example.jp').person.title).toBe(
    'ワークショップ講師'
  );
  const text = 'Nora Lindqvist\nFernway Ltd\n12 March Street, Leeds LS1 0AA\nnora@example.com';
  expect(read(text).person.addr).toBe('12 March Street, Leeds LS1 0AA');
});

// ---- the rule for everything else

/** The line, what is printed of it as which line of the card, and all that stood together. */
const TORN: [line: string, where: Choice['line'], piece: string, whole: string][] = [
  ['株式会社みほん 企画', 'company', '株式会社みほん', '株式会社みほん 企画'],
  ['株式会社 あおば デザイン 営業部', 'company', '株式会社 あおば', '株式会社 あおば デザイン'],
  [
    '会社名：株式会社みほん 技術サービス',
    'company',
    '株式会社みほん',
    '株式会社みほん 技術サービス',
  ],
  ['STUDIO そら 企画', 'company', 'STUDIO そら', 'STUDIO そら 企画'],
  ['株式会社　みほん　設計', 'company', '株式会社 みほん', '株式会社 みほん 設計'],
  ['hair design SORA', 'company', 'SORA', 'hair design SORA'],
];
describe('what came apart is a question', () => {
  test.each(TORN)('%s', (line, where, piece, whole) => {
    const text = `${line}${BELOW}`;
    const [ask, ...others] = asked(text);
    expect(others).toEqual([]);
    expect(ask).toEqual({
      ...{ kind: 'whole', about: whole, line: where, options: [piece, whole], chosen: piece },
      isAnswered: false,
    });
    expect(read(text).person[where!]).toBe(piece);

    // both answers are kept, and one can go back
    let draft: Draft = answer({ ...EMPTY, text }, ask, whole);
    expect(resolve(draft).person[where!]).toBe(whole);
    expect(resolve(draft).asks).toMatchObject([
      { options: [piece, whole], chosen: whole, isAnswered: true },
    ]);
    expect(resolve(draft).rest).toEqual([]);
    draft = answer(draft, resolve(draft).asks[0], piece);
    expect(resolve(draft).person).toEqual(
      read(text).person.family ? resolve({ ...EMPTY, text }).person : read(text).person
    );
    expect(resolve(draft).asks[0]).toMatchObject({
      options: [piece, whole],
      chosen: piece,
      isAnswered: true,
    });
  });

  test('the rest of the line is read without what somebody joined', () => {
    const text = `株式会社 あおば デザイン 営業部${BELOW}`;
    const now = resolve(answer({ ...EMPTY, text }, asked(text)[0], '株式会社 あおば デザイン'));
    expect(now.person).toMatchObject({ company: '株式会社 あおば デザイン', dept: '営業部' });
  });

  test('nobody asks any more once the line was corrected by hand', () => {
    const text = `株式会社みほん 企画${BELOW}`;
    const draft = change({ ...EMPTY, text }, 'front', 'company', '株式会社みほん企画');
    expect(resolve(draft).asks).toEqual([]);
  });

  test.each([
    ...[
      '株式会社みほん 営業部',
      '株式会社みほん　企画',
      'みほん株式会社 企画',
      '株式会社みほん 広報',
    ],
    ...['株式会社みほん / 企画', '株式会社みほん IT推進グループ', '株式会社みほん 大阪支店'],
    ...['企画 浅見 遥', '代表取締役 浅見 遥', '通関士 浅見 遥', '浅見 遥 Haruka Asami'],
  ])('and nobody asks here: %s', (line) => {
    expect(asked(`${line}${BELOW}`)).toEqual([]);
  });
  test.each([
    'Tan Li Wen (Ms)\nHead Chef at Lotus & Fern\nli@example.com',
    'i. V. Jonas Brandt\nVertrieb\nFernway GmbH\njonas@example.com',
    'Nora Lindqvist (they/them)\nDesign Lead, Fernway\nnora@example.com',
  ])('nor here: %s', (text) => {
    expect(read(text).asks).toEqual([]);
  });
});

test.each([
  ['PIXEL ART DIRECTION', 'company', 'company'],
  ['EAST ASIA LOGISTICS', 'dept', 'dept'],
  ['WEB CREATOR HOUSE', 'title', 'title'],
  ['浅見 デザイン', 'company', 'company'],
] as const)('no company anywhere: only they know what %s is', (line, part, chosen) => {
  const text = `${line}\n神谷 徹\nTEL 03-0000-0000`;
  expect(read(text).person[part]).toBe(line);
  expect(asked(text, 'what')).toMatchObject([{ about: line, chosen, isAnswered: false }]);
});
test('MARINE SPORTS CLUB 営業部, and no company: these are two', () => {
  const { person } = read(`MARINE SPORTS CLUB 営業部${BELOW}`);
  expect(person).toMatchObject({ company: 'MARINE SPORTS CLUB', dept: '営業部' });
});
