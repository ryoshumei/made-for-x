/**
 * Two people or two offices in one text. As long as the page asks which of them
 * the card is for, the lines of the other one are not listed as left out: they
 * are in the question. What both share is on either card, and what is about
 * neither is listed as ever.
 */
import { EMPTY, answer, resolve, retype, type Draft } from '../draft';
import { listed } from '../drafts/state';

const pasted = (text: string): Draft => retype(EMPTY, text);
const shown = (draft: Draft) => listed(resolve(draft)).map(({ text }) => text);
const all = (draft: Draft) => resolve(draft).rest.map(({ text }) => text);
/** The question and its first answer, given by the person. */
const answered = (draft: Draft): Draft => {
  const [ask] = resolve(draft).asks;
  return answer(draft, ask, ask.chosen!);
};

const COLLEAGUES = `株式会社みほん設計
設計担当 秋山 由美（あきやま ゆみ）
MOBILE 090-0000-0001
yumi@example.jp
営業担当 田村 健（たむら けん）
MOBILE 090-0000-0002
ken@example.jp
〒150-0041 東京都渋谷区神南0-0-0
TEL 03-0000-0000（代表）`;
const QUOTED = `お世話になっております。佐藤です。
佐藤 健一
株式会社みほん 営業部
TEL 03-0000-0000
k.sato@example.co.jp

> 森 花子
> 有限会社ひなた 広報
> TEL 06-0000-0000
> mori@example.jp
> 営業時間 9:00-17:00`;
const CLINIC = `みほん歯科クリニック
院長 高橋 誠
副院長 高橋 恵
〒150-0041 東京都渋谷区神南0-0-0
03-0000-0000
診療時間 9:00-18:00`;
const OFFICES = `佐藤 健一
株式会社みほん 営業部 課長
東京本社：〒150-0041 東京都渋谷区神南0-0-0 TEL 03-0000-0000
大阪支社：〒530-0001 大阪府大阪市北区梅田0-0-0 TEL 06-0000-0000（受付 9:00-17:00）
k.sato@example.co.jp`;
const CITIES = `Nora Winslow
Harbor Lane Studio
London: +44 20 7946 0000
New York: +1 212 555 0100
0 Mill Lane, London SW1A 0AA
0 Main Street, New York, NY 10001
nora@example.com`;

test.each<[kind: string, text: string, before: string[], theirs: string[]]>([
  [
    'two colleagues with one office',
    COLLEAGUES,
    [],
    ['営業担当 田村 健（たむら けん）', 'MOBILE 090-0000-0002', 'ken@example.jp'],
  ],
  [
    'the mail that is answered',
    QUOTED,
    ['お世話になっております。佐藤です。'],
    [
      '森 花子',
      '有限会社ひなた 広報',
      'TEL 06-0000-0000',
      'mori@example.jp',
      '営業時間 9:00-17:00',
    ],
  ],
  ['the hours of both', CLINIC, ['診療時間 9:00-18:00'], ['副院長 高橋 恵']],
  [
    'two offices, and a remark beside the number of the other one',
    OFFICES,
    ['東京本社'],
    ['大阪支社：〒530-0001 大阪府大阪市北区梅田0-0-0 TEL 06-0000-0000（受付 9:00-17:00）'],
  ],
  [
    'two cities',
    CITIES,
    ['London'],
    ['New York: +1 212 555 0100', '0 Main Street, New York, NY 10001'],
  ],
])('%s', (_, text, before, theirs) => {
  const draft = pasted(text);
  expect(shown(draft)).toEqual(before);
  expect([...all(draft)].sort()).toEqual([...before, ...theirs].sort());
  // answered, there is nobody else any more: then it is what the card leaves out
  expect(shown(answered(draft))).toEqual(all(draft));
});

test('the number of the office at the end is on both cards, whoever has a mobile phone', () => {
  const draft = pasted(COLLEAGUES);
  const [ask] = resolve(draft).asks;
  for (const name of ['秋山 由美', '田村 健'])
    expect(resolve(answer(draft, ask, name)).person).toMatchObject({
      ...{ name, company: '株式会社みほん設計', tel: '03-0000-0000（代表）' },
      ...{ zip: '150-0041', addr: '東京都渋谷区神南0-0-0' },
    });
});

test('a piece that is listed has both of its brackets', () => {
  const [ask] = resolve(pasted(COLLEAGUES)).asks;
  const other = answer(pasted(COLLEAGUES), ask, '田村 健');
  expect(shown(other)[0]).toBe('設計担当 秋山 由美（あきやま ゆみ）');
});
