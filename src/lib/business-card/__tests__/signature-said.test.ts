/**
 * What only says something about the lines of a card, and what nobody has to be
 * asked about: words in front of a number, sentences with a number in them,
 * labels no list knows, and lines the card has no room for. All of it is on the
 * card or in the list, and a question is left where only they know the answer.
 */
import { onlyWhole } from '../proofs/pasted';
import { readSignature } from '../signature';
import type { Person } from '../types';

const read = (text: string) => onlyWhole(text, readSignature(text));
const listed = (text: string) => read(text).rest.map((piece) => piece.text);
const FIRM = '株式会社みほん水産\n浅見 遥\n';

test.each<[line: string, tel: string, listed: string[]]>([
  ['第1営業部直通 0143-00-0000', '0143-00-0000（第1営業部直通）', []],
  ['市場直通：0143-00-0000', '0143-00-0000（市場直通）', []],
  ['配送センター直通：0143-00-0000', '0143-00-0000（配送センター直通）', []],
  ['夜間受付：0143-00-0000', '0143-00-0000（夜間受付）', []],
  ['代表（24時間）：0143-00-0000', '0143-00-0000（代表）', ['24時間']],
  ['TEL 0143-00-0000（24時間受付）', '0143-00-0000（24時間受付）', []],
  ['0143-00-0000（夜間受付）', '0143-00-0000（夜間受付）', []],
  ['TEL 0143-00-0000（祝日を除く）', '0143-00-0000', ['（祝日を除く）']],
  // for everybody, and no number of theirs
  ['TEL 0143-00-0000\nお客様相談室：0120-000-000', '0143-00-0000', ['お客様相談室：0120-000-000']],
  ['お客様相談室：0120-000-000\nTEL 0143-00-0000', '0143-00-0000', ['お客様相談室：0120-000-000']],
  ['予約専用ダイヤル：0120-000-000', '0120-000-000', ['予約専用ダイヤル']],
  // without a number behind it, it is no label
  ['会社案内\nTEL 0143-00-0000', '0143-00-0000', ['会社案内']],
])('words in front of a number: %s', (line, tel, rest) => {
  const { person, asks } = read(FIRM + line);
  expect(person).toMatchObject({ company: '株式会社みほん水産', name: '浅見 遥', tel });
  expect([person.dept, person.title, asks]).toEqual([undefined, undefined, []]);
  expect(listed(FIRM + line)).toEqual(rest);
});
test.each<[line: string, person: Person]>([
  ['Tel/0143-00-0000 Fax/0143-00-0001', { tel: '0143-00-0000', fax: '0143-00-0001' }],
  ['電話→0143-00-0000 FAX→0143-00-0001', { tel: '0143-00-0000', fax: '0143-00-0001' }],
  ['TEL/0143-00-0000 携帯/080-0000-0000', { tel: '0143-00-0000', mobile: '080-0000-0000' }],
  ['0143-00-0000 tel/0143-00-0001 fax', { tel: '0143-00-0000', fax: '0143-00-0001' }],
])('a word that touches its number: %s', (line, numbers) => {
  expect(read(FIRM + line).person).toEqual({
    ...{ company: '株式会社みほん水産', name: '浅見 遥', ...numbers },
  });
  expect(listed(FIRM + line)).toEqual([]);
});
test.each(['(212) 555-0147 loc. 214', '(212) 555-0147 local 214'])('an extension: %s', (tel) => {
  expect(read(`Nora Lindqvist\nFernway Ltd\n${tel}`).person.tel).toBe(tel);
});

