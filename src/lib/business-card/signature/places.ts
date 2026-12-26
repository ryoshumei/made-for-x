/**
 * Where somebody works. An address can run over several lines and stand there
 * in two languages, and it is still one place. Two offices with their own
 * numbers are two places, and only one of them fits on a card.
 */
import { hasTown, isTown } from '../lines/address';
import { isJapanese } from '../text';
import type { Item } from './divide';
import * as kind from './kinds';
import { isNotice } from './notices';
import { giveNumbers, isBare, isEmpty, isFarFrom, isNearTo, isPaper, type Place } from './offices';

const isPart = ({ kind: what }: Item): boolean => /^(?:addr|code|rest|area)$/.test(what);

const CODE = /(?<![\d-])\d{3}-\d{4}(?![\d-])/;
const PREFECTURE = /^(?:〒? ?\d{3}-?\d{4} ?)?(?:北海道|東京都|京都府|大阪府|[^\s\d]{2,3}県)/u;
const numbersIn = (text: string): string[] => text.replace(/\d{3}-\d{4}/, '').match(/\d+/g) ?? [];

/** Whether an address in Latin letters can be this one in Japanese. */
function isTranslation(japanese: readonly Item[], latin: readonly Item[]): boolean {
  const [a, b] = [japanese, latin].map((items) => items.map(({ text }) => text).join(' '));
  const [one, two] = [a, b].map((text) => CODE.exec(text)?.[0]);
  const [few, many] = [numbersIn(a), numbersIn(b)].sort((x, y) => x.length - y.length);
  if (one === two && one) return true;
  // 602-0898 and 602-0808: the same block in the same part of the country is one place, and a question
  if (one && two)
    return (
      one.slice(0, 3) === two.slice(0, 3) &&
      few.length > 1 &&
      few.every((number) => many.includes(number))
    );
  return !few.length || few.some((number) => many.includes(number));
}

/** Whether this goes on with the address that stands there. */
function goesOn(parts: readonly Item[], item: Item): boolean {
  const last = parts[parts.length - 1];
  if (!last) return true;
  if (item.line - last.line > 1) return false;
  const before = parts.map(({ text }) => text).join(' ');
  if (item.kind === 'code')
    return !parts.some((part) => part.kind === 'code' || CODE.test(part.text));
  if (item.kind === 'rest' || item.kind === 'area') return true;
  // the code on a line of its own, 東京都渋谷区神南 / 0-0-0, or a city below its street
  if (last.kind === 'code') return !CODE.test(item.text);
  if (CODE.test(item.text) && CODE.test(before)) return false;
  if (isJapanese(item.text))
    return !/\d/.test(before.replace(CODE, '')) && !PREFECTURE.test(item.text);
  const isWhole = CODE.test(before) || hasTown(before);
  return !isWhole || last.line === item.line;
}

/** 第二みなも, グランエスポワール, ライオンズ桜: how houses with flats are called. */
const LIKE_A_HOUSE =
  /^第?[一二三四五1-9]|^(?:グラン|ロイヤル|ライオンズ|ニュー|リバー|アーバン|エスポワール|エステート|ルネ|ドエル|クレスト|フォレスト|ソレイユ|サンライズ|サンハイム|サンシティ|シティ|セントラル|コスモ|スカイ|プラウド|ブランズ|ダイア|ベル|エクセル|ラ[・ ]|ル[・ ]|レ[・ ]|ヴェル|ヴィル|パル|ユニ)|(?:館|荘|ハイム|ヴィレッジ|ビレッジ|フラット|ドーム|エステート|アネックス|イースト|ウエスト|ウェスト|サウス|ノース|[東西南北]口)$/u;

/**
 * The line between 0 Mill Lane and Leeds LS0 0AA, or right below an address that
 * ends with its number, is a part of it: a house may be called anything.
 */
