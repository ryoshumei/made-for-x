/** Everything the page says, so that it can be read in one go. */
import {
  LONGEST_TEXT,
  MOST_ON_A_SEAL,
  callingCode,
  countriesWithPhones,
  type Ask,
  type Choice,
  type Field,
  type InkId,
  type Part,
  type Question,
  type Side,
  type StyleId,
  type What,
} from '@/lib/business-card';
import type { Reach } from '@/lib/business-card/drafts/state';
import type { Trouble } from './press';
import type { Pages } from './tool';

export const LINES: Record<Field, string> = {
  company: '会社',
  dept: '部署',
  title: '肩書き',
  name: '名前',
  yomi: 'よみ',
  seal: '印',
  addr: '住所',
  tel: '電話',
  mobile: '携帯',
  fax: 'FAX',
  mail: 'メール',
  url: 'サイト',
  sns: 'SNS',
};

/** What a piece of the text can be put into. */
export const PARTS: { side: Side; parts: [Part, string][] }[] = [
  {
    side: 'front',
    parts: [
      ...Object.entries(LINES).filter(([field]) => field !== 'addr' && field !== 'seal'),
      ['zip', '郵便番号'],
      ['addr', '住所'],
    ] as [Part, string][],
  },
  {
    side: 'back',
    parts: [
      ['companyEn', '会社（英語）'],
      ['deptEn', '部署（英語）'],
      ['titleEn', '肩書き（英語）'],
      ['roma', '名前（英語）'],
      ['addrEn', '住所（英語）'],
    ],
  },
];

export const SIDES: Record<Side, string> = { front: 'おもて', back: 'うら（英語）' };

export const STYLES: Record<StyleId, string> = {
  yohaku: '余白',
  tate: '縦書き',
  dai: '大きな名前',
  men: '色の面',
  in: '印',
  kado: '四隅',
};

export const INK_NAMES: Record<InkId, string> = {
  sumi: '墨',
  ai: '藍',
  shu: '朱',
  matsu: '松葉',
  fuji: '藤',
  yama: '山吹',
};

export const PAGES: Record<Pages, string> = {
  both: '両面を1つのPDFに',
  apart: '両面を別々のPDFに',
  front: 'おもてだけ',
};

/** How to write a line nobody has typed yet. */
export const SAMPLES: Record<Side, Partial<Record<Part, string>>> = {
  front: {
    company: '株式会社みほん',
    dept: '営業部',
    title: '課長',
    name: '佐藤 健一',
    yomi: 'さとう けんいち',
    zip: '150-0041',
    addr: '東京都渋谷区神南0-0-0',
    tel: '03-0000-0000',
    mobile: '090-0000-0000',
    fax: '03-0000-0001',
    mail: 'name@example.jp',
    url: 'example.jp',
    sns: 'Instagram @example',
  },
  back: {
    companyEn: 'Mihon Inc.',
    deptEn: 'Sales Department',
    titleEn: 'Manager',
    roma: 'Kenichi Sato',
    addrEn: '0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
  },
};

const MOST_LETTERS = LONGEST_TEXT.toLocaleString('ja-JP');

/** What needs saying about the text, in one line each: with a second one the box would move. */
export const NEWS = {
  nothing: '先に、署名の文字をコピーしてください。',
  picture: '画像は読めません。文字を貼ってください。',
  // the browser kept what was copied, and the box has the focus now
  hold: '下の枠を長押しして、貼ってください。',
  keys: 'Ctrl+V か ⌘V で貼ってください。',
  full: `ここに入るのは ${MOST_LETTERS} 文字までです。`,
  cut: `署名のまわりの ${MOST_LETTERS} 文字だけ残しました。`,
};
export type News = keyof typeof NEWS;

// ---- questions about the text

/** What the page asks when the text can be read in more than one way. */
export function askOf({ kind, about, line, options }: Choice): string {
  const isTwo = options.length < 3;
  switch (kind) {
    case 'person':
      return isTwo ? 'どちらの名刺を作りますか？' : 'だれの名刺を作りますか？';
    case 'place':
      return isTwo ? 'どちらの住所をのせますか？' : 'どの住所をのせますか？';
    case 'name':
      return options.length > 1 ? 'お名前はどれですか？' : `お名前は「${options[0]}」ですか？`;
    case 'what':
      return `「${about}」は何ですか？`;
    case 'whole':
      return `${LINES[line!]}は、どちらが正しいですか？`;
  }
}

/** The same as the heading of a choice that stays open to change. */
export const CHOICES = {
  person: '名刺にする人',
  place: 'のせる住所',
  name: '名前',
  country: '電話番号の国',
};

export const WHAT: Record<What, string> = {
  ...{ company: '会社・お店', dept: '部署', title: '肩書き', addr: '住所' },
  ...{ fax: 'FAX', tel: '電話', none: 'のせない' },
};

/** アメリカ・カナダ（+1）: these two can't be told apart by anything but the area. */
export function countryName(iso: string): string {
  if (/^(?:US|CA)$/.test(iso)) return 'アメリカ・カナダ';
  const [long, short] = (['long', 'short'] as const).map(
    (style) => new Intl.DisplayNames('ja', { type: 'region', style }).of(iso) ?? iso
  );
  return long.length > 9 ? short : long;
}
export const countryWithCode = (iso: string): string =>
  `${countryName(iso)}（${callingCode(iso) ?? ''}）`;

/** Every country by its Japanese name, for a list to choose from. */
export function allCountries(): [iso: string, name: string][] {
  const inOrder = new Intl.Collator('ja').compare;
  return countriesWithPhones()
    .filter((iso) => iso !== 'CA')
    .map((iso): [string, string] => [iso, countryWithCode(iso)])
    .sort(([, a], [, b]) => inOrder(a, b));
}