test.each<[line: string, person: Person]>([
  ['※時間外のお電話は 080-0000-0000 まで', { mobile: '080-0000-0000' }],
  ['見積もりのご依頼は mitsumori@example.jp へ', {}],
  ['ご予約は 0143-00-0001 へお電話ください', {}],
  ['取材のお申し込みは koho@example.jp までお気軽にどうぞ', {}],
])('a sentence with a number or an address in it: %s', (line, said) => {
  const text = `${FIRM}TEL 0143-00-0000\nasami@example.jp\n${line}`;
  const { person, asks } = read(text);
  expect(person).toEqual({
    ...{ company: '株式会社みほん水産', name: '浅見 遥' },
    ...{ tel: '0143-00-0000', mail: 'asami@example.jp', ...said },
  });
  expect(asks).toEqual([]);
  // every word that is on no line stands in the list
  const rest = listed(text).join(' ');
  for (const word of line.split(/[ ※]/).filter(Boolean))
    if (!Object.values(said).includes(word)) expect(rest).toContain(word);
});
test('株式会社みほん水産 浅見 遥 0143-00-0000 へ: a firm and somebody are no words of it', () => {
  const { person } = read('株式会社みほん水産 浅見 遥 0143-00-0000 へ');
  expect(person).toMatchObject({ company: '株式会社みほん水産', name: '浅見 遥' });
});

describe('words nobody knows, in front of a colon, say what stands behind it', () => {
  test.each([
    ...['得意分野：相続・事業承継', '専門：相続', '主な仕事：家具の修理', '活動エリア：関東'],
    ...['研究分野：都市計画、交通工学', '得意なこと：動物の絵', '主營：茶葉、茶具'],
    ...['Services: branding, web', 'Specialties: sourdough, rye'],
    ...['媒体：雑誌／Web／広報誌', '制作実績：絵本', '教室：鎌倉・横浜', '本社：東京 支社：大阪'],
  ])('%s', (line) => {
    const text = `${FIRM}${line}\nTEL 0143-00-0000`;
    expect(read(text).person).toEqual(read(`${FIRM}TEL 0143-00-0000`).person);
    expect(read(text).asks).toEqual([]);
    expect(listed(text)).toEqual([line]);
  });
  test('and what is known behind it is on the card', () => {
    const { person } = read('浅見 遥\n専門：イラスト\nTEL 03-0000-0000');
    expect(person).toMatchObject({ name: '浅見 遥', title: 'イラスト' });
    expect(person.company).toBeUndefined();
  });
  test('みほん堂：浅見 遥 is a shop and somebody', () => {
    expect(read('みほん堂：浅見 遥\nTEL 03-0000-0000').person).toMatchObject({
      ...{ company: 'みほん堂', name: '浅見 遥' },
    });
  });
});

/** The lines between a name and a mail address, and what they are on the card. */
test.each<[lines: string, person: Person, listed?: string[]]>([
  // what somebody does
  ['SNS運用代行', { title: 'SNS運用代行' }],
  ['フリーランス広報', { title: 'フリーランス広報' }],
  ['イベント企画・運営', { dept: 'イベント企画・運営' }],
  ['みほん大学 工学部\n特任講師・技術顧問', { dept: '工学部', title: '特任講師・技術顧問' }],
  ['株式会社みほん建設\n工事部 左官', { dept: '工事部', title: '左官' }],
  // a place inside a department
  ['株式会社みほん新聞社\n報道部 デスク', { dept: '報道部 デスク' }],
  ['みほん大学\n都市計画分野', { company: 'みほん大学', dept: '都市計画分野' }],
  ['Fernway Ltd\nAsia Sales Group', { dept: 'Asia Sales Group' }],
  ['Fernway Ltd\nPublic Affairs Div.', { dept: 'Public Affairs Div.' }],
  // a firm, and whatever it sells
  ['みほん社会保険労務士法人', { company: 'みほん社会保険労務士法人' }],
  ['手打そば みほん庵', { company: '手打そば みほん庵' }],
  ['癒し処 ひだまり', { company: '癒し処 ひだまり' }],
  ['ボタンと糸の店 わたげ', { company: 'ボタンと糸の店 わたげ' }],
  ['浅見左官店 三代目', { company: '浅見左官店', title: '三代目' }],
  [
    'みほんゼミナール 立川校 教室長',
    { company: 'みほんゼミナール', dept: '立川校', title: '教室長' },
  ],
  // what somebody has learned, and which class of it
  ['消防設備士 甲種4類', { title: '消防設備士 甲種4類' }],
  ['ALT (Assistant Language Teacher)', { title: 'ALT (Assistant Language Teacher)' }],
  ['地域おこし協力隊\nみほん町役場', { title: '地域おこし協力隊', company: 'みほん町役場' }],
  // an office above its address
  [
    '株式会社みほん設計\n◇大阪事務所◇\n〒530-0000 大阪府大阪市北区梅田0-0-0',
    { company: '株式会社みほん設計', dept: '大阪事務所', addr: '大阪府大阪市北区梅田0-0-0' },
  ],
  // what a card has no line for
  ['通訳者\n英語・フランス語', { title: '通訳者' }, ['英語・フランス語']],
  ['ナレーター\n宅録環境あり', { title: 'ナレーター' }, ['宅録環境あり']],
  ['占い師\n対面・電話・オンライン', { title: '占い師' }, ['対面・電話・オンライン']],
  ['占い師\n鑑定歴20年', { title: '占い師' }, ['鑑定歴20年']],
])('%s', (lines, person, rest = []) => {
  const text = `浅見 遥\n${lines}\nasami@example.jp`;
  expect(read(text).person).toMatchObject({ name: '浅見 遥', ...person });
  expect(read(text).asks).toEqual([]);
  expect(listed(text)).toEqual(rest);
});