export function findHouses(items: readonly Item[], isWithOthers: (item: Item) => boolean) {
  const isAddress = (item?: Item) => !!item && /^(?:addr|code|rest)$/.test(item.kind);
  items.forEach((item, i) => {
    const [before, next] = [items[i - 1], items[i + 1]];
    const isNameless =
      item.kind === 'unknown' ||
      (/^(?:name|kana|latin)$/.test(item.kind) && !item.hints?.family && !item.hints?.given) ||
      (item.kind === 'company' && !!item.isMaybe);
    if (!isNameless || item.isLabelled || !isAddress(before)) return;
    if (isNotice(item.text) || kind.isGreeting(item.text) || kind.isSentence(item.text)) return;
    // 宴会予約 小暮 翔子: whoever stands beside it works there
    const isAlone = before.line === item.line - 1 && !isWithOthers(item);
    if (!isAlone || isJapanese(before.text) !== isJapanese(item.text)) return;
    const isBetween = isAddress(next) && next.line === item.line + 1 && !CODE.test(next.text);
    const isOpen =
      !isJapanese(before.text) && isBetween && !/\d{4,}|[A-Z]\d.*\d[A-Z]{2}/.test(before.text);
    const isBelow =
      isJapanese(before.text) &&
      before.kind === 'addr' &&
      /\d(?:号|番地?)?$/.test(before.text) &&
      [...item.text].length < 16;
    if (isOpen || isBelow || (isJapanese(before.text) && isBetween && next.kind === 'rest')) {
      Object.assign(item, { kind: 'rest', isMaybe: undefined });
      // サンライズ神南 has the town in its name
      const [, block = ''] = /(\p{Script=Han}{2,4})\d[\d-]*$/u.exec(before.text) ?? [];
      const isOfTown = !!block && item.text.includes(block.slice(-2));
      if (isBelow && !isBetween && !isOfTown && !LIKE_A_HOUSE.test(item.text))
        item.isBelowAddress = true;
    }
  });
}

/** 事務局 〒390-0811 …: where the letters go, and not where somebody works. */
export const isDesk = (text: string): boolean =>
  /^.{0,8}(?:事務局|編集部|受付)$|^(?:ご?連絡先|ご?送付先|お届け先|郵送先|発送先|返送先)$/u.test(
    text
  );

/**
 * 東京アトリエ：東京都…, 葉山アトリエ：神奈川県…: the names of places, when there are
 * two of them, or when the company stands elsewhere. ◇神戸事務所◇ on the line above
 * an address is an office of that company as well.
 */
export function findSites(items: readonly Item[], behind: (item: Item) => string) {
  const isCertain = (item: Item) => item.kind === 'company' && !item.isMaybe;
  const offices = items.filter((item, i) => {
    const [before, next] = [items[i - 1], items[i + 1]];
    return (
      isCertain(item) &&
      !item.isLabelled &&
      before?.line !== item.line &&
      next?.line === item.line + 1 &&
      /^(?:addr|code|phone)$/.test(next.kind) &&
      kind.isSite(item.text) === 'named' &&
      items.some((other) => isCertain(other) && other !== item && kind.hasForm(other.text))
    );
  });
  // by itself it stays on the card, as 大阪支店 does
  for (const item of offices) item.kind = offices.length > 1 ? 'site' : 'dept';
  const isHeading = (item: Item, i: number) => {
    const next = items[i + 1];
    return (
      /^(?:company|dept|unknown|kana)$/.test(item.kind) &&
      !item.isLabelled &&
      next?.line === item.line &&
      /^(?:addr|code|phone)$/.test(next.kind) &&
      /^[:：\])】〕］）]/.test(behind(item)) &&
      !item.text.split(' ').some((word) => kind.isLegalForm(word) || kind.hasLegalForm(word))
    );
  };
  const list = items.filter(isHeading);
  const hasOther = items.some(
    (item) => item.kind === 'company' && !item.isMaybe && !list.includes(item)
  );
  if (list.length < 2 && !hasOther) return;
  for (const item of list) if (item.kind === 'company' || list.length > 1) item.kind = 'site';
}

