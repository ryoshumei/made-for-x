/** Accounts: Instagram @mihon, LINE ID: mihon, or a handle alone. */
import { fold, isJapanese, slim } from '../text';
import { ASIDE, BETWEEN, CLOSE, COUNTER, OPEN, WHOSE_ACCOUNT } from './label';
import type { Found, Understood } from './types';

/** Services by the names people use for them, and by their address. */
export const SERVICES: [names: RegExp, title: string, host: RegExp][] = [
  [/instagram|insta|ig|インスタ(?:グラム)?/i, 'Instagram', /(?:^|\.)instagram\.com$/],
  [/twitter|ツイッター|x/i, 'X', /(?:^|\.)(?:x|twitter)\.com$/],
  [/threads/i, 'Threads', /(?:^|\.)threads\.(?:net|com)$/],
  [/line|ライン/i, 'LINE', /(?:^|\.)line\.me$/],
  [/facebook|フェイスブック|fb/i, 'Facebook', /(?:^|\.)facebook\.com$/],
  [/note/i, 'note', /(?:^|\.)note\.com$/],
  [/wechat|微信/i, 'WeChat', /^$/],
  [/tiktok/i, 'TikTok', /(?:^|\.)tiktok\.com$/],
  [/bluesky/i, 'Bluesky', /(?:^|\.)bsky\.app$/],
  [/discord/i, 'Discord', /^$/],
  [/skype/i, 'Skype', /^$/],
  [/kakao ?(?:talk)?|カカオ(?:トーク)?/i, 'KakaoTalk', /^$/],
  [/github/i, 'GitHub', /(?:^|\.)github\.com$/],
  [/qiita/i, 'Qiita', /(?:^|\.)qiita\.com$/],
  [/zenn/i, 'Zenn', /(?:^|\.)zenn\.dev$/],
  [/linkedin/i, 'LinkedIn', /(?:^|\.)linkedin\.com$/],
  [/youtube|ユーチューブ/i, 'YouTube', /(?:^|\.)youtube\.com$/],
  [/pinterest|ピンタレスト/i, 'Pinterest', /(?:^|\.)pinterest\.(?:com|jp)$/],
  [/behance/i, 'Behance', /(?:^|\.)behance\.net$/],
  [/mastodon|マストドン/i, 'Mastodon', /^$/],
  [/telegram/i, 'Telegram', /(?:^|\.)t\.me$/],
  [/weibo|微博/i, 'Weibo', /(?:^|\.)weibo\.com$/],
  [/twitch/i, 'Twitch', /(?:^|\.)twitch\.tv$/],
  [/vimeo/i, 'Vimeo', /(?:^|\.)vimeo\.com$/],
  [/slack/i, 'Slack', /(?:^|\.)slack\.com$/],
  [/soundcloud/i, 'SoundCloud', /(?:^|\.)soundcloud\.com$/],
  [/whats ?app/i, 'WhatsApp', /(?:^|\.)wa\.me$/],
  [/pixiv/i, 'pixiv', /(?:^|\.)pixiv\.net$/],
  [/chatwork|チャットワーク/i, 'Chatwork', /(?:^|\.)chatwork\.com$/],
  [/dribbble/i, 'Dribbble', /(?:^|\.)dribbble\.com$/],
  [/xing/i, 'XING', /(?:^|\.)xing\.com$/],
  [/etsy/i, 'Etsy', /(?:^|\.)etsy\.com$/],
  [/snapchat/i, 'Snapchat', /(?:^|\.)snapchat\.com$/],
  [/tumblr/i, 'Tumblr', /(?:^|\.)tumblr\.com$/],
  [/substack/i, 'Substack', /(?:^|\.)substack\.com$/],
  [/viber/i, 'Viber', /^$/],
  [/zalo/i, 'Zalo', /(?:^|\.)zalo\.me$/],
];
/** Pages somebody may have as well, by their names alone: Facebook · Yelp. */
const ONLY_A_NAME =
  /^(?:yelp|trip ?advisor|houzz|medium|spotify|bandcamp|reddit|quora|patreon|apple podcasts?|podcast|google(?: (?:maps?|reviews?|business|scholar))?|trustpilot|zillow|realtor\.com|glassdoor|crunchbase|research ?gate|orcid|goodreads|imdb|食べログ|ホットペッパー(?:ビューティー)?|楽天|アメブロ|ameba|mixi|ミクシィ)$/i;
/** Whether this is only the name of such a service, with no account behind it. */
export const isService = (word: string): boolean =>
  ONLY_A_NAME.test(word) || RegExp(`^(?:${NAMES})$`, 'i').test(word);
export const NAMES = SERVICES.map(([names]) => names.source).join('|');

/** Instagram: @hanako, LINE ID: hanako, X（旧Twitter）@hanako, or @hanako alone. In folded text. */
export const HANDLE = RegExp(
  `(?<![a-z@.])(?:(${NAMES})(?: ?(?:公式)?(?:アカウント|id))?(?: ?\\((?:旧|元)?(?:twitter|x)\\))? ?:? ?)?(@[\\w.-]*\\w)|` +
    `(?<![a-z@.])(${NAMES})(?: ?(?:公式)?(?:アカウント|id))? ?: ?(?!https?:|www\\.)([\\w.-]*\\w)(?![\\w./])`,
  'i'
);

