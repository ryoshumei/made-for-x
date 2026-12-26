/**
 * Greg Paulson Paulson Landscaping; Holt Surveying, 00 King Street, Bristol;
 * PLUM STREET 営業部: one thing on its line, or two. The line alone can't say it
 * (./divide). The rest of the text can: whether somebody else is named there, or
 * another company.
 */
import { isHouse, isStreet, isTown } from '../lines/address';
import { isJapanese } from '../text';
import { GAP, Run } from './cut';
import type { Item } from './divide';
import { isKindOfShop, latinWords } from './kinds';
import type { Row } from './sections';
import { isClearWork } from './torn';

/** A part of an address for certain; WaterBridge Ghana only has the word for one in it. */
const isPlace = ({ kind, text }: Item): boolean =>
  /^(?:addr|code|area)$/.test(kind) ||
  (kind === 'rest' && (/\d/.test(text) || isStreet(text) || isTown(text) || isHouse(text)));
const isSomebody = ({ kind, hints }: Item): boolean =>
  /^(?:name|latin)$/.test(kind) && !!(hints?.given || hints?.family);

/** Whether what stands in front of the address, or in the company, is missing everywhere else. */
function isOfTwo(item: Item, others: readonly Item[]): boolean {
  const parts = item.apart ?? [];
  const isThere = (what: Item['kind']) =>
    others.some(({ kind, isMaybe }) => kind === what && !isMaybe);
  // PLUM STREET 営業部: with no company anywhere, that is what stands in front of the department
  if (item.kind === 'dept') return parts.length > 1 && !isThere('company');
  if (item.kind === 'addr') {
    const front = parts.filter((part) => !isPlace(part));
    return (
      front.length > 0 &&
      front.length < parts.length &&
      front.every((part) => {
        if (part.kind === 'title' || part.kind === 'dept') return !isThere(part.kind);
        return isSomebody(part) ? !others.some(isSomebody) : !isThere('company');
      })
    );
  }
  // Paolo Ferri Studio Tecnico Ferri, but Anton Kern Musterstadt GmbH is all of it
  const [person, ...rest] = parts;
  if (!person || !isSomebody(person) || others.some(isSomebody)) return false;
  const words = latinWords(person.text);
  return rest.some(({ text }) => latinWords(text).some((word) => words.includes(word)));
}

/**
 * 橋本 デザイン, with no company anywhere: a name nobody knows and a word that firms
 * end with are one piece. 広報 says what somebody does, and デザイン 橋本 who does it.
 */
function joinFirms(rows: readonly Row[]) {
  const all = rows.flatMap(({ items }) => items);
  if (all.some(({ kind, isMaybe }) => kind === 'company' && !isMaybe)) return;
  for (const { line, items } of rows)
    for (let i = 0; i + 1 < items.length; i++) {
      const [front, work] = [items[i], items[i + 1]];
      const isName =
        !front.isLabelled &&
        isJapanese(front.text) &&
        (front.kind === 'unknown' || (/^(?:name|kana)$/.test(front.kind) && !front.hints?.given));
      const isWork = /^(?:dept|title)$/.test(work.kind) && !work.text.split(' ').some(isClearWork);
      const isBeside =
        work.first === front.last + 1 && line.words[work.first].gap <= GAP.space && !items[i + 2];
      if (!isName || !isWork || !isBeside || i > 0) continue;
      const whole = new Run(line.words.slice(front.first, work.last + 1));
      const { raw, text } = whole;
      items.splice(i, 2, {
        ...{ kind: 'unknown', line: line.n, first: front.first, last: work.last },
        ...{ whole, raw, text, at: whole.at(), cost: 3 },
      });
    }
}

/**
 * ボタンと糸の店 わたげ, with somebody else named below it: what kind of shop it is
 * says nothing without the word right beside it, and that word is nobody's name.
 */
