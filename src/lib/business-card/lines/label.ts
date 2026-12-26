/**
 * What people hang on the word in front of a number, a mail address or a link.
 * The word itself says what follows. All the rest says whose it is, which one of
 * several, or only leads the eye: 社用携帯：, 【TEL】, Mail（個人）, FAX番号② ……
 *
 * These are pieces of patterns, for folded text.
 */

/** Signs between a label and what it announces: TEL：, FAX｜, 携帯 →, LINE ID＝, 住所……, TEL 〜. */
export const BETWEEN = '(?:[:|/→⇒▶►▸・･=;,、~〜…‥]|[-–—―─_.]{2,})';

export const OPEN = '[([【〔<〈《「]';
export const CLOSE = '[)\\]】〕>〉》」]';

/** TEL1, 電話②, Mobile (2): which one of several it is, and never a part of the number behind it. */
export const COUNTER = '(?:[ .-]?[(#]?(?:[1-9](?![\\p{L}\\p{N}])|[①-⑨❶-❾])\\)?)';

const IN_JAPANESE =
  '(?:(?:会社|個人|社用|私用|業務|仕事|自宅|事務所|店舗|お?店|本社|支社|支店|担当者?|代表|直通|共通|兼用|専用|オフィス|公式|スタジオ|アトリエ|教室|工場|編集部|営業所?|総務|経理|広報|採用|予約|注文|サポート|' +
  'お客様|法人|一般|メイン|サブ|緊急時?|夜間|休日|平日|時間外|国内|海外|日本|PC|パソコン|モバイル|スマホ|携帯|ご?連絡先|お?問い?合わ?せ先?)(?:専用|直通|共通|代表|用)?|' +
  '[\\p{Script=Han}ァ-ヶー]{1,4}用)の? ?';
const IN_LATIN =
  'my|our|the|work|office|business|company|corporate|personal|private|home|direct|main|general|official|studio|shop|store|team|support|sales|press|booking|' +
  'alternative|alternate|other|second|secondary|primary';
/** Whose it is, or what for: 社用携帯, お店のTEL, 担当者直通メール, Work email. */
export const WHOSE = `(?:${IN_JAPANESE}|(?:${IN_LATIN}) )`;
/** The same in front of an account. Direct line and Main line are phones, and no LINE. */
export const WHOSE_ACCOUNT = `(?:${IN_JAPANESE}|(?:my|our|the|official|personal|private|business|work|studio|shop|store|company|team) )`;

const SAYS_WHOSE = RegExp(
  `^(?:${IN_LATIN}|days?|daytime|evenings?|nights?|weekdays?|weekends?|urgent|emergency|emergencies|only|enquiries|inquiries|orders|postal|mailing|billing|shipping|delivery|visiting|visitors|registered|new|for|in|of|and|or)$`,
  'i'
);
/** Whether this word by itself says whose something is, or when it is for: Personal, evenings. */
export const saysWhose = (word: string): boolean => SAYS_WHOSE.test(word);

/** Mail（個人）, 電話（会社）: a few letters, and no number but the hours: 事故受付（24時間）. */
export const ASIDE = '(?: ?\\((?:[^()\\d:@/]{1,12}|24時間[^()\\d:@/]{0,6}|24h)\\))';

/** A label made of `words`: with whose it is, what stands behind it in brackets, and a counter. */
export const withAsides = (words: string): string => `${WHOSE}?(?:${words})${ASIDE}?${COUNTER}?`;
