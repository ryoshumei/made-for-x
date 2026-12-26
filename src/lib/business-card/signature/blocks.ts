/**
 * An address in Latin letters over several lines. The street is on one of
 * them, the postcode or the town on a later one, and what stands between the
 * two belongs to it, whatever it is called: Te Aro, Andheri East, Milton Keynes.
 */
import { hasTown, isHouse, isStreet, isTown, placeIn } from '../lines/address';
import { countryOf } from '../lines/countries';
import { isPhoneWord } from '../lines/phone-words';
import { isJapanese } from '../text';
import { GAP, Run } from './cut';
import type { Item } from './divide';
import * as kind from './kinds';
import type { Row } from './sections';

const isPart = ({ kind: what }: Item): boolean => /^(?:addr|rest|code|area)$/.test(what);
const textOf = ({ line }: Row): string => new Run(line.words).text;

/** 00000 dijon, 0000, C0000AAA Buenos Aires, D00 X000: the line with the postcode. */
const CODE_LINE =
  /^(?:(?:CEP|C\.?P\.?|PLZ|ZIP|PIN|Postcode|Postal code) ?:? ?)?(?:(?:[A-Z]{1,3}-)?\d{4,6}|(?:[A-Z]{2}-)?\d{3} \d{2,3}|\d{2}-\d{3}|\d{5}-\d{3}|\d{4}-\d{3}|\d{4} ?[A-Z]{2}|[A-Z]\d{4}[A-Z]{3}|[A-Z]\d[\dW] ?[A-Z\d]{4})(?:,? \p{L}[\p{L}\d .,'’/()-]{0,40})?$/u;
const isCodeLine = (text: string): boolean => CODE_LINE.test(text) && !isStreet(text);
const BARE_CODE = /^(?:\d{3,6}|\d{3} \d{2,3})$/;
/** Northmoor 0000: a town, and its code behind it. */
const isTownLine = ({ line, items }: Row, text: string): boolean =>
  /^\p{Lu}[\p{L} .'’-]{2,30},? \d{4,6}$/u.test(text) &&
  line.words.length < 5 &&
  !isStreet(text) &&
  !items.some(({ kind: what }) => /^(?:notice|phone|label)$/.test(what)) &&
  !NUMBERED.test(text);
/** Room 0000, Office 0000: these digits are no town's. */
const NUMBERED =
  /^(?:room|office|suite|unit|shop|floor|level|box|po box|ext|extension|poste|pin|id|no|nr)\b/i;

/** It says which town the address is in. */
const isComplete = (text: string): boolean => hasTown(text) || !!countryOf(text);

/** A line of an address that doesn't end there: a street with its number, a floor, a box. */
const isBegun = ({ items }: Row): boolean =>
  items.length > 0 &&
  items.every((item) => isPart(item) && !isJapanese(item.text)) &&
  items.some(
    ({ kind: what, text }) =>
      what === 'addr' || (what === 'rest' && (/\d/.test(text) || isStreet(text)))
  );

/** Nobody knows what it is, or it is called like somebody or some company, and has no number. */
const canStandBetween = (row: Row): boolean =>
  row.items.length > 0 &&
  row.items.every(
    ({ kind: what, text, isLabelled }) =>
      /^(?:unknown|latin|company|area|rest|code)$/.test(what) &&
      !isLabelled &&
      !isJapanese(text) &&
      !kind.latinWords(text).some(kind.isLatinForm)
  ) &&
  row.line.words.length < 9 &&
  !/\d{4}/.test(textOf(row)) &&
  !kind.isSentence(textOf(row));

/** All of the line is one part of the address, or all that stands in front of a number or a name. */
function join(row: Row, count = row.items.length) {
  const { words, n } = row.line;
  const isAll = count === row.items.length;
  const upTo = isAll ? words : words.slice(0, row.items[count - 1].last + 1);
  const [first, last] = [
    upTo.findIndex(({ isWord }) => isWord),
    upTo.findLastIndex(({ isWord }) => isWord),
  ];
  const whole = new Run(words.slice(first, last + 1));
  const { raw, text } = whole;
  row.items.splice(0, count, {
    ...{ kind: 'rest' as const, line: n, first, last, whole, raw, text, at: whole.at(), cost: 1.5 },
  });
}

/** Signs that stand inside an address, and separate no two things: No: 0, Şişli/İstanbul. */
const INSIDE = /^[,.\-–—/()#&:°'’"]$/;
const FACT = /^(?:mail|url|sns|phone|ext|notice|label|addressee)$/;
const isSomebody = ({ hints }: Item): boolean => !!hints?.given && !!hints.family;

/** 75012 Paris - Tél. 01 99 00 00 26: how many pieces of the line come before one that is no part of a place. */
function countUpToFact({ items }: Row): number {
  const at = items.findIndex(
    (item) => FACT.test(item.kind) || isSomebody(item) || (item.kind === 'title' && !item.isMaybe)
  );
  return at < 0 ? items.length : at;
}
/** Calle 5 de Mayo No. 000: a number of the house, and of no register. */
const IS_NUMBERED =
  /^(?!.*(?:regist|licen|\b(?:vat|tax|reg|charity|company|permit|cert|member|gst)\b)).*(?:^| )(?:no|n[°º]|nr|n[uú]m)\.? ?\d[\d/-]*$/i;

/**
 * Plot 00, MIDC Industrial Area, Mumbai 400 093: what stands on a line between
 * two parts of an address is a part of it as well, and no department. So is what
 * follows the last one behind a comma, and a number in front of the first.
 */
export function joinOnLine(rows: readonly Row[]) {
  const hasFirm = rows.some(({ items }) =>
    items.some(({ kind: what, isMaybe }) => what === 'company' && !isMaybe)
  );
  const isAnchor = ({ kind: what, text }: Item) =>
    what === 'addr' || what === 'code' || (what === 'rest' && (/\d/.test(text) || isStreet(text)));
  /** Nobody knows it, or not for certain. */
  const isOpen = (item: Item) =>
    !item.isLabelled &&
    !isSomebody(item) &&
    !isPhoneWord(item.text.split(' ')[0]) &&
    !/^(?:wa|fono)$/i.test(item.text) &&
    !kind.isSentence(item.text) &&
    (/^(?:unknown|latin|area|rest|code)$/.test(item.kind) ||
      (item.kind === 'company' &&
        (!!item.isMaybe || !!countryOf(item.text) || !!placeIn(item.text))));

  for (const { line, items } of rows) {
    const { words } = line;
    const between = (a: Item, b: Item) => words.slice(a.last + 1, b.first);
    const isApart = (a: Item, b: Item) =>
      [...between(a, b), words[b.first]].some(({ gap }) => gap >= GAP.far) ||
      between(a, b).some(({ text }) => !INSIDE.test(text));
    const isUsable = (item?: Item): item is Item =>
      !!item &&
      (!FACT.test(item.kind) || (item.kind === 'notice' && IS_NUMBERED.test(item.text))) &&
      !isJapanese(item.text);
    const textOf_ = (from: number, to: number) =>
      new Run(words.slice(items[from].first, items[to].last + 1)).text;

    for (let i = 0; i < items.length; i++) {
      if (!isUsable(items[i]) || !isAnchor(items[i])) continue;
      let [first, last] = [i, i];
      for (let k = i + 1; isUsable(items[k]) && !isApart(items[k - 1], items[k]); k++) {
        // 0 Mill Lane, Leeds LS0 0AA / 0 High Street, York YO0 0AA are two
        const isOther = items[k].kind === 'addr' && hasTown(textOf_(first, last));
        if (isOther && hasTown(items[k].text)) break;
        if (isAnchor(items[k]) || items[k].kind === 'area' || isTown(items[k].text)) last = k;
      }
      while (isUsable(items[last + 1]) && !isApart(items[last], items[last + 1])) {
        const [end, next] = [items[last], items[last + 1]];
        // H-0000 Szeged, Kárász u. 0.
        const isEnd = !between(end, next).length && /\d/.test(next.text) && next.kind === 'unknown';
        // Lewes BN7 0AA - Imogen Clarke: with the town known, a name is somebody's
        const isName = !!next.hints?.given && / /.test(next.text) && hasTown(textOf_(first, last));
        if (!isEnd && (!isOpen(next) || isAnchor(next) || isName)) break;
        last++;
      }
      while (isUsable(items[first - 1]) && !isApart(items[first - 1], items[first])) {
        const [front, { text }] = [items[first - 1], items[first]];
        const isBeside = !between(front, items[first]).length;
        const isNumber = (/\d/.test(front.text) && isOpen(front)) || front.kind === 'rest';
        const isHouseName = front.kind === 'site' && /^the /i.test(front.text);
        // Im Zentrum 0, 9000 St. Gallen: the number has to be of something
        const isCut = /^\d+[a-z]?(?:,|$)/i.test(text) && !front.isLabelled && !isSomebody(front);
        // Bağdat Caddesi No: 000/0
        const isJoined =
          isBeside || !between(front, items[first]).some(({ text: sign }) => /^[,–—-]$/.test(sign));
        // Contoh Jaya Sdn Bhd 0, Jalan Ampang: the firm is no street
        const isFirm = front.kind === 'company' && (!front.isMaybe || kind.hasForm(front.text));
        const isOurs =
          !isFirm &&
          ((isJoined && isCut) || (isBeside ? hasFirm && isOpen(front) : isNumber || isHouseName));
        if (!isOurs) break;
        first--;
      }
      if (first === last) continue;
      const whole = new Run(words.slice(items[first].first, items[last].last + 1));
      const [a, b] = [items[first], items[last]];
      const from = a.isLabelled ? a.whole.text.length - a.text.length : 0;
      const to = whole.text.length - (b.whole.text.endsWith(b.text) ? 0 : 1);
      const text = whole.text.slice(from, to);
      const isWhole =
        items.slice(first, last + 1).some(({ kind: what }) => what === 'addr') ||
        placeIn(text) === 'whole';
      items.splice(first, last - first + 1, {
        ...{ kind: isWhole ? 'addr' : 'rest', line: line.n, first: a.first, last: b.last },
        ...{ whole, raw: whole.raw.slice(from, to), text, at: whole.at(from, to) },
        ...{ cost: 1.5, ...(a.isLabelled && { isLabelled: true }) },
        ...(!isWhole && { isMaybe: true as const }),
      });
      i = first;
    }
  }
}

/** Joins what stands between the street and the town. Nothing else is known yet, not even who writes. */
export function joinAddresses(rows: readonly Row[]) {
  for (let start = 0; start < rows.length; start++) {
    if (!isBegun(rows[start])) continue;
    let end = start;
    let isOpen = !isComplete(textOf(rows[start]));
    for (let next = start + 1; isOpen && next < rows.length && next < end + 4; next++) {
      const row = rows[next];
      const count = countUpToFact(row);
      const isCut = count > 0 && count < row.items.length;
      const text = isCut
        ? new Run(row.line.words.slice(0, row.items[count - 1].last + 1)).text
        : textOf(row);
      if (!row.items.length || isJapanese(text)) break;
      const isAll = row.items.every(isPart);
      const isOther = isAll && isStreet(text) && /(?:^|[ ,])\d+[a-z]?(?=[ ,]|$)/i.test(text);
      if (isCodeLine(text) || isTownLine(row, text) || (isAll && !(isOther && next > end + 1))) {
        for (const between of rows.slice(end + 1, next)) join(between);
        if (!isAll && !(isCut && row.items.slice(0, count).every(isPart)))
          join(row, isCut ? count : undefined);
        end = next;
        isOpen = !isComplete(text);
      } else if (!canStandBetween(row)) break;
    }
    // Cape Town / 0000: the code on a line of its own
    const [last, below] = [rows[end], rows[end + 1]];
    const isWithout =
      end > start && !rows.slice(start, end + 1).some((row) => hasTown(textOf(row)));
    if (isWithout && last && below && BARE_CODE.test(textOf(below))) join(rows[++end]);
    start = end;
  }
}

/**
 * What else belongs to an address, now that the name is known: Haus Linde right
 * above the street, Santiago right below it, Rose Ward in front of the hospital.
 */
export function findFronts(items: readonly Item[]) {
  const become = (item: Item) => Object.assign(item, { kind: 'rest', isMaybe: undefined });
  const isFree = ({ kind: what, isLabelled, text }: Item) =>
    (/^(?:unknown|latin|company)$/.test(what) || (what === 'site' && /^the /i.test(text))) &&
    !isLabelled &&
    !isJapanese(text);
  const isFirm = ({ text }: Item) => kind.latinWords(text).some(kind.isLatinForm);
  const isAlone = (item: Item) =>
    items.every((other) => other === item || other.line !== item.line);
  const hasOther = (item: Item) =>
    items.some((other) => other !== item && other.kind === 'company' && !other.isMaybe);

  items.forEach((item, i) => {
    if (!isPart(item) || isJapanese(item.text)) return;
    // Rose Ward, Mihon Hospital, Leeds LS0 0AA: with commas between them they are one address
    let first = i;
    const isJoined = (a: Item, b: Item) => a.line === b.line && b.first === a.last + 2;
    while (first && isJoined(items[first - 1], items[first]) && !isPart(items[first - 1])) {
      const front = items[first - 1];
      const isOurs = isFree(front) && !isFirm(front) && hasOther(front);
      if (!isOurs) break;
      become(front);
      first--;
    }
    // The Old Dairy / Mihon Farm / 0 Mill Lane
    if (!/\d/.test(item.text) && !isStreet(item.text)) return;
    for (let k = first - 1; k >= 0; k--) {
      const above = items[k];
      const isNext = items[k + 1].line - above.line === 1 && isAlone(above);
      if (!isNext || !isFree(above) || isFirm(above) || !hasOther(above)) break;
      if (!isHouse(above.text)) break;
      become(above);
    }
  });

  // 0 Avenida Mihon / Santiago: what stands alone below a street without a town is the town
  items.forEach((item, i) => {
    const next = items[i + 1];
    if (!isPart(item) || isJapanese(item.text) || !isStreet(item.text)) return;
    if (!next || next.line !== item.line + 1 || !isAlone(next) || !isFree(next)) return;
    const block = items.filter((other) => isPart(other) && Math.abs(other.line - item.line) < 3);
    const isOpen = !block.some((part) => isComplete(part.text) || part.kind === 'area');
    const words = next.text.split(' ');
    const isTown =
      words.length < 4 &&
      words.every((word) => /^\p{Lu}[\p{L}.'’-]+$/u.test(word)) &&
      !(next.hints?.given && words.length > 1) &&
      !kind.isJob(next.text) &&
      !kind.isDepartment(next.text);
    if (isOpen && isTown && next.kind !== 'company' && hasOther(next)) become(next);
  });
}
