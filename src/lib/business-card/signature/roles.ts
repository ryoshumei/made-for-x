/**
 * What a piece is by its place. No list knows the words Badaworks, 花と暮らし or
 * Sfeerbeheerder, but people write signatures in the same order everywhere:
 * the company above the name in Japan; elsewhere the job under the name, and
 * the company under the job. Often the mail address says the company's name as
 * well. Only what is still missing is filled in this way, and only from what
 * stands together with the name.
 */
import { isStreet, isTown } from '../lines/address';
import { isJapanese } from '../text';
import type { Item, Placed } from './divide';
import * as kind from './kinds';
import { isNotice } from './notices';
import { domainsIn, isInDomain } from './domains';
import * as names from './names';
import { isInOtherLetters } from './letters';
import { isRelated, SURE, type Somebody } from './people';

export type Role = 'company' | 'dept' | 'title';

/** What stands around a name and is no fact. */
const IN_HEADER =
  /^(?:name|kana|latin|roma|company|dept|title|site|unknown|area|former|label|degree|rest)$/;
const isFact = ({ kind: what }: Item): boolean => /^(?:mail|url|sns|phone|addr|code)$/.test(what);
const isCertain = (item: Item, ...kinds: Role[]): boolean =>
  !item.isMaybe && kinds.some((what) => what === item.kind);

/** 印 behind a name, 様, 株: signs. 灯 and 凪 are names. */
export const IS_SIGN =
  /^[印様殿御拝宛株有名氏姓社役部課係長員住所番号代携電話直内宅自他等計注例済非要可否円年月火水木金土日祝休朝昼夜上下左右前後新旧本支東西南北中外]$/u;

/** Nobody knows it yet, and it can be the name of something: no slogan, no number. */
export function isLoose(item: Item, somebody?: Somebody): boolean {
  const { kind: what, text, hints, isLabelled, isMaybe } = item;
  if (somebody?.names.includes(item) || isLabelled || !/\p{L}/u.test(text)) return false;
  if (item.placed === 'chosen') return false;
  // a word in letters nobody here can read, on the card of somebody who writes in others
  if (isInOtherLetters(text) && somebody?.names.every((name) => !isInOtherLetters(name.text)))
    return false;
  const isOpen =
    what === 'unknown' ||
    (/^(?:company|dept|title)$/.test(what) && isMaybe) ||
    (what === 'rest' && !/\d/.test(text) && !isTown(text)) ||
    what === 'site' ||
    // Azul Marino below somebody whose name is known
    (what === 'latin' && !hints?.given && (!hints?.family || !!somebody?.isKnown)) ||
    // Akosua Prints, Grant Writer: they begin like a name
    (what === 'latin' &&
      !!somebody &&
      (kind.endsWithJob(text) || somebody.names.some((name) => isRelated(item, name)))) ||
    // Emma right above Mio Sato: one word, and nobody has two names of their own
    (what === 'latin' &&
      !!hints?.shape &&
      !!somebody &&
      somebody.points >= SURE &&
      somebody.names.some(({ line }) => Math.abs(line - item.line) < 2)) ||
    (/^(?:name|kana)$/.test(what) &&
      !hints?.family &&
      // 庭 とわ below somebody whose name is certain
      (!hints?.given ||
        (what === 'name' && !!hints.shape && !!somebody && somebody.points >= SURE)));
  if (!isOpen || kind.isSentence(text) || isNotice(text) || kind.isSlogan(text)) return false;
  // Onwards / and upwards
  if (/^(?:and|or|not|with|for|of|by|to|from|in|on|at|und|oder|et|ou|och|og) /.test(text))
    return false;
  if (isJapanese(text))
    return !IS_SIGN.test(text) && [...text].length < 25 && !/[、。]|[をへ][^ ]/u.test(text);
  // Nordic Light, nail room mika: capitals everywhere, or nowhere
  const words = text.split(/[\s/]+/).filter((word) => /\p{L}/u.test(word));
  const small = words.filter((word) => /^\p{Ll}/u.test(word));
  const isBrand = small.length === words.length && words.length < 4;
  return words.length < 7 && (isBrand || small.every((word) => /^\p{Ll}{1,3}$/u.test(word)));
}

/** Little words around a number or a mail address: …の方は, …まで, …にて. */
const AROUND_A_FACT =
  /^(?:まで|迄|から|より|にて|宛て?|または|もしくは|及び|および|かつ|まで(?:お気軽に|どうぞ).*|.{2,14}(?:は|へ|なら|の場合|の際|のとき|時は))$/u;

/**
 * What is left over at the end, and nothing says why: no greeting, no hours, no
 * sign. The person knows what it is.
 */
