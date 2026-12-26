/**
 * An exhibition, a concert, a workshop: what it is called, when and where. The
 * place it names is somebody else's, so nothing of it is the company or the
 * address on the card. On one line the date gives it away; on several, what
 * stands below 個展「…」 or a date belongs to it as well.
 */
import type { Item } from './divide';
import type { Row } from './sections';

const words = (list: string): string => list.trim().split(/\s+/).join('|');

const MONTH = words(`
  jan(?:uary|uar|vier)? feb(?:ruary|ruar)? f[ée]v(?:rier)? mar(?:ch|s|zo)? m[äa]rz apr(?:il|ile)? avr(?:il)? abr(?:il)? may mai mayo maggio june? juni juin giugno july? juli juillet luglio aug(?:ust)? ao[ûu]t agosto
  sep(?:t(?:ember|embre)?)? o[ck]t(?:ober|obre|ubre)? nov(?:ember|embre)? de[cz](?:ember|embre)? dic(?:iembre|embre)?
`);
/** 2027.1.12, 1/12, 1月12日, 12 Jan, March 12th; but no 1-2-3, and no 12 March Street. */
const DATE =
  `(?:(?<![\\d./-])(?:(?:\\d{4}|'?\\d{2})[年./-] ?\\d{1,2}[月./-] ?\\d{1,2}|\\d{1,2}[月./] ?\\d{1,2})(?![\\d./-]*\\d)日?|` +
  `(?<!\\d)\\d{1,2}(?:st|nd|rd|th|er|\\.)? (?:${MONTH})\\b(?!\\.? (?:st|street|rd|road|ave|avenue|lane|close|way|drive|court)\\b)|` +
  `\\b(?:${MONTH})\\.? \\d{1,2}(?:st|nd|rd|th)?\\b(?! ?\\p{Lu}))`;
const HAS_DATE = RegExp(
  `${DATE}|開催中|開催決定|出展中|出品中|会期中|\\bnow on\\b|\\bon view\\b`,
  'iu'
);
const STARTS_WITH_DATE = RegExp(`^${DATE}`, 'iu');

const KIND_OF_EVENT = words(`
  展 展示会 展覧会 展示即売会 即売会 受注会 ライブ コンサート リサイタル 公演 演奏会 発表会 定期演奏会 朗読会 上映会 舞台 ワークショップ 体験会 セミナー ウェビナー 講演会 講座
  勉強会 説明会 見学会 内覧会 相談会 トークショー トークイベント サイン会 マルシェ フェア フェス フェスティバル フェスタ イベント オープンスタジオ 出店 出展 祭 まつり お祭り
`);
const EVENT_ABROAD = words(`
  exhibition exhibit show shows concert concerts gig gigs recital performance workshop seminar webinar masterclass fair market expo festival screening premiere launch vernissage finissage booth stand
  ausstellung konzert lesung messe auff[üu]hrung exposition concert spectacle atelier exposici[óo]n concierto feria taller mostra concerto fiera
`);
/** 個展「ことばの庭」, Solo show “Tides”: the line begins with what it is. */
const BEGINS = RegExp(
  `^(?:[^ 「『\\d]{0,10}(?:${KIND_OF_EVENT})(?:のお知らせ|のご案内)?(?=$|[ 「『:“"(〜～\\d])|` +
    `(?:[\\p{L}'’]+ ){0,3}(?:${EVENT_ABROAD})\\b)`,
  'iu'
);
const TITLED = /^[「『“"][^」』”"]{2,40}[」』”"] ?/u;
const HAS_KIND = RegExp(
  `(?:${KIND_OF_EVENT})(?=$|[^ァ-ヶー\\p{Script=Han}])|\\b(?:${EVENT_ABROAD})\\b`,
  'iu'
);
const AT_A_PLACE = /会場|於|場所 ?[:：]|にて|で開催|(?:^| )(?:at|@|in|im|chez|en|presso) /iu;

/** 個展「ことばの庭」2027.1.12 – 1.24 於 ギャラリーみほん; Solo show, 12–24 Jan at Example Gallery. */
export const isEvent = (text: string): boolean =>
  HAS_DATE.test(text) &&
  (BEGINS.test(text) ||
    TITLED.test(text) ||
    (STARTS_WITH_DATE.test(text) && (AT_A_PLACE.test(text) || HAS_KIND.test(text))));

const textOf = ({ items }: Row): string => items.map(({ text }) => text).join(' ');
const IS_REACHED = /^(?:mail|url|sns|phone)$/;
/** Somebody, what they do, or a way to reach them: here the event is over. */
const isAboutSomebody = ({ kind, hints, isMaybe }: Item): boolean =>
  IS_REACHED.test(kind) ||
  kind === 'code' ||
  (/^(?:title|dept)$/.test(kind) && !isMaybe) ||
  (/^(?:name|latin|kana)$/.test(kind) && !!(hints?.family || hints?.given));

/** Everything about an event becomes a notice: its lines, and the place that stands below the date. */
export function takeEvents(rows: readonly Row[]) {
  const take = ({ items }: Row) => {
    for (const item of items)
      if (!IS_REACHED.test(item.kind)) Object.assign(item, { kind: 'notice', isMaybe: undefined });
  };
  rows.forEach((row, i) => {
    const [text, next] = [textOf(row), rows[i + 1]];
    const isDated = (one?: Row) => !!one?.items.length && STARTS_WITH_DATE.test(textOf(one));
    const isHead = BEGINS.test(text) || TITLED.test(text);
    if (!row.items.length || !(isEvent(text) || (isHead && isDated(next)))) return;
    if (row.items.some((item) => isAboutSomebody(item) && !IS_REACHED.test(item.kind))) return;
    take(row);
    for (const below of rows.slice(i + 1, i + 5)) {
      if (!below.items.length || (!isDated(below) && below.items.some(isAboutSomebody))) break;
      take(below);
    }
  });
}