// ---- questions about a line

/** `says` is what the card says there now, and `side` where that is. */
export interface Asked extends Question {
  side: Side;
  says: string;
}

/** One question for every line that is printed as it was typed. */
const QUESTIONS: Record<
  Exclude<Ask, 'place' | 'changed' | 'left' | 'japanese'>,
  (says: string) => string
> = {
  phone: (says) => `「${says}」は電話番号として読めません。このままでいいですか？`,
  area: (says) => `「${says}」には市外局番か国番号がないようです。このままでいいですか？`,
  country: () => 'どの国の電話番号ですか？',
  mail: (says) => `「${says}」はメールアドレスとして読めません。このままでいいですか？`,
  link: (says) => `「${says}」はサイトのアドレスとして読めません。このままでいいですか？`,
  postcode: () => '郵便番号の桁が合いません。このままでいいですか？',
  postcodes: () => '郵便番号が2通りあります。名刺にあるほうで合っていますか？',
  addresses: () => '日本語と英語の住所で、番地か町名が違います。両方とも合っていますか？',
  family: () => '名字はどこまでですか？',
};

/** 字一本松, 琵琶99番地, 四条通烏丸東入: a part of the way to the building, and not its name. */
const IS_WAY = /^(?:大?字|第?\d)|(?:番地?|丁目|号|線|地割|区|通|入|入る|上る|下る)$/;
/** What the automatic English of an address lacks: 建物の名前（見本ビル）. */
const lackedBy = (parts: readonly string[]): string =>
  parts.some((part) => IS_WAY.test(part))
    ? listOf(parts, '「」')
    : `建物の名前（${parts.join('、')}）`;

export function questionOf({ field, ask, place, parts = [], side, says }: Asked): string {
  if (ask === 'place')
    return place
      ? `この郵便番号は「${place}」の番号です。住所と合っていますか？`
      : 'この郵便番号は、日本郵便の一覧にありません。合っていますか？';
  if (ask === 'left') return `うらの英語に、${lackedBy(parts)}がありません。`;
  if (ask === 'japanese') return `うらの${LINES[field]}が日本語のままです。`;
  if (ask !== 'changed') return QUESTIONS[ask](says);
  if (field === 'yomi') return `名前を変えました。よみは「${says}」のままでいいですか？`;
  const [here, there] = side === 'back' ? ['うら', 'おもて'] : ['おもて', 'うら'];
  // an address is long, and it is right there on the card
  const rest = field === 'addr' ? `${here}の住所はこの` : `${here}は「${says}」の`;
  return `${there}の${LINES[field]}を変えました。${rest}ままでいいですか？`;
}

/** The same under the field itself, where the answer is written. */
export function noteOf(asked: Asked): string {
  if (asked.ask === 'country') return '国番号から書くと、どの国の番号かが決まります（例 +81）。';
  if (asked.ask === 'family') return '名字と名前のあいだに、空白を入れてください。';
  if (asked.ask === 'left')
    return `自動の英語です。${listOf(asked.parts ?? [], '「」')}は英語にしていません。必要なら書き足してください。`;
  return questionOf(asked);
}

/** What else changes with a line, said before somebody changes it. */
export function reachIn(reach: Reach, side: Side, isInCode: boolean): string {
  const [here, there] = side === 'front' ? ['おもて', 'うら'] : ['うら', 'おもて'];
  switch (reach) {
    case 'both':
      return `${there}${isInCode ? 'とQRコード' : ''}も、いっしょに変わります。`;
    case 'numbers':
      return `番地や郵便番号は、${there}もいっしょに変わります。`;
    case 'guess':
      return 'うらの自動の英語も、作り直します。';
    case 'accounts':
      return 'アカウント名は、おもてもいっしょに変わります。';
    case 'asks':
      return `変えると、${there}がそのままでいいかを聞きます。`;
    case 'none':
      return `${here}だけの文字です。`;
  }
}

/** The same for the seal, which nobody can leave empty. */
export const onSeal = (isEmpty: boolean, side: Side): string =>
  isEmpty
    ? '空のままなら、名前からつけます。'
    : `${MOST_ON_A_SEAL}文字までです。${side === 'front' ? 'うら' : 'おもて'}の印も、いっしょに変わります。`;

/** What brings the English of a line, as the name of a field. */
export const KEYS: Partial<Record<Part, string>> = { yomi: 'よみ', zip: '郵便番号' };

/** What step 3 says where a side has nothing to show. Without a column of its own the English is named. */
export const ABSENT = {
  hidden: 'のせていません',
  missing: 'まだありません',
  noEnglish: '英語がまだありません',
  nothing: '—',
};

/** Why a line has no English yet, and what would bring it. */
export const WITHOUT: Record<'name' | 'addr' | 'words', string> = {
  name: 'よみがあれば、英語にできます',
  addr: '郵便番号があれば、英語にできます',
  words: '自動では英語にできません',
};

// ---- what is wrong with the line to the site

/** Why there is no card, in half a sentence. */
export const TROUBLES: Record<Trouble, string> = {
  offline: 'インターネットにつながりません',
  gone: 'ページの一部を読み込めませんでした',
  fault: 'この文章では名刺を作れませんでした',
};

/** 「と」 for two, 「、」 for more. `marks` go around each. */
export const listOf = (names: readonly string[], [open, close] = ''): string =>
  names.map((name) => (open ?? '') + name + (close ?? '')).join(names.length > 2 ? '、' : 'と');
export const linesOf = (fields: readonly Field[]): string => listOf(fields.map((f) => LINES[f]));

/** Characters nobody can see are named by their code. */
export const letterOf = (char: string): string =>
  /[\p{C}\p{Z}]/u.test(char)
    ? [...char]
        .map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
        .join(' ')
    : char;