export function isUnexplained(item: Item, items: readonly Item[], somebody?: Somebody): boolean {
  const { kind: what, text, isLabelled } = item;
  // お急ぎの方は 070-0000-0000 まで
  const isBesideFact = items.some((one) => isFact(one) && one.line === item.line);
  if (isBesideFact && AROUND_A_FACT.test(text)) return false;
  if (isLoose(item, somebody)) return true;
  if (somebody?.names.includes(item) || isLabelled || item.placed === 'chosen') return false;
  if (!/^(?:unknown|latin|kana|name|company|dept|title|rest)$/.test(what)) return false;
  if (!/\p{L}{2}/u.test(text) || text.split(' ').length > 7) return false;
  if (kind.isSentence(text) || isNotice(text) || kind.isSlogan(text)) return false;
  // 月曜休み behind 17:00 - 24:00: beside hours and notices, everything is a part of them
  return !items.some((other) => other.kind === 'notice' && other.line === item.line);
}

/** Château d'Estrées above 33000 Bordeaux: with another company there, it is where others have a street. */
function giveStreets(items: readonly Item[]) {
  items.forEach((item, i) => {
    const next = items[i + 1];
    const hasOther = items.slice(0, i).some((other) => other.kind === 'company' && !other.isMaybe);
    const isTown =
      next?.kind === 'addr' && /^(?:[A-Z]{1,2}-)?\d{4,6} \p{L}[\p{L} '’-]+$/u.test(next.text);
    if (item.kind !== 'company' || !hasOther || !isTown || next.line !== item.line + 1) return;
    const isFirm = kind.latinWords(item.text).some(kind.isLatinForm);
    if (!isJapanese(item.text) && !isFirm) Object.assign(item, { kind: 'rest', isMaybe: true });
  });
}

/**
 * みなも above カフェ&ギャラリー, 美容室 beside 灯: what kind of shop it is and the
 * word that nobody knows are its name together, whichever of them comes first.
 */
function giveShops(items: readonly Item[], somebody?: Somebody) {
  const isFree = (item: Item) => !item.isLabelled && !somebody?.names.includes(item);
  // 事務所：〒150-0041 …
  const isHeading = (item: Item) => {
    const next = items[items.indexOf(item) + 1];
    return item.kind === 'site' && next?.line === item.line && isFact(next);
  };
  const isKind = (item: Item) =>
    isFree(item) &&
    !isHeading(item) &&
    (/^(?:company|dept|site|rest|unknown|kana)$/.test(item.kind) ||
      (item.kind === 'name' && !item.hints?.family)) &&
    kind.isKindOfShop(item.text);
  const hasOther = items.some(
    (item) => item.kind === 'company' && !item.isMaybe && !isKind(item) && !isLoose(item, somebody)
  );
  if (!somebody || hasOther) return;
  // 大工 やまもと, on the card of 山本 源太
  const families = somebody.names.flatMap(({ text }) => text.split(' ').slice(0, 1));
  const trade = items.find((item, i) => {
    const next = items[i + 1];
    const isPair = next?.line === item.line && next.first === item.last + 1;
    return (
      isPair &&
      item.kind === 'title' &&
      isJapanese(item.text) &&
      isFree(item) &&
      isFree(next) &&
      names.isKana(next.text) &&
      families.some((family) => !names.isKana(family) && names.isReading(family, next.text))
    );
  });
  if (trade)
    for (const one of [trade, items[items.indexOf(trade) + 1]])
      Object.assign(one, { kind: 'company', isMaybe: undefined, placed: 'said' });
  if (trade) return;
  const isCalled = (item?: Item) =>
    !!item &&
    isFree(item) &&
    // 相続・遺言・許認可 is what they do
    !/[・/、,].+[・/、,]/.test(item.text) &&
    (isLoose(item, somebody) || isKind(item));
  const give = (...list: Item[]) => {
    for (const one of list)
      Object.assign(one, { kind: 'company', isMaybe: undefined, placed: 'said' });
  };
  items.forEach((item, i) => {
    if (!isKind(item)) {
      // みなも 観葉植物の店, もみほぐし処 ひなた: a branch has a company around it, a shop is one
      const words = item.text.split(' ');
      const isShop = words.length === 2 && words.some(kind.isKindOfShop);
      if (/^(?:dept|unknown)$/.test(item.kind) && isFree(item) && isShop) give(item);
      return;
    }
    const near = [items[i - 1], items[i + 1]].filter(
      (other) => isCalled(other) && Math.abs(other.line - item.line) < 2
    );
    const name =
      near.find((other) => other.line === item.line) ??
      near.find((other) => !isKind(other)) ??
      near[0];
    if (name) give(item, name);
  });
}

/** Brand Designer, and below it Visual identity, packaging and web design: what else is there to say. */
function giveOffers(items: readonly Item[], somebody?: Somebody) {
  if (!items.some((item) => isCertain(item, 'title'))) return;
  const explain = (item: Item) => Object.assign(item, { kind: 'notice', isMaybe: undefined });
  for (const item of items) if (item.isOffer) explain(item);
  // Weddings | Events | Workshops: a row of things, and most of them are nothing anybody knows
  const isThing = (item: Item) =>
    /^(?:unknown|latin|kana|name|company|dept|title|rest)$/.test(item.kind) &&
    !item.isLabelled &&
    !item.hints?.given &&
    !somebody?.names.includes(item) &&
    item.text.split(' ').length < 4;
  for (const line of new Set(items.map((item) => item.line))) {
    const row = items.filter((item) => item.line === line);
    const known = row.filter((item) => isCertain(item, 'company', 'dept', 'title'));
    if (row.length > 2 && row.every(isThing) && known.length < row.length / 2) row.forEach(explain);
  }
}

/** The Old Bakery, 0 High Street: with another company there, it is the name of a house. */
function giveHouses(items: readonly Item[]) {
  items.forEach((item, i) => {
    const next = items[i + 1];
    const hasOther = items.some(
      (other) => other !== item && other.kind === 'company' && !other.isMaybe
    );
    const isInFront =
      next?.kind === 'addr' && next.line === item.line && next.first === item.last + 2;
    const isFirm = kind.latinWords(item.text).some(kind.isLatinForm);
    const isHouse = hasOther || /^the old /i.test(item.text);
    if (item.kind === 'company' && isHouse && isInFront && !isJapanese(item.text) && !isFirm)
      Object.assign(item, { kind: 'rest', isMaybe: true });
  });
}

/**
 * Gives pieces nobody knew a kind, by their place around the name. `items` is
 * everything that belongs to this person, in reading order. Returns those that
 * stand there as well, and still nobody knows them.
 */
export function giveRoles(
  items: readonly Item[],
  somebody: Somebody | undefined,
  /** What stands between two pieces of a line. */
  between: (a: Item, b: Item) => string
): Item[] {
  giveOffers(items, somebody);
  giveStreets(items);
  giveHouses(items);
  giveShops(items, somebody);
  const byLine = new Map<number, Item[]>();
  for (const item of items) byLine.set(item.line, [...(byLine.get(item.line) ?? []), item]);
  const own = somebody?.names ?? [];
  for (const item of own) {
    const line = byLine.get(item.line) ?? [];
    if (!line.includes(item)) byLine.set(item.line, [...line, item]);
  }
  for (const line of byLine.values()) line.sort((a, b) => a.first - b.first);
  // 翻訳・校正: joined like this they are one job, though 校正 may be a department as well.
  // 特任講師・URA, イベント企画・運営: what nobody knows is then the same as the word it hangs on
  for (const line of byLine.values())
    line.forEach((item, i) => {
      const joined = [line[i - 1], line[i + 1]].filter(
        (other, k) =>
          other &&
          isCertain(other, 'title', 'dept') &&
          /^[・･]$/.test(k ? between(item, other) : between(other, item))
      );
      const isWork = joined.some((other) => other.kind === 'title');
      if (isCertain(item, 'dept') && isWork) item.kind = 'title';
      else if (joined.length && isLoose(item, somebody) && !isInDomain(item.text, domainsIn(items)))
        Object.assign(item, {
          kind: isWork ? 'title' : 'dept',
          isMaybe: undefined,
          placed: 'said',
        });
    });
  const lines = [...byLine.keys()].sort((a, b) => a - b);
  if (!lines.length) return [];

  // ---- the lines that stand together with the name, without a fact on them
  const isHeader = (n: number) =>
    byLine
      .get(n)
      ?.every(({ kind: what, text }) => IN_HEADER.test(what) || kind.PRONOUNS.test(text));
  const factLine = lines.find((n) => byLine.get(n)!.some(isFact)) ?? Infinity;
  const nameLines = own.map(({ line }) => line);
  const [start, stop] = nameLines.length
    ? [Math.min(...nameLines), Math.max(...nameLines)]
    : [factLine, factLine];
  // みなも / 〜暮らしに花を〜 / 佐藤 花子: what is only said between two lines separates them no more than a gap
  const isSaidOnly = (n: number) => byLine.get(n)?.every(({ kind: what }) => what === 'notice');
  /** Southern Cross Visas • +61 2 5550 0100: the first line with a fact, and what stands in front of that. */
  const leads: Item[] = [];
  const findLead = (n: number) => {
    const [front, ...facts] = byLine.get(n) ?? [];
    const isApart = facts.length > 0 && /^ ?[•·∙|,、/–—~〜-]|^\s{2}/.test(between(front, facts[0]));
    if (isApart && facts.every(isFact) && isLoose(front, somebody)) leads.push(front);
  };
  const reach = (from: number, step: 1 | -1): number[] => {
    const found: number[] = [];
    let [gaps, said] = [0, 0];
    for (let n = from + step; gaps < 2 && said < 3; n += step) {
      if (isHeader(n)) found.push(n);
      else if (isSaidOnly(n)) said++;
      else if (byLine.has(n)) {
        findLead(n);
        break;
      } else gaps++;
    }
    return found;
  };
  const above = reach(start, -1).reverse();
  const below = nameLines.length ? reach(stop, 1) : [];
  const beside = [...new Set(nameLines)];
  const region = [...above, ...beside, ...below].flatMap((n) => byLine.get(n) ?? []);
  const isAbroad = !region.some(({ text }) => isJapanese(text));
  const has = (what: Role) =>
    region.some((item) => isCertain(item, what)) ||
    (what === 'company' && items.some((item) => isCertain(item, what)));
  // in Japan a department is enough, elsewhere it stands beside a title
  const hasWork = () =>
    region.some((item) => isCertain(item, 'title') || (!isAbroad && isCertain(item, 'dept')));

  // みほんビル right above an address belongs to it
  const isInAddress = (item: Item) => {
    if (item.kind !== 'rest' && item.kind !== 'site') return false;
    const near = items.filter((other) => Math.abs(other.line - item.line) < 2);
    if (isJapanese(item.text))
      return near.some(({ kind: what }) => /^(?:addr|code|phone)$/.test(what));
    // Kestrel Row above 0 Mill Lane, Leeds is a shop, above 10115 Berlin a street
    const isWhole = near.some(({ kind: what, text }) => what === 'addr' && isStreet(text));
    return (
      near.some(({ kind: what }) => /^(?:addr|code)$/.test(what)) &&
      (/\d/.test(item.text) || !isWhole || has('company'))
    );
  };
  const loose = region.filter((item) => isLoose(item, somebody) && !isInAddress(item));
  const works = [...loose, ...leads];
  const isOpen = (item: Item) => loose.includes(item) && isLoose(item, somebody);
  const give = (item: Item | undefined, role: Role, placed: Placed) => {
    if (item) Object.assign(item, { kind: role, isMaybe: undefined, placed });
  };
  const before = above.flatMap((n) => byLine.get(n)!);

  // ---- the company, when a mail address says it, wherever it stands
  const domains = domainsIn(items);
  const letters = (text: string) => kind.plainWord(text).replace(/[^\p{L}\p{N}]/gu, '');
  const isOwnName = (item: Item) => own.some(({ text }) => letters(text) === letters(item.text));
  const isSaid = (item: Item) =>
    isLoose(item, somebody) &&
    !isInAddress(item) &&
    !isOwnName(item) &&
    isInDomain(item.text, domains);
  if (!has('company')) give(loose.find(isSaid) ?? items.find(isSaid), 'company', 'said');

  // ---- 小春日和制作室: a department has a company around it. Without one it is a studio
  if (!items.some(({ kind: what }) => what === 'company') && !before.some(isOpen)) {
    const units = region.filter((item) => isCertain(item, 'dept'));
    const own = units.find(({ text }) => kind.isOwnUnit(text));
    // PIXEL ART DIRECTION: perhaps it is one, and that is a question
    give(own ?? units.find(({ text }) => kind.holdsAName(text)), 'company', own ? 'said' : 'end');
  }
  if (!works.length) return [];

  // ---- 映像作家 / VJ, 英語・フランス語翻訳: beside a job, another one
  for (const item of loose) {
    const line = byLine.get(item.line)!;
    const i = line.indexOf(item);
    const isJoined = [
      [line[i - 1], line[i - 1], item],
      [line[i + 1], item, line[i + 1]],
    ].some(
      ([other, a, b]) =>
        other && isCertain(other, 'title') && /^ ?[/・&+＆＋／･] ?$/.test(between(a, b))
    );
    // Ceramista / Taller Argila are two things
    const isShort = isJapanese(item.text) || !item.text.includes(' ');
    if (!isJoined || !isShort || !isOpen(item) || nameLines.includes(item.line)) continue;
    // Chief Accountant / Kvartet: another job, or where they work. Only they know
    const isDoubtful = isAbroad && !has('company') && i > 0;
    give(item, isDoubtful ? 'company' : 'title', isDoubtful ? 'behind' : 'said');
  }

  // ---- Photography, Design & Illustration, SNS運用代行: what somebody does, when nothing else says it
  if (!hasWork())
    give(
      works.find(
        ({ kind: what, text }) => kind.isDoing(text) || (what === 'title' && !isJapanese(text))
      ),
      'title',
      'said'
    );

  // ---- Grant Writer, below Kim Anderson
  if (!hasWork())
    give(
      works.find(
        (item) => isLoose(item, somebody) && item.kind === 'latin' && kind.endsWithJob(item.text)
      ),
      'title',
      'said'
    );

  // ---- Kaiako / Teacher, with the company elsewhere: one job in two languages
  for (const item of region) {
    const line = byLine.get(item.line)!;
    const next = line[line.indexOf(item) + 1];
    const isPair = next && isCertain(next, 'title') && next.first === item.last + 2;
    if (isPair && isOpen(item) && isAbroad && has('company') && !nameLines.includes(item.line))
      give(item, 'title', 'front');
  }

  // ---- 報道制作局 報道部　デスク: right behind a department, with the company known, a part of it
  for (const item of loose) {
    const line = byLine.get(item.line)!;
    const front = line[line.indexOf(item) - 1];
    const isBehind =
      !!front &&
      isCertain(front, 'dept') &&
      /^\s+$/.test(between(front, item)) &&
      isJapanese(item.text);
    if (isBehind && isOpen(item) && has('company'))
      give(item, item.kind === 'title' ? 'title' : 'dept', 'said');
  }

  // ---- above the name: the company first, and what stands between the two is a part of it
  if (!has('company')) give(before.find(isOpen), 'company', 'above');
  const company = before.findIndex((item) => isCertain(item, 'company'));
  // メディカルアフェアーズ部 / MSL / the name: an abbreviation below the department is what somebody is
  const hasTitle = region.some((item) => isCertain(item, 'title'));
  const isRank = (item: Item) =>
    !hasTitle &&
    /^[A-Z][A-Z&/]{1,5}$/.test(item.text) &&
    before.slice(0, before.indexOf(item)).some((other) => isCertain(other, 'dept'));
  // 助役, 酒匠: it ends like a job, and stands where one does
  const workOf = (item: Item): Role =>
    isRank(item) || (kind.isJob(item.text) && !kind.isPlainWork(item.text)) ? 'title' : 'dept';
  if (company >= 0)
    for (const item of before.slice(company + 1))
      if (isOpen(item)) give(item, workOf(item), 'between');

  // ---- beside it: Jane Doe | Storyteller | Acme
  const place = own[own.length - 1];
  for (const n of beside) {
    const line = byLine.get(n)!;
    const [front, behind] = [
      line.filter((item) => isOpen(item) && item.first < own[0].first),
      line.filter((item) => isOpen(item) && item.first > place.first),
    ];
    if (!has('company') && front.length) give(front.shift(), 'company', 'front');
    for (const item of front) give(item, workOf(item), 'front');
    if (behind.length > 1 && !hasWork()) give(behind.shift(), 'title', 'beside');
    if (!has('company') && (hasWork() || (isAbroad && behind.length === 1)))
      give(behind.shift(), 'company', 'beside');
    else if (has('company') && !hasWork()) give(behind.shift(), 'title', 'beside');
  }

  // ---- below it: the job, then the company
  const after = below.flatMap((n) => byLine.get(n)!);
  const open = () => after.filter(isOpen);
  if (!hasWork() && (open().length > 1 || has('company'))) give(open()[0], 'title', 'below');
  if (!has('company')) {
    const list = open();
    // directly above the address, or the last of them; by itself it is seldom the job
    if (hasWork()) give(list[list.length - 1], 'company', 'last');
    else if (isAbroad) give(list[0], 'company', 'only');
  }
  // ---- in front of a number, with a sign between the two: more than a word for the number
  const lead = leads.find((item) => isLoose(item, somebody));
  if (lead && !has('company')) give(lead, 'company', 'end');
  else if (lead && !hasWork()) give(lead, 'title', 'end');
  // Head of Sales / Nordic Region / Acme Ltd
  const [title, firm] = [
    after.findIndex((item) => isCertain(item, 'title', 'dept')),
    after.findIndex((item) => item.kind === 'company'),
  ];
  if (title >= 0 && firm > title)
    for (const item of after.slice(title + 1, firm)) if (isOpen(item)) give(item, 'dept', 'middle');
  return loose.filter(isOpen);
}