test.each([
  ['蔡淑惠', 'Shu-Hui Tsai'],
  ['黃志明', 'Hwang Chih-Ming'],
  ['許雅芳', 'Hsu Ya-Fang'],
])('%s and %s are one person', (name, roma) => {
  const { person, asks } = read(`${name}\n${roma}\n示例股份有限公司\nlin@example.com.tw`);
  expect(person).toMatchObject({ name, roma, company: '示例股份有限公司' });
  expect(asks).toEqual([]);
});

test.each([
  ['朴 志勲', 'パク・ジフン', 'Park Ji-hoon'],
  ['崔 智恵', 'チェ・ジヘ', 'CHOI Jihye'],
])('%s（%s）, %s: spelled the way of the family', (name, yomi, roma) => {
  const { person, asks } = read(`${yomi}（${name}）\n${roma}\n韓国語講師\nseoul@example.com`);
  expect(person).toEqual({
    ...{ name, yomi, roma, title: '韓国語講師', mail: 'seoul@example.com' },
  });
  expect(asks).toEqual([]);
});

test.each([
  ['佐藤 真凛', 'サトウ マリン'],
  ['石井 花', 'イシイ ハナ'],
  ['森 大地', 'もり だいち'],
])('%s（%s）: how it is said, whatever else the words mean', (name, yomi) => {
  const { person, asks } = read(`株式会社みほん\n${name}（${yomi}）\nTEL 03-0000-0000`);
  expect(person).toMatchObject({ company: '株式会社みほん', name, yomi });
  expect(asks).toEqual([]);
});

describe('a line more, and everything the card says is known', () => {
  const WHOLE = '株式会社みほん\n営業部 課長\n浅見 遥\nTEL 03-0000-0000\nasami@example.jp\n';
  test.each(['花と暮らし', 'みほんの森', 'SMALL HOURS', 'きのこ'])(
    'below the numbers it is listed: %s',
    (line) => {
      expect(read(WHOLE + line).asks).toEqual([]);
      expect(listed(WHOLE + line)).toEqual([line]);
    }
  );
  test('two numbers of a plot, and no address: only they know', () => {
    const text = 'Omar Haddad\nFernway Ltd\nPlot 00\nomar@example.com';
    expect(read(text).asks).toMatchObject([{ kind: 'what', about: 'Plot 00' }]);
  });
  test('right beside a name it was torn from it, and is asked about', () => {
    const { asks } = read('株式会社みほん\n営業部\n古座 義満 きのこ\nTEL 03-0000-0000');
    expect(asks).not.toEqual([]);
  });
});