function joinShops(rows: readonly Row[]) {
  const all = rows.flatMap(({ items }) => items);
  const isNobody = ({ kind, hints, isLabelled }: Item) =>
    /^(?:name|kana|unknown)$/.test(kind) && !hints?.family && !hints?.given && !isLabelled;
  for (const { line, items } of rows)
    for (let i = 0; i + 1 < items.length; i++) {
      const pair = [items[i], items[i + 1]];
      const shop = pair.find(({ kind, text }) => kind === 'company' && isKindOfShop(text));
      const name = pair.find((item) => item !== shop);
      const isBeside =
        pair[1].first === pair[0].last + 1 && line.words[pair[1].first].gap <= GAP.wide;
      if (!shop || !name || !isBeside || !isNobody(name) || !isJapanese(name.text)) continue;
      if (!all.some((item) => !pair.includes(item) && isSomebody(item))) continue;
      const whole = new Run(line.words.slice(pair[0].first, pair[1].last + 1));
      const { raw, text } = whole;
      items.splice(i, 2, {
        ...{ kind: 'company', line: line.n, first: pair[0].first, last: pair[1].last },
        ...{ whole, raw, text, at: whole.at(), cost: 1 },
      });
    }
}

const isFirm = ({ kind, isMaybe }: Item): boolean => kind === 'company' && !isMaybe;
const isReached = ({ kind }: Item): boolean => /^(?:mail|url|sns|phone)$/.test(kind);

/**
 * 『月刊 旅と暮らし』編集長, 軽音サークル「Night Owls」部長, with the company on another line:
 * what somebody is the head of is a part of the title. Without one it is where they work.
 */
function joinQuoted(rows: readonly Row[]) {
  const all = rows.flatMap(({ items }) => items);
  for (const { line, items } of rows)
    for (const job of [...items]) {
      const { words } = line;
      const close = job.first - 1;
      const open = words.findLastIndex(({ text }, i) => i < close && /^[「『]$/.test(text));
      const isBehind = /^[」』]$/.test(words[close]?.text) && !words[job.first].gap;
      if (job.kind !== 'title' || !isBehind || open < 0) continue;
      const inside = items.filter(({ first, last }) => first > open && last < close);
      const isNamed = inside.length > 0 && !inside.some((item) => isPlace(item) || isReached(item));
      if (!isNamed || !all.some((item) => !inside.includes(item) && isFirm(item))) continue;
      const front = items.find(({ last }) => last === open - 1);
      const isJoined = !words[open].gap && (front?.kind === 'unknown' || !!front?.isMaybe);
      const own = [...(isJoined ? [front!] : []), ...inside, job];
      const first = isJoined ? front!.first : open;
      const whole = new Run(words.slice(first, job.last + 1));
      const { raw, text } = whole;
      items.splice(items.indexOf(own[0]), own.length, {
        ...{ kind: 'title', line: line.n, first, last: job.last },
        ...{ whole, raw, text, at: whole.at(), cost: 1 },
      });
    }
}

/** 浅見 遥（第一東京弁護士会）, and a company on another line: what else they belong to. */
function leaveBrackets(rows: readonly Row[]) {
  for (const { line, items } of rows)
    items.forEach((item, i) => {
      const { words } = line;
      const isInside = words[item.first - 1]?.text === '(' && words[item.last + 1]?.text === ')';
      const isBehindName = !!items[i - 1] && isSomebody(items[i - 1]);
      const hasOther = rows.some((row) => row.line !== line && row.items.some(isFirm));
      if (isFirm(item) && isInside && isBehindName && hasOther)
        Object.assign(item, { kind: 'notice', isProse: true });
    });
}

/** みほん総合病院, and below it 循環器内科: a clinic by itself, and here a part of the hospital. */
function giveWards(rows: readonly Row[]) {
  const all = rows.flatMap(({ items }) => items);
  const isHospital = ({ text }: Item) => /(?:病院|医療センター|医大|医科大学|大学)$/.test(text);
  if (!all.some((item) => isFirm(item) && isHospital(item))) return;
  for (const item of all)
    if (isFirm(item) && /^[\p{Script=Han}ァ-ヶー・]+科$/u.test(item.text)) item.kind = 'dept';
}

/** Takes such pieces apart where the rest of the text has nobody else, or no other company. */
export function takeApart(rows: readonly Row[]) {
  joinFirms(rows);
  joinShops(rows);
  joinQuoted(rows);
  leaveBrackets(rows);
  giveWards(rows);
  const all = rows.flatMap(({ items }) => items);
  for (const { items } of rows)
    items.splice(
      0,
      items.length,
      ...items.flatMap((item) => {
        const isApart =
          item.apart &&
          isOfTwo(
            item,
            all.filter((other) => other !== item)
          );
        return isApart ? item.apart! : [item];
      })
    );
}
