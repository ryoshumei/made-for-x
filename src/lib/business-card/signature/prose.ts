/**
 * What is said in sentences. The small print of a company runs over several
 * lines: "Investment services offered through Fernway Group," and below it "a
 * registered adviser." What goes on from a long line in small letters is a part
 * of it, whatever its words are. And 契約に関するご連絡は …@example.jp へ is one
 * sentence with an address in it, and no contract is anybody's company.
 */
import { isJapanese } from '../text';
import { Run } from './cut';
import type { Item } from './divide';
import * as kind from './kinds';
import type { Row } from './sections';

const textOf = ({ line }: Row): string => new Run(line.words).text;
const isFact = ({ kind }: Item): boolean => /^(?:mail|url|sns|phone|addr|code)$/.test(kind);

/** Many words, and most of them small. */
function isLong(text: string): boolean {
  if (text.length < 45 || isJapanese(text) || /[|•·]/.test(text)) return false;
  const words = text.split(/\s+/).filter((word) => /\p{L}/u.test(word));
  return words.length > 6 && words.filter((w) => /^\p{Ll}/u.test(w)).length >= words.length * 0.4;
}

/** All of the line is said, except for the facts on it. */
function become(row: Row, isOther: (item: Item) => boolean = isFact) {
  for (const item of row.items)
    if (!isOther(item)) Object.assign(item, { kind: 'notice', isMaybe: undefined, isProse: true });
}
/** 株式会社みほん 早瀬 一樹 03-0000-0000 へ: a firm and a whole name are no words of a sentence. */
const isCertain = ({ kind: what, text, hints }: Item): boolean =>
  (what === 'company' && kind.hasForm(text)) ||
  (/^(?:name|latin)$/.test(what) && !!hints?.family && !!hints.given);

/** お急ぎの方は, 契約に関するご連絡は, 夜間の場合, 緊急時: and then comes the number. */
const LEADS_TO =
  /(?:[^ ]{2,}(?:[はへ]|なら|の(?:場合|際|とき|時|方|件))|(?:緊急|夜間|不在|外出|休診|休業|休日|時間外|閉店|故障|事故|トラブル|お急ぎ)[^ ]{0,4}時)[、,:]?$/u;
/** … まで, … へ, … までお気軽にどうぞ */
const GOES_ON = /^(?:まで|迄|へ|にて|宛て?に?)(?:[ 。、!！]|$|[ぁ-ん]|[ごお]\p{Script=Han})/u;

/** Whether the words around a number, a mail address or a link make a sentence with it. */
function isSaidAround({ line, items }: Row): boolean {
  if (!items.some(({ text }) => isJapanese(text))) return false;
  const facts = items.filter(isFact);
  return facts.some((fact, i) => {
    const [before, next] = [facts[i - 1], facts[i + 1]];
    const words = (from: number, to: number) => new Run(line.words.slice(from, to)).text;
    const front = words(before ? before.last + 1 : 0, fact.first);
    const behind = words(fact.last + 1, next ? next.first : line.words.length);
    return LEADS_TO.test(front.trim()) || GOES_ON.test(behind.trim());
  });
}

/** Nobody knows what it is: not in a list, or only by its shape. */
const isLoose = ({ kind: what, isMaybe, hints }: Item): boolean =>
  /^(?:unknown|area)$/.test(what) ||
  (!!isMaybe && /^(?:company|dept|title)$/.test(what)) ||
  (what === 'name' && !hints?.family && !hints?.given);

/**
 * 得意分野：相続・事業承継, 主な仕事：家具の修理: what nobody knows, in front of a
 * colon, says what stands behind it. It is no line of the card itself, and what
 * nobody knows behind it is said by it: 媒体：雑誌／Web／広報誌, 教室：鎌倉・横浜.
 * みほん堂：早瀬 一樹 is a shop and somebody.
 */
function readLabels(row: Row) {
  const { line, items } = row;
  items.forEach((label, i) => {
    const behind = items.slice(i + 1);
    const isPlace = label.kind === 'site';
    if (line.words[label.last + 1]?.text !== ':' || !behind.length) return;
    if (!isLoose(label) && !isPlace && label.kind !== 'notice') return;
    // 教室：鎌倉・横浜: half of a name is a place here, and nobody
    const isSomebody = ({ kind: what, hints }: Item) =>
      /^(?:name|latin)$/.test(what) &&
      (isPlace ? !!hints?.given : !!hints?.family || !!hints?.given);
    if (behind.some((item) => isFact(item) || isSomebody(item))) return;
    const isAll = behind.every(
      (item) =>
        isLoose(item) ||
        /^(?:notice|label)$/.test(item.kind) ||
        (isPlace && (item.kind === 'name' || kind.isSite(item.text) === 'only'))
    );
    if (isAll || isLoose(label)) become({ line, items: isAll ? [label, ...behind] : [label] });
  });
}

const isLittle = ({ kind: what, text }: Item): boolean =>
  what === 'unknown' && /^\p{Ll}{1,3}$/u.test(text);

export function joinProse(rows: readonly Row[]) {
  for (const row of rows)
    if (isSaidAround(row)) become(row, (item) => isFact(item) || isCertain(item));
    else {
      readLabels(row);
      // di Giulia Bianchi, below the name of the trattoria, and not Rue du 8 mai
      const isBefore = (word: Item) =>
        row.items.some(
          ({ kind: what, first }) => first > word.last && /^(?:name|latin)$/.test(what)
        );
      become(row, (item) => !isLittle(item) || !isBefore(item));
    }
  let isOpen = false;
  rows.forEach((row, i) => {
    const text = textOf(row);
    // www.example.com below a long line goes on with nothing
    const below = rows[i + 1];
    const next = below && !(below.items[0] && isFact(below.items[0])) ? textOf(below) : '';
    const isSmall = /^\p{Ll}/u.test(text);
    const goesOn = isOpen && !row.line.isBreak && !isJapanese(text);
    const isBegun = isLong(text) && /^\p{Ll}/u.test(next) && !/[.!?]$/.test(text);
    if (goesOn || isBegun) become(row);
    // the next line goes on, unless this one has ended
    isOpen =
      !row.line.isBreak &&
      !/[.!?:]$/.test(text) &&
      ((goesOn && isSmall) || isLong(text)) &&
      /^\p{Ll}/u.test(next);
  });
}
