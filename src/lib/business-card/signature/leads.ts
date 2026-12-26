/**
 * What leads to a fact in more words than its label has: Fax - London: +44 …,
 * London office address: …, Email team: …, 夜間専用のFAX 03-…. Such words say
 * whose it is or where, and are nobody's department, job or company.
 */
import { accountIn } from '../lines/handles';
import { saysWhose } from '../lines/label';
import { linkIn } from '../lines/link';
import { mailIn } from '../lines/mail';
import { isPhoneWord, isWhere, kindsIn, kindsOf, type PhoneField } from '../lines/phone-words';
import { isJapanese } from '../text';
import { GAP, Run, type Word } from './cut';
import type { Item, Kind } from './divide';
import { isArea } from './kinds';
import { announced } from './labels';

const IS_FACT = /^(?:mail|url|sns|phone|ext|code|addr)$/;
/** What nobody is certain about, or what says where. */
const IS_LOOSE = /^(?:unknown|notice|rest|latin|kana|name|area|site|label)$/;

/** Whether this word is a label for such a fact. */
const LABELS: Partial<Record<Kind, (word: string) => boolean>> = {
  phone: isPhoneWord,
  mail: (word) => !!mailIn(`${word}: a@example.jp`)?.isLabelled,
  url: (word) => !!linkIn(`${word}: www.example.jp`)?.isLabelled,
  sns: (word) => !!accountIn(`${word}: @a`)?.isLabelled,
  addr: (word) => announced(word)?.what === 'addr',
};

/** Signs inside a label: Fax - London, Address (UK), Mobile/work. */
const INSIDE = /^(?:[-–—:.#&/()[\]{}<>"“”„«»‹›•·→⇒]|\.{2,})$/;
const MOST_WORDS = 6;

const wordsOf = (text: string): string[] =>
  text.split(/[^\p{L}\p{M}\p{N}'’]+/u).filter((word) => !!word);

/** UK, London, team, 2: whose it is, where, or which one. */
const isPlain = (word: string): boolean =>
  saysWhose(word) || isWhere(word) || isArea(word) || /^(?:[A-Z]{2,3}|\d|[Nn][or])$/.test(word);

/** What kind of number these words announce: Fax - London, F (office), but nothing in F. Kern. */
export function kindsLed(said: string): PhoneField[] {
  const [kinds, words] = [kindsIn(said), wordsOf(said)];
  if (kinds.length || !words.every((word) => isPhoneWord(word) || isPlain(word))) return kinds;
  return kindsOf(words.join(' '));
}

/** Nothing between the two but signs that a label may have inside. */
const isBeside = (before: Item, item: Item, words: readonly Word[]): boolean =>
  !IS_FACT.test(before.kind) &&
  words.slice(before.last + 1, item.first).every(({ text }) => INSIDE.test(text)) &&
  words.slice(before.last + 1, item.first + 1).every(({ gap }) => gap < GAP.far);

/** Whether the words `said` in front of a fact with the label `own` lead to it. */
function isLead(front: readonly Item[], said: string, fact: Item, own: string): boolean {
  const isLabel = LABELS[fact.kind]!;
  if (front.some(({ hints }) => hints?.family || hints?.given)) return false;
  if (isJapanese(said + own))
    return (
      !!fact.phone &&
      !own &&
      front.length === 1 &&
      IS_LOOSE.test(front[0].kind) &&
      !!kindsIn(said)[0]
    );
  const words = wordsOf(said);
  if (!words.length || words.length > MOST_WORDS) return false;
  const isLed = [...words, ...wordsOf(own)].some(isLabel);
  if (isLed && words.every((word) => isLabel(word) || isPlain(word))) return true;
  // Fax for orders: +44 …, but Web Designer: www.example.com
  const isAnnounced = !own && words[0].length > 1 && isLabel(words[0]) && /: ?$/.test(said);
  return isAnnounced && front.every(({ kind }) => IS_LOOSE.test(kind));
}

/** Takes the words that lead to a fact out of everything else, and tells a number what they say. */
export function withLeads(items: Item[], words: readonly Word[]): Item[] {
  const none = { hints: undefined, isMaybe: undefined, isProse: undefined };
  const leave = (item: Item) => Object.assign(item, { kind: 'notice', ...none });
  items.forEach((fact, i) => {
    if (!LABELS[fact.kind]) return;
    // Email: maya@example.com (personal)
    const behind = items[i + 1];
    const isAside =
      behind?.first === fact.last + 2 &&
      words[behind.first - 1].text === '(' &&
      words[behind.last + 1]?.text === ')';
    if (isAside && wordsOf(behind.text).every(isPlain)) leave(behind);

    const own = fact.whole.text.slice(0, fact.whole.text.length - fact.text.length);
    let from = i;
    while (from > 0 && isBeside(items[from - 1], items[from], words)) from--;
    for (; from < i; from++) {
      const front = items.slice(from, i);
      const { text: said } = new Run(words.slice(front[0].first, fact.first));
      if (!isLead(front, said, fact, own)) continue;
      // 東京, London office: the heading of an office is still one
      for (const item of front) if (!/^(?:label|site|area)$/.test(item.kind)) leave(item);
      // Fax - office: +44 …, but not Fax and phone, TEL: 03-…
      const kinds = fact.phone && !kindsIn(own).length ? kindsLed(said) : [];
      if (kinds.length) fact.phone = { ...fact.phone!, kinds };
      return;
    }
  });
  // Hiring: senior designer. Behind a word that is no label we know, a job may be anybody's
  items.forEach((item, i) => {
    const before = items[i - 1];
    const isJob = /^(?:company|dept|title)$/.test(item.kind) && !item.isLabelled;
    const isColon = item.first > 1 && words[item.first - 1].text === ':';
    const isSaid = /^(?:unknown|latin|rest)$/.test(before?.kind) && before.last === item.first - 2;
    if (isJob && isColon && isSaid) item.isMaybe = true;
  });
  return items;
}
