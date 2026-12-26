/**
 * Words that say what follows them: 氏名, 部署, Address. They are understood and
 * don't belong on a card. The words in front of a number, a mail address, a
 * link or an account belong to their readers in ../lines.
 */
import { accountIn } from '../lines/handles';
import { linkIn } from '../lines/link';
import { mailIn } from '../lines/mail';
import { isPhoneWord, labelBefore } from '../lines/phone-words';
import { COUNTER } from '../lines/label';
import { isJob, plainWord } from './kinds';

/** What a label announces. `none`: nothing in particular, as お問い合わせ先. */
export type Announced =
  | 'name'
  | 'yomi'
  | 'roma'
  | 'company'
  | 'dept'
  | 'title'
  | 'addr'
  | 'code'
  | 'none';

const JAPANESE: Record<Announced, string> = {
  name: '名前 お名前 氏名 ご氏名 姓名 担当 担当者 担当者名 担当者氏名 ご担当 ご担当者 联系人 聯絡人 联络人 差出人 差出人名 发件人 寄件者 寄件人 보낸사람 이름 성명 성함 담당 담당자',
  yomi: 'フリガナ ふりがな よみ よみがな ヨミ ヨミガナ 読み 読み方 読み仮名 読みがな カナ カナ氏名 氏名カナ お名前カナ かな',
  roma: 'ローマ字 ローマ字表記 英語名 英名 英文名 英語表記 アルファベット',
  company:
    '会社 会社名 社名 勤務先 勤務先名 屋号 団体名 学校名 大学名 店名 店舗名 法人名 企業名 組織名 組織 所属会社 会社名称 公司 公司名称 公司名稱 单位 單位 회사 회사명 상호',
  dept: '部署 部署名 所属 所属先 所属部署 所属部署名 所属部門 部門 部課 部门 部門名 所屬部門 부서 부서명 소속',
  title: '役職 役職名 肩書 肩書き 職種 職業 職名 職位 职位 职务 職務 職稱 职称 직책 직위 직함 직급',
  addr: '住所 ご住所 所在地 勤務地 現住所 会社住所 会社所在地 本社所在地 本社住所 事務所所在地 店舗所在地 送付先 新住所 移転先 移転先住所 本店所在地 登記上の住所 登記住所 登記上の所在地 登記上本店 登記上の本店 登記上本店所在地 登記上の本店所在地 店舗住所 事務所住所 オフィス住所 地址 公司地址 联系地址 聯絡地址 주소 회사주소',
  code: '郵便番号 邮编 邮政编码 郵編 郵遞區號 우편번호',
  none: '連絡先 ご連絡先 お問い合わせ お問合せ お問い合わせ先 お問合せ先 問い合わせ先 問合せ先 署名 名刺 プロフィール 会社概要 会社情報 店舗情報 インフォメーション 联系方式 聯絡方式 연락처 문의 sns 公式sns',
};
const LATIN: Record<Announced, string[]> = {
  name: [
    'name',
    'full name',
    'my name',
    'contact',
    'contact person',
    'contact name',
    'nom',
    'nombre',
    'nome',
    'naam',
    'from',
    'sender',
    'von',
    'absender',
    'ansprechpartner',
    'ansprechpartnerin',
    'ho ten',
    'ho va ten',
  ],
  yomi: ['reading', 'kana', 'furigana'],
  roma: ['english name', 'romaji', 'name (english)'],
  company: [
    'company',
    'company name',
    'organization',
    'organisation',
    'firm',
    'firma',
    'employer',
    'entreprise',
    'societe',
    'empresa',
    'azienda',
    'bedrijf',
    'at',
    'cong ty',
  ],
  dept: ['department', 'dept', 'division', 'abteilung', 'service', 'departamento', 'phong ban'],
  title: [
    'title',
    'job title',
    'position',
    'role',
    'occupation',
    'job',
    'beruf',
    'funktion',
    'fonction',
    'poste',
    'cargo',
    'puesto',
    'ruolo',
    'functie',
    'chuc vu',
  ],
  addr: [
    'address',
    'addr',
    'add',
    'a',
    'office address',
    'mailing address',
    'postal address',
    'street address',
    'location',
    'business address',
    'visiting address',
    'registered address',
    'registered office address',
    'domicilio',
    'domicilio fiscal',
    'domicilio social',
    'sede legale',
    'adresse postale',
    'besucheradresse',
    'geschaftsadresse',
    'bezoekadres',
    'postadres',
    'besoksadress',
    'postadress',
    'adresse',
    'anschrift',
    'postanschrift',
    'direccion',
    'indirizzo',
    'endereco',
    'adres',
    'dia chi',
    'alamat',
  ],
  code: ['zip', 'zip code', 'postal code', 'postcode', 'plz', 'code postal', 'cp', 'cap'],
  none: [
    'contact us',
    'contact information',
    'contact details',
    'get in touch',
    'kontakt',
    'contacto',
    'contatti',
    'social',
    'social media',
    'follow us',
    'follow me',
    'signature',
    'info',
  ],
};

const known = new Map<string, Announced>();
for (const [what, words] of Object.entries(JAPANESE) as [Announced, string][])
  for (const word of words.split(' ')) known.set(word, what);
const latin = new Map<string, Announced>();
for (const [what, words] of Object.entries(LATIN) as [Announced, string[]][])
  for (const word of words) latin.set(word, what);

/** 住所1, Address 2. */
const IS_COUNTED = RegExp(`^(\\p{L}.*?)${COUNTER}$`, 'u');

/** What this word announces, and whether it needs a colon to do so: "Company" alone is just a word. */
export function announced(
  text: string
): { what: Announced; needsColon: boolean; isJob?: true } | undefined {
  const plain = plainWord(text).replace(/\.$/, '').replace(IS_COUNTED, '$1');
  // 会社 住所
  const what = known.get(plain) ?? known.get(plain.replace(/ /g, ''));
  // 営業部 担当, 担当 中川 香: without a colon it is what they do
  if (plain === '担当' || plain === 'ご担当')
    return { what: 'name', needsColon: true, isJob: true };
  if (what) return { what, needsColon: false };
  const other = latin.get(plain);
  return other && { what: other, needsColon: true };
}

/** Whether a word is only a label for a number, a mail address, a link or an account: TEL, ✉, インスタ. */
export function isLabelOfFact(text: string): boolean {
  if (isPhoneWord(text) && !labelBefore(text)?.note) return true;
  return !!(
    mailIn(`${text}: a@example.jp`)?.isLabelled ||
    linkIn(`${text}: www.example.jp`)?.isLabelled ||
    accountIn(`${text}: @a`)?.isLabelled
  );
}

/** Set apart, these letters are one word: 氏　名, T E L. */
export const isSpaced = (word: string): boolean =>
  !!announced(word) ||
  /^(?:E-?MAIL|MAIL|WEB|TEL|FAX|MOBILE|PHONE|電話番号|携帯番号|携帯電話|携帯|郵便番号|住所|直通電話|代表電話|ＵＲＬ)$/i.test(
    word
  ) ||
  isJob(word) === 'sure' ||
  /^(?:TEL|FAX|MAIL|EMAIL|URL|WEB|HP|電話|携帯|直通|本社|支店|営業|総務|経理|人事|広報|開発|企画|技術)$/.test(
    word
  );
