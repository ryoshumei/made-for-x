/**
 * Where one mail ends and another begins. Below an answer stands the mail it
 * answers, with the signature of somebody else in it; above a signature stands
 * the mail itself, with whatever it talks about. Facts of one part never go
 * with a person of another.
 */
import type { Line } from './cut';
import { Run } from './cut';
import type { Item } from './divide';
import { hasForm } from './kinds';

/** A line and the things on it. */
export interface Row {
  line: Line;
  items: Item[];
}

/** Lines that belong together. */
export interface Section {
  rows: Row[];
  /** It is part of a mail somebody else may have written: below 差出人 or behind >. */
  isQuoted: boolean;
}

const WROTE =
  /(?:\bwrote|\bwrites|schrieb(?: .*)?|a [ée]crit|escribi[óo]|ha scritto|escreveu|schreef(?: .*)?|skrev(?: .*)?|kirjoitti|napisa[łl]\(?a?\)?|пишет|написала?|写道|寫道|のメール|님이 작성|đã viết) ?:?$/iu;
/** 2026年12月1日(火) 10:00 山田 太郎 <taro@example.jp>: and 2026/12/01 10:00, 山田 太郎 <…>: */
const DATED =
  /^(?:20\d{2}年\d{1,2}月\d{1,2}日|20\d{2}[/.-]\d{1,2}[/.-]\d{1,2}).*\d{1,2}:\d{2}.*[:>]$/;