/** The places among these things, in order. The first one also gets the numbers that stand alone. */
export function placesIn(items: readonly Item[], behind: (item: Item) => string): Place[] {
  const places: Place[] = [];
  let place: Place | undefined;
  const open = (site?: Item, isOnPaper = !!site && isPaper(site.text)): Place => {
    place = { ...(site && { site }), japanese: [], latin: [], numbers: [] };
    if (isOnPaper) place.isOnPaper = true;
    places.push(place);
    return place;
  };
  items.forEach((item, i) => {
    const next = items[i + 1];
    // 受付　東雲 朱里 ☎0797-…: with a name between the two it is no heading
    const isInFront =
      !!next &&
      (next.line === item.line ? next.first - item.last < 4 : next.line - item.line < 2) &&
      /^(?:addr|code|phone)$/.test(next.kind);
    // Edinburgh: 0 George Street
    // [東京] 〒150-0002 東京都…, 東京 〒150-0002 東京都…: the address says the town once more
    const isHeading =
      item.kind === 'area' &&
      isInFront &&
      next.line === item.line &&
      (/^[:：\])】〕］）]|:$/.test(behind(item)) ||
        next.text.includes(item.text) ||
        (isJapanese(item.text) && (CODE.test(next.text) || PREFECTURE.test(next.text))));
    // 〒150-0041 東京都渋谷区神南0-0-0（本社）
    const before = items[i - 1];
    const isBehind =
      !!before &&
      /^(?:addr|rest)$/.test(before.kind) &&
      before.line === item.line &&
      /^[(（]$/.test(behind(before)) &&
      (item.kind === 'site' || (item.kind === 'dept' && !!kind.isSite(item.text)));
    if (isBehind && place && !isEmpty(place)) {
      place.site ??= item;
      return;
    }
    const isSite =
      item.kind === 'site' ||
      isHeading ||
      (item.kind === 'dept' && isInFront && next.kind !== 'phone' && !!kind.isSite(item.text)) ||
      (item.kind === 'dept' &&
        isInFront &&
        next.line === item.line &&
        (!!kind.isSite(item.text) || isDesk(item.text))) ||
      // Paris +33 …, but in 20457 Hamburg | Germany - Phone +49 … it is a part of the address
      (item.kind === 'area' &&
        isInFront &&
        next.line === item.line &&
        next.kind === 'phone' &&
        !(before && before.line === item.line && isPart(before)));
    if (isSite) {
      if (isInFront) open(item);
      return;
    }
    if (item.kind === 'phone') {
      if (item.phone!.kinds.includes('mobile')) return;
      // 本社：045-000-0000 below an address in Tokyo, or beside another office
      const isOfSite = !!item.phone!.note && !!kind.isSite(item.phone!.note);
      if (isOfSite && place && (isFarFrom(item, place) || isBare(place))) open();
      if (!place) return;
      const near = isFarFrom(item, place) && places.find((one) => isNearTo(item, one));
      (near || place).numbers.push(item);
      return;
    }
    if (!isPart(item)) return;
    // 地址：上海市…, and below it 邮编：200040
    const isLast = (parts: readonly Item[]) =>
      item.kind === 'code' && parts.length > 0 && goesOn(parts, item);
    const isOurs =
      isJapanese(item.whole.text) || (!!place && isLast(place.japanese) && !place.latin.length);
    const [own, other] = isOurs
      ? (['japanese', 'latin'] as const)
      : (['latin', 'japanese'] as const);
    // a floor or a city by itself is no address, and belongs to the one beside it
    const isLoose = item.kind === 'rest' || item.kind === 'area';
    // 登記上の住所：…
    const label = item.isLabelled ? item.whole.text.slice(0, -item.text.length) : '';
    if (isPaper(label)) open(undefined, true);
    // London: +44 …, New York: +1 …, and then an address: it need not be the one of the last
    const lastTwo = places.slice(-2);
    const lines = lastTwo.map(({ numbers }) => numbers[0]?.line);
    const isBelowBoth = lastTwo.length === 2 && lastTwo.every(isBare) && lines[1] - lines[0] < 2;
    if (isBelowBoth && !isLoose) open();
    if (!place) {
      if (!isLoose || (next && isPart(next) && next.line - item.line < 2)) open()[own].push(item);
      return;
    }
    if (place[own].length ? goesOn(place[own], item) : isEmpty(place)) place[own].push(item);
    else if (!place[own].length && !isLoose && isTranslation(...pair(own, item, place[other])))
      place[own].push(item);
    else if (!isLoose) open()[own].push(item);
  });
  const all = giveNumbers(places.filter((one) => !isEmpty(one) || one.numbers.length));
  if (!all.every(isEmpty)) return all;
  // Santiago, Chile: with no other address there, that is where to find somebody
  const town = items.find(
    ({ kind: what, text }) => /^(?:rest|area|unknown|latin)$/.test(what) && isTown(text)
  );
  return town ? [...all, { japanese: [], latin: [town], numbers: [] }] : all;
}
const pair = (own: 'japanese' | 'latin', item: Item, other: Item[]): [Item[], Item[]] =>
  own === 'japanese' ? [[item], other] : [other, [item]];