const ACCOUNT =
  '(?: ?(?:公式|official))?(?: ?(?:アカウント|account|(?:号|號)? ?id|号|號|(?:で)?(?:の)?(?:ご)?(?:予約|相談|登録|お?問い?合わ?せ)|@(?= )))?';
/** Instagram, X（旧Twitter）, Twitter/X, LINE ID. */
const SERVICE = `(?:${NAMES})${ACCOUNT}(?: ?\\((?:旧|元|ex-?|formerly)? ?:? ?(?:twitter|x)\\))?(?: ?[/・] ?(?:${NAMES})${ACCOUNT})?`;
const IN_FRONT = RegExp(
  `^${WHOSE_ACCOUNT}?(${OPEN}?)${WHOSE_ACCOUNT}?(${SERVICE})${ASIDE}?${COUNTER}?${CLOSE}?( ?(?:${BETWEEN} ?)+| [-–—] (?=@)| )?`,
  'iu'
);
const OF_ONE = /^@[\w.-]*\w(?:@[a-z\d-]+(?:\.[a-z\d-]+)+)?_*$/i;
/** Words as well as services: Direct line, a note, a thread. Behind these a space is no sign of an account. */
const ALSO_A_WORD = /^(?:line|note|x|threads|slack|ig|fb|discord)$/i;
/** Note: by appointment only. There a sentence begins, and nobody's account. */
const BEGINS_A_SENTENCE =
  /^(?:by|the|an?|this|that|these|we|our|i|my|you|your|it|its|is|are|no|not|on|in|at|as|if|for|from|to|all|any|only|new|please|some|when|while|until|since|after|before|due|prices?|closed|open|office|clients?|parking|currently|now|also|there|here|with)$/i;
/** Another way to be reached, and nobody's account: LINE/TEL. */
const ALSO_A_LABEL = /^(?:tel|fax|e?-?mail|web|url|hp|phone|mobile|id)$/i;

/** Whether all of this is one account: Instagram: @hanako, LINE ID: hanako, or @hanako alone. */
export function accountIn(piece: string): (Found & { said: string }) | undefined {
  const [label = '', open = '', names = '', space = ''] = IN_FRONT.exec(piece) ?? [];
  const handle = piece.slice(label.length);
  const found = { from: label.length, to: piece.length, isLabelled: !!label };
  // without an @ it takes a sign between the two, the word ID or a pair of brackets, so that
  // it is no number (Direct line: 03-…); and between two spaces letters that only an account has
  const isSet = /[:|=→⇒▶►▸…]/.test(space) || (/(?:id|アカウント|号|號)$/i.test(names) && space);
  const isPlain = /^[a-z\d][a-z\d._-]+$/.test(handle);
  const isCoded = isPlain && /[\d_.-]/.test(handle);
  const isOther = isPlain && (isCoded || !ALSO_A_WORD.test(names));
  const isNamed =
    /^(?=.*[a-z])[\w.-]+$/i.test(handle) &&
    (isSet || ((open || space) && isOther)) &&
    !ALSO_A_LABEL.test(handle) &&
    !(ALSO_A_WORD.test(names) && BEGINS_A_SENTENCE.test(handle)) &&
    // LinkedIn | X | YouTube: one name after the other, and no account
    !isService(handle) &&
    !/^www\.|\.(?:com|net|org|jp)$/i.test(handle);
  if (!OF_ONE.test(handle) && !isNamed) return undefined;
  const service = serviceOf(RegExp(`^(?:${NAMES})`, 'i').exec(names)?.[0]);
  return { ...found, said: [service, handle].filter(Boolean).join(' ') };
}

const IS_NAMED = RegExp(`(?<![\\p{Script=Latin}\\d])(?:${NAMES})(?![\\p{Script=Latin}\\d])`, 'giu');
const IS_SERVICE = RegExp(`^${WHOSE_ACCOUNT}?${SERVICE}$`, 'iu');
/** The services a label names: Instagram for 公式インスタ, WhatsApp for Mobile (WhatsApp). Direct line names none. */
export function servicesIn(label: string): string[] {
  const text = fold(label).trim();
  const isAll = IS_SERVICE.test(text);
  const names = (text.match(IS_NAMED) ?? []).filter((name) => isAll || !ALSO_A_WORD.test(name));
  if (!names.length) return isService(text) ? [text] : [];
  return names.map((name) => serviceOf(name) ?? name);
}

/** The service somebody means by a word such as インスタ. */
export const serviceOf = (name = ''): string | undefined =>
  SERVICES.find(([names]) => RegExp(`^(?:${names.source})$`, 'i').test(name))?.[1];

/** インスタ @mihon, X @mihon → Instagram @mihon, X @mihon. Other text stays as it is. */
export function readHandles(typed: string): Understood {
  const line = { typed, front: slim(typed) };
  const text = fold(typed.replace(/： ?/g, ': '));
  if (!isJapanese(text)) return { ...line, back: text };
  const back = text
    .replace(/公式 ?/g, 'Official ')
    .replace(RegExp(HANDLE, 'gi'), (all, name = '', at, other = '', handle) => {
      const service = serviceOf(name || other);
      return service ? `${service} ${at ?? handle}` : all;
    });
  return isJapanese(back) ? line : { ...line, back };
}