const DIVIDER =
  /(?:original (?:message|appointment)|forwarded (?:message|by)|(?:元の|オリジナル|転送(?:された)?|引用)(?:の)?(?:メッセージ|メール)|weitergeleitete nachricht|urspr[üu]ngliche nachricht|message (?:d['’]origine|transf[ée]r[ée]|original)|mensaje (?:original|reenviado)|messaggio (?:originale|inoltrato)|mensagem (?:original|encaminhada)|(?:原始|转发的?|轉寄的?|轉寄)(?:邮件|郵件)|邮件原件|원본 메[시세]지|전달된 메일)/iu;
/** The first lines of a mail as Outlook repeats them: who, when, to whom, about what. */
const ENVELOPE: [kind: string, words: RegExp][] = [
  [
    'from',
    /^(?:from|差出人|送信者|发件人|發件人|寄件者|寄件人|von|de|da|från|fra|van|보낸 ?사람) ?:/iu,
  ],
  [
    'sent',
    /^(?:sent|date|送信日時|日時|日付|发送时间|發送時間|寄件日期|日期|gesendet|datum|envoy[ée](?: le)?|enviado(?: el)?|fecha|data|inviato|skickat|sendt|보낸 ?날짜) ?:/iu,
  ],
  [
    'to',
    /^(?:to|cc|bcc|宛先|宛て先|收件人|收件者|抄送|副本|an|kopie|[àa]|para|per|till|til|aan|받는 ?사람|참조|reply-to|返信先) ?:/iu,
  ],
  [
    'subject',
    /^(?:subject|re|fw|fwd|件名|主题|主旨|主題|betreff|objet|asunto|oggetto|assunto|[äa]mne|emne|onderwerp|제목|添付ファイル|attachments?) ?:/iu,
  ],
];

const textOf = ({ words }: Line): string => new Run(words).text;
const partOfEnvelope = (text: string): string | undefined =>
  ENVELOPE.find(([, words]) => words.test(text))?.[0];

/** For each line, whether it only says that another mail begins here. */
function heads(rows: readonly Row[]): boolean[] {
  const texts = rows.map(({ line }) => textOf(line));
  const isHead = texts.map(
    (text, i) =>
      (WROTE.test(text) && /\d|@/.test(`${texts[i - 1] ?? ''} ${text}`)) ||
      DATED.test(text) ||
      (DIVIDER.test(text) && text.length < 60 && !/[。!]/.test(text))
  );
  texts.forEach((text, i) => {
    // On Tue, Dec 1, 2026 at 10:00 AM Taro Yamada
    // <taro@example.jp> wrote:
    if (isHead[i] && WROTE.test(text) && !/\d{1,2}[:.]\d{2}|\d{4}/.test(text) && i)
      isHead[i - 1] = true;
    if (partOfEnvelope(text) !== 'from') return;
    let end = i;
    const parts = new Set<string>();
    for (; end < texts.length; end++) {
      const part = partOfEnvelope(texts[end]);
      if (!part && texts[end]) break;
      if (part) parts.add(part);
    }
    if (parts.size > 1) for (let k = i; k < end; k++) isHead[k] ||= !!texts[k];
  });
  return isHead;
}

/** For certain something about a person, and nothing that is only said. */
const isAbout = (item: Item): boolean =>
  /^(?:mail|phone|addr|code|sns)$/.test(item.kind) ||
  (/^(?:company|dept|title|name|roma)$/.test(item.kind) && !item.isMaybe && !item.placed);

/**
 * What stands between two frames, above or below the signature itself: a
 * campaign, an event, a disclaimer. No name and no number is in it, so whatever
 * it says, it is not about the person.
 */
export function bannersIn({ rows }: Section, isOwn: (item: Item) => boolean): Item[] {
  const blocks: Row[][] = [[]];
  for (const row of rows) {
    if (row.line.isFrame) blocks.push([]);
    else blocks[blocks.length - 1].push(row);
  }
  const items = blocks.map((block) => block.flatMap((row) => row.items));
  const isTheirs = (item: Item) => isOwn(item) || isAbout(item);
  return blocks.length > 1 ? items.filter((list) => !list.some(isTheirs)).flat() : [];
}

const below = ({ rows }: Section, isTheirs: (item: Item) => boolean): Item[] => {
  const last = rows.findLastIndex(({ items }) => items.some(isTheirs));
  return rows.slice(last + 1).flatMap(({ items }) => items);
};
/** What stands below the last line that is about the person: a slogan, a quotation. */
export const tailOf = (section: Section, isOwn: (item: Item) => boolean): Item[] =>
  below(section, (item) => isOwn(item) || item.kind === 'url' || isAbout(item));

/**
 * A company or a job below the name and every way to reach somebody. Hardly
 * anybody writes it there, and slogans are full of such words: Two brothers,
 * one workshop. A second one is none, and about the only one the page asks.
 */
export function doubtTheEnd(section: Section, isOwn: (item: Item) => boolean) {
  const isFact = (item: Item) => /^(?:mail|phone|url|addr|code|sns)$/.test(item.kind);
  const isName = (item: Item) => isOwn(item) || /^(?:name|roma)$/.test(item.kind);
  const end = below(section, (item) => isFact(item) || isName(item));
  // the numbers first, and then the name, the title, the company: nothing hangs below the rest here
  if (below(section, isFact).some(isName)) return;
  const isCertain = (item: Item) => !item.isMaybe && !item.placed && !item.isLabelled;
  const above = section.rows.flatMap(({ items }) => items).filter((item) => !end.includes(item));
  for (const item of end) {
    const isFirm = item.kind === 'company' && !hasForm(item.text);
    // 中小企業診断士 may well stand there, We're recruiting a junior illustrator is no job
    const isWork = /^(?:dept|title)$/.test(item.kind) && item.text.split(' ').length > 2;
    if (!isCertain(item) || !(isFirm || isWork)) continue;
    const isKnown = above.some((other) => other.kind === item.kind && !other.isMaybe);
    Object.assign(item, isKnown ? { isMaybe: true } : { placed: 'end' });
  }
}

/** So many sentences may stand inside a signature: a slogan, the opening hours. */
const MOST_SENTENCES = 2;
const isProse = ({ items }: Row): boolean =>
  items.length > 0 && items.every(({ kind, isProse: is }) => is || kind === 'addressee');

/** Where the one a mail is written to works: right above 田中 太郎 様. */
const OF_ADDRESSEE = /^(?:company|dept|title|site|addr|code|rest|area)$/;
function withAddressees(all: readonly Row[]): Row[] {
  const rows = [...all];
  all.forEach(({ items }, i) => {
    if (!items.length || !items.every(({ kind }) => kind === 'addressee')) return;
    for (let k = i - 1; k >= 0 && all[k].items.length; k--) {
      if (!all[k].items.every(({ kind }) => OF_ADDRESSEE.test(kind))) return;
      rows[k] = {
        ...all[k],
        items: all[k].items.map((item) => ({ ...item, kind: 'addressee' as const })),
      };
    }
  });
  return rows;
}

/**
 * The parts of a text that somebody's facts can stand in. The lines between
 * them (差出人: …) come back on their own: they are read, and belong to nobody.
 */
export function sectionsOf(all: readonly Row[]): { sections: Section[]; heads: Row[] } {
  const rows = withAddressees(all);
  const isHead = heads(rows);
  const sections: Section[] = [];
  let section: Section | undefined;
  let between = 0;
  let [isQuoted, isMarked] = [false, false];
  rows.forEach((row, i) => {
    if (isHead[i]) {
      [section, between, isQuoted] = [undefined, 0, true];
      return;
    }
    // behind the head of a quoted mail nothing is known to be ours, unless > says where it ends
    if (row.line.isQuoted) isMarked = true;
    else if (isMarked && !row.line.isBreak) [isMarked, isQuoted] = [false, false];
    const now = isQuoted || row.line.isQuoted;
    if (section && section.isQuoted !== now) [section, between] = [undefined, 0];
    if (!row.items.length) {
      section?.rows.push(row);
      return;
    }
    if (isProse(row)) between++;
    else {
      if (between > MOST_SENTENCES) section = undefined;
      between = 0;
    }
    if (!section) sections.push((section = { rows: [], isQuoted: now }));
    section.rows.push(row);
  });
  return { sections, heads: rows.filter((_, i) => isHead[i]) };
}
