/**
 * Who a signature is about. Every name in it is weighed by what speaks for it:
 * a family name somebody knows, a reading or a Latin spelling that fits, a mail
 * address that agrees, the label 氏名, the place behind a title. One person can
 * stand there in three spellings, and two people are never made into one.
 */
import { isJapanese } from '../text';
import { Run } from './cut';
import type { Item } from './divide';
import { domainsIn, isInDomain } from './domains';
import * as kind from './kinds';
import { RUNS_IT } from './notices';
import { isInOtherLetters, isSpelledAlike } from './letters';
import * as names from './names';
import type { Row, Section } from './sections';

export interface Somebody {
  /** Every way the name is written, in reading order. */
  names: Item[];
  /** How much speaks for it. */
  points: number;
  /** Not only by its place: a list has the name, a label says so, or a mail address does. */
  isKnown: boolean;
}

/** From here on a name is certain, as long as no other comes close. */
export const SURE = 4;
/** How far ahead of the next one it has to be. */
export const AHEAD = 2;
/** Enough when nobody else could be meant: its place under a title. */
export const ENOUGH = 2;

const isName = ({ kind: what }: Item): boolean =>
  what === 'name' || what === 'kana' || what === 'latin' || what === 'roma';
const isWork = ({ kind: what }: Item): boolean => what === 'title' || what === 'dept';
const lettersOf = (name: string): string => kind.plainWord(name).replace(/[\s・.,'’=＝-]/g, '');

/** What stands on the same line, and on the ones above and below when nothing is between. */
class Around {
  constructor(readonly rows: readonly Row[]) {}
  rowOf = (item: Item): Row => this.rows.find(({ line }) => line.n === item.line)!;
  /** The line above or below, if there is something on it. */
  next = (item: Item, step: 1 | -1): Item[] => {
    const at = this.rows.findIndex(({ line }) => line.n === item.line);
    const row = this.rows[at + step];
    return row && Math.abs(row.line.n - item.line) === 1 ? row.items : [];
  };
  isNear = (a: Item, b: Item): boolean => Math.abs(a.line - b.line) < 2;
  /** Nothing but greetings stands above it. */
  isFirst = ({ line }: Item): boolean =>
    this.rows
      .filter((row) => row.line.n < line)
      .every(({ items }) => items.every((item) => item.kind === 'notice' || item.kind === 'label'));
}

/** 佐藤（さとう）, 佐藤 / Sato: nothing but signs between the two. */
const isBeside = (a: Item, b: Item, row: Row): boolean => {
  if (a.line !== b.line) return false;
  const [one, two] = a.first < b.first ? [a, b] : [b, a];
  return !row.line.words.slice(one.last + 1, two.first).some(({ isWord }) => isWord);
};

/** 鷹巣 つかさ たかのす つかさ: right behind the name, and in two parts as well. */
const isPair = (name: Item, kana: Item): boolean =>
  kana.first === name.last + 1 && /^[^ ・]+[ ・][^ ・]+$/.test(kana.text);

/** 小鳥遊 遊（たかなし ゆう）: in brackets it can only be the reading. */
const isInBrackets = (item: Item, around: Around): boolean => {
  const { words } = around.rowOf(item).line;
  return /^[([【〔<《]$/.test(words[item.first - 1]?.text ?? '');
};

/** 萩原 嗣郎（Shiro Hagiwara）, or with a stroke between them. */
const isGivenTwice = (name: Item, latin: Item, around: Around): boolean => {
  const { words } = around.rowOf(name).line;
  const [one, two] = name.first < latin.first ? [name, latin] : [latin, name];
  if (!isBeside(one, two, around.rowOf(name)) || !isTwoWords(latin)) return false;
  if (isInBrackets(two, around)) return true;
  const isStroke = words.slice(one.last + 1, two.first).some(({ text }) => /^[/|]$/.test(text));
  return isStroke && names.isAlike(name.text, latin.text);
};

/** Иван Петров / Ivan Petrov; ณัฐ วงศ์, right above Nat Wong: where nobody can read it, its place counts. */
const isTranscript = (name: Item, latin: Item): boolean =>
  isInOtherLetters(name.text) &&
  isTwoWords(latin) &&
  !isInOtherLetters(latin.text) &&
  (isSpelledAlike(name.text, latin.text) ??
    name.text.split(' ').length === names.nameWords(latin.text).length);

/** Whether two spellings can be one person's. */
function isSame(a: Item, b: Item, around: Around): boolean {
  const beside = isBeside(a, b, around.rowOf(a));
  const [x, y] = [a.text, b.text];
  const [p, q] = [lettersOf(x), lettersOf(y)];
  if (p === q) return true;
  if (isInOtherLetters(x) !== isInOtherLetters(y))
    return around.isNear(a, b) && (isTranscript(a, b) || isTranscript(b, a));
  const isLatin = (item: Item) => !isJapanese(item.text);
  if (isLatin(a) && isLatin(b)) {
    // SATO Kenichi, Kenichi Sato, K. Sato
    const [few, many] = [names.nameWords(x), names.nameWords(y)]
      .map((words) => words.map((word) => kind.plainWord(word).replace(/[^a-z]/g, '')))
      .sort((one, two) => one.length - two.length);
    const isIn = (word: string) =>
      many.some((other) => other === word || (word.length === 1 && other[0] === word));
    return few.length > 0 && few.some((word) => word.length > 1) && few.every(isIn);
  }
  if (isLatin(a) || isLatin(b)) {
    const [other, latin] = isLatin(a) ? [b, a] : [a, b];
    if (other.kind === 'kana')
      return (
        names.isSaid(other.text, latin.text) ??
        (around.isNear(a, b) && names.isReading(latin.text, other.text))
      );
    return names.isSpelling(other.text, latin.text) || isGivenTwice(other, latin, around);
  }
  const [kana, kanji] = a.kind === 'kana' ? [a, b] : [b, a];
  if (kana.kind === 'kana' && kanji.kind !== 'kana')
    return (
      (kana.isLabelled || around.isNear(a, b)) &&
      (names.isSpelledAbroad(kanji.text, kana.text) ||
        names.isReading(
          kanji.text,
          kana.text,
          kana.isLabelled ||
            (beside &&
              (isInBrackets(kana, around) ||
                (isPair(kanji, kana) && names.heardIn(kanji.text, kana.text).points > 0)))
        ))
    );
  if (kana.kind === 'kana') return false;
  // 佐藤 and 佐藤 健一, 健一 and 佐藤 健一
  const [short, long] = p.length < q.length ? [x, y] : [y, x];
  return (names.isFamily(short) && long.startsWith(short)) || names.isGivenOf(short, long);
}

const isMailOfItem = (mail: string, { kind: what, text }: Item): boolean => {
  if (!isJapanese(text)) return names.isMailOf(mail, text);
  return what === 'kana' ? names.isMailRead(mail, text) : names.isMailOfKanji(mail, text);
};
const isKnownPerson = ({ hints, isLabelled }: Item): boolean =>
  !!isLabelled || !!hints?.family || !!hints?.given;

/** More than its place says that it is a name. */
const isNamed = (item: Item, facts: readonly Item[], isBare: boolean): boolean =>
  !!item.isLabelled ||
  !!item.hints?.given ||
  (isJapanese(item.text) && !!item.hints?.family && !isBare) ||
  facts.some(({ kind: what, text }) => what === 'mail' && isMailOfItem(text, item));

/** It could be a name in Latin letters: two words or more. */
const isTwoWords = ({ kind: what, text }: Item): boolean =>
  (what === 'latin' || what === 'roma') && names.nameWords(text).length > 1;

/** Whitcomb Produce below Dale Whitcomb, Akosua Prints below Akosua Mensah: what somebody runs. */
export const isRelated = (a: Item, b: Item): boolean => {
  const [mine, theirs] = [a, b].map(({ text }) => names.nameWords(text).map(kind.plainWord));
  return (
    mine.some((word) => word.length > 2 && theirs.includes(word)) && mine.join() !== theirs.join()
  );
};

/**
 * 青葉 専務取締役, and 兼吉 渉 below it: people who write about themselves put the
 * title first, so a single word in front of one may as well be the company.
 */
const isInFront = (item: Item, row: Row): boolean =>
  item.kind === 'name' &&
  !/[ ・]/.test(item.text) &&
  !item.hints?.given &&
  !item.isLabelled &&
  row.items[0] === item &&
  !!row.items[1] &&
  isWork(row.items[1]);

/** What speaks for this one, and what against it. */
function weigh(item: Item, group: readonly Item[], around: Around, facts: readonly Item[]): number {
  const { text, hints = {} } = item;
  const isLatin = !isJapanese(text);
  let points = item.isLabelled && item.kind !== 'kana' ? 10 : 0;
  if (isLatin) points += hints.given ? 4 : hints.family ? 3 : hints.word ? 2 : 0;
  else if (item.kind === 'kana') points += /[ ・]/.test(text) ? 2 : 0;
  else if (hints.family && hints.given) points += 5;
  else if (hints.family) points += /[ ・]/.test(text) ? 4 : 2;
  // 瑠璃川 真帆: two words, and the second one is a given name
  else if (hints.given) points += /[ ・]/.test(text) ? 2 : 1;

  // two spellings that go together
  for (const other of group) {
    if (other.text === text || lettersOf(other.text) === lettersOf(text)) continue;
    if (isLatin !== !isJapanese(other.text) || (item.kind === 'kana') !== (other.kind === 'kana'))
      points += 4;
  }

  if (isLatin && !item.isLabelled) {
    const words = names.nameWords(text);
    // Solvira alone can be anything; La Petite Ourse and Studio Vale are shops
    if (words.length === 1) points -= hints.given ? 2 : hints.word ? 1 : 3;
    else if (!hints.given && (names.ARTICLE.test(words[0]) || words.some(kind.isTopic)))
      points -= 4;
  }

  const mails = facts.filter(({ kind: what }) => what === 'mail').map((mail) => mail.text);
  const agrees = (mail: string) => isMailOfItem(mail, item);
  // komorebi@…: a single word may as well be the name of a shop
  const isOneWord = !isKnownPerson(item) && !/[ ・]/.test(text);
  // www.meitanabe.example, hello@meitanabe.example
  const isSaidAloud = isLatin && / /.test(text) && names.nameWords(text).every(names.isRomaji);
  const letters = hints.given || isSaidAloud ? lettersOf(text).replace(/[^a-z]/g, '') : '';
  const isHouse = ({ kind: what, text: link }: Item) =>
    (what === 'mail' || what === 'url') &&
    link
      .toLowerCase()
      .split(/[^a-z]+/)
      .includes(letters);
  if (mails.some(agrees) || (letters.length > 6 && facts.some(isHouse)))
    points += isOneWord ? 2 : 4;
  // sofia@sableharbour.example: Sable Harbour is the company
  else if (isLatin && !hints.given && isInDomain(text, domainsIn(facts, true))) points -= 4;

  // 代表取締役 佐藤 健一, 株式会社みほん 佐藤 健一, or the title on the line above or below
  const row = around.rowOf(item);
  const isTitled = row.items.some(
    (other) =>
      (isWork(other) || (other.kind === 'company' && !isLatin && other.first < item.first)) &&
      isBeside(other, item, row)
  );
  const isAlone = row.items.every((other) => other === item || group.includes(other));
  const isUnderTitle =
    isAlone &&
    ([-1, 1] as const).some((step) => {
      const next = around.next(item, step);
      // 株式会社みほん 営業部長 above it, or the title alone below it
      const last = next[next.length - 1];
      const isUnder =
        last && (isWork(last) || (last.kind === 'company' && !isLatin && /[ ・]/.test(text)));
      const isAll = next.every((one) => isHeader(one) || isInFront(one, around.rowOf(one)));
      return step < 0 ? isUnder && isAll : next.length > 0 && next.every(isWork);
    });
  // elsewhere the name comes first, and the job under it
  const isFirst = isLatin && isAlone && around.isFirst(item);
  if (isTitled) points += isInFront(item, row) ? 1 : 3;
  else if (isUnderTitle) points += isFirst ? 3 : 2;
  // nobody knows the words Kiss Eszter, but they are the first two, and what follows is no name
  else if (isFirst && isTwoWords(item))
    points += around.next(item, 1).some((next) => isTwoWords(next) && !isRelated(next, item))
      ? 1
      : 2;
  // Nurul Aisyah binti Rahman, Pieter van der Meer
  if (
    isLatin &&
    / (?:bin|binti|bint|ibn|van|von|der|den|ten|Ní|Nic|Ó|Mac|de la) \p{Lu}/u.test(text)
  )
    points += 2;

  const isKnown = hints.given || (hints.family && /[ ・]/.test(text));
  if (!isKnown && kind.isCompany(text) === 'maybe') points -= 2;
  return points;
}

// ---- names that no list has

/**
 * 久瀬信二郎 / Shinjiro Kuze: no list has these kanji as a name, and the spelling
 * beside them says that they are one all the same. So does a reading beside
 * them, or a mail address.
 */
export function findRareNames(rows: readonly Row[]) {
  const around = new Around(rows);
  const mails = rows.flatMap(({ items }) => items.filter(({ kind: what }) => what === 'mail'));
  const isKnown = ({ kind: what, hints }: Item) =>
    what === 'name' && !!hints?.family && !!hints.given;
  /** Nothing says for certain that it is something else. */
  const isOpen = ({ kind: what, cost, isMaybe }: Item) =>
    what === 'unknown' ||
    what === 'name' ||
    (/^(?:company|dept|title|area)$/.test(what) && (!!isMaybe || cost > 1.1));
  const become = (item: Item, hints: Item['hints']) =>
    Object.assign(item, { kind: 'name', isMaybe: undefined, hints: { ...item.hints, ...hints } });

  const spellings = rows.flatMap(({ items }) =>
    items.filter(
      (item) =>
        isTwoWords(item) || (item.kind === 'kana' && /^[^ ・]+[ ・][^ ・]+$/.test(item.text))
    )
  );
  for (const said of spellings) {
    const row = around.rowOf(said);
    const beside = row.items.filter((item) => item !== said && isBeside(item, said, row));
    const isAlone = row.items.length === 1;
    const near = ([-1, 1] as const).flatMap((step) => {
      const next = around.next(said, step);
      return isAlone && next.length === 1 ? next : [];
    });
    const other = [...beside, ...near].find((item) => isTranscript(item, said));
    if (other) become(other, { family: true, given: true });
    // どど ちあき between the kanji and Chiaki Dodo is the reading, and no second name
    const candidates = [...beside, ...near].filter(
      (item) =>
        item.kind !== 'kana' && !item.isLabelled && !isKnown(item) && names.canBeAName(item.text)
    );
    for (const item of candidates) {
      const { points, isTurned } = names.heardIn(item.text, said.text);
      // 山田農園, Yamada Noen: a company is never turned around
      if (!isOpen(item) && !(points === 2 && isTurned)) continue;
      if (points === 2) become(item, { family: true, given: true });
      else if (points === 1) become(item, { family: true, shape: true });
      else if (beside.includes(item) && isInBrackets(said, around) && !kind.isCompany(item.text))
        become(item, { shape: true });
    }
  }
  // 鐙谷保秀 and abumiya@…
  for (const { items } of rows)
    for (const item of items) {
      const isFree = item.kind === 'unknown' || (item.kind === 'name' && !item.hints?.family);
      if (!isFree || !names.canBeAName(item.text) || kind.isCompany(item.text)) continue;
      if (mails.some(({ text }) => names.isMailOfKanji(text, item.text)))
        become(item, { family: true, shape: true });
    }
}

/** Geschäftsführer: Hans Vogel, 代表者：…: said about the company, below whoever writes. */
const isImprint = ({ line }: Row): boolean => RUNS_IT.test(new Run(line.words).text);
const isInImprint = ({ names: all }: Somebody, rows: readonly Row[]): boolean =>
  all.every((item) => isImprint(rows.find(({ line }) => line.n === item.line)!));

/** The names in From: Jane Doe <jane@example.com>, On Tuesday Jane Doe wrote: */
export const namedIn = (heads: readonly Row[]): ReadonlySet<string> =>
  new Set(heads.flatMap(({ items }) => items.filter(isName).map(({ text }) => lettersOf(text))));

/** Everybody a section names, in order of the text. `known`: whom a mail program names. */
export function peopleIn({ rows }: Section, known: ReadonlySet<string>): Somebody[] {
  const around = new Around(rows);
  const items = rows.flatMap((row) => row.items);
  const groups: Item[][] = [];
  const named = items.filter(isName);
  // kanji first: a reading and a spelling belong to them
  const order = (item: Item) => (item.kind === 'name' ? 0 : item.kind === 'kana' ? 1 : 2);
  for (const item of [...named].sort((a, b) => order(a) - order(b) || a.at[0] - b.at[0])) {
    // 李 俊傑（り しゅんけつ）, LI Junjie: read the way of this country, and spelled in their own
    const isTheirs = (other: Item) =>
      other.kind === 'name' && isTwoWords(item) && names.isSpelledAbroad(other.text, item.text);
    const own = groups
      .filter((group) => group.some(isTheirs) || group.every((one) => isSame(one, item, around)))
      // of several who fit, the nearest
      .sort((a, b) => distance(a, item) - distance(b, item))[0];
    if (own) own.push(item);
    else groups.push([item]);
  }
  const isMentioned = (group: readonly Item[]) =>
    group.some(({ text }) => / /.test(text) && known.has(lettersOf(text)));
  const people = groups
    .map((group) => ({
      names: group.sort((a, b) => a.at[0] - b.at[0]),
      points:
        Math.max(...group.map((item) => weigh(item, group, around, items))) +
        (isMentioned(group) ? 4 : 0),
      isKnown:
        isMentioned(group) ||
        group.some((item) => isNamed(item, items, isInFront(item, around.rowOf(item)))),
    }))
    .sort((a, b) => a.names[0].at[0] - b.names[0].at[0]);
  // the first of two who share a word is the person, the second a firm
  const hasGiven = ({ names: all }: Somebody) => all.some(({ hints }) => !!hints?.given);
  const isFirm = (somebody: Somebody, i: number) => {
    const { names: all } = somebody;
    // Hofladen Unterwegner above Maria und Josef Unterwegner
    const others = people.filter(
      (one, k) => one !== somebody && (hasGiven(one) === hasGiven(somebody) ? k < i : hasGiven(one))
    );
    // Declan Moriarty and Aisling Moriarty, each above what they do: two of one family
    const words = names.nameWords(all[0].text);
    const isFamily =
      words.length === 2 &&
      !kind.isTopic(words[0]) &&
      around.next(all[0], 1).some(isWork) &&
      others.some((one) =>
        one.names.some(({ text, hints }) => {
          const [first, last, more] = names.nameWords(text);
          return !more && last === words[1] && first !== words[0] && !!hints?.given;
        })
      );
    if (isFamily) return false;
    return (
      all.every((item) => !isJapanese(item.text) && !item.isLabelled) &&
      !all.some((item) =>
        items.some((mail) => mail.kind === 'mail' && isMailOfItem(mail.text, item))
      ) &&
      others.some((one) => one.names.some((name) => isRelated(all[0], name)))
    );
  };
  // Grant Writer below Kim Anderson is what she does
  const isJob = ({ names: all }: Somebody) =>
    // the MD behind a name is a degree and no managing director
    all.every(
      ({ text, isLabelled }) => !isLabelled && kind.endsWithJob(names.nameWords(text).join(' '))
    );
  // Kaiako / Teacher below Hana Tamihana: one word that no list has is not another person
  const isWord = ({ names: all, isKnown }: Somebody) =>
    !isKnown && all.every(({ text }) => !isJapanese(text) && !/ /.test(text));
  const isWriter = (one: Somebody, i: number) =>
    !isInImprint(one, rows) &&
    !isFirm(one, i) &&
    !(isJob(one) && people.length > 1) &&
    !(isWord(one) && people.some((other) => other.points >= SURE && !isWord(other)));
  const writers = people.filter(isWriter);
  return writers.some(({ points }) => points >= ENOUGH) ? writers : people;
}
const distance = (group: readonly Item[], { line }: Item): number =>
  Math.min(...group.map((other) => Math.abs(other.line - line)));

// ---- what belongs to whom

const FREE_MAIL =
  /@(?:gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|mac|proton|protonmail|pm|gmx|web|aol|mail|qq|163|126|sina|naver|daum|hanmail|docomo|ezweb|au|softbank|i\.softbank|nifty|biglobe|ocn|so-net|excite)\./i;
/** …@gmail.com: it says nothing about where somebody works. */
export const isFreeMail = (mail: string): boolean => FREE_MAIL.test(mail);
const hostsOf = (items: readonly Item[]): string[] =>
  items
    .filter(({ kind: what, text }) => what === 'mail' && !isFreeMail(text))
    .map(({ text }) => text.split('@')[1].toLowerCase());

const isPocket = ({ phone }: Item): boolean =>
  !!phone && (phone.kinds.includes('mobile') || /^0[6-9]0/.test(phone.number?.home ?? ''));
/** These a whole company can share. A mobile phone, a mail address and a title are one person's. */
const isShared = (item: Item): boolean =>
  /^(?:company|addr|code|rest|area|site|url)$/.test(item.kind) ||
  // Moriarty Fuels, below Declan and Aisling Moriarty
  (/^(?:unknown|latin)$/.test(item.kind) && !item.hints?.given) ||
  (item.kind === 'phone' && !isPocket(item));

/** Above or below all of these people stands what they may share: the office, its number, its hours. */
export function isCommon(item: Item, people: readonly Somebody[]): boolean {
  const lines = people.flatMap(({ names }) => names.map(({ line }) => line));
  const isAround = item.line < Math.min(...lines) || item.line > Math.max(...lines);
  return isAround && (item.kind === 'notice' || isShared(item));
}
/** What stands above a name and goes with it. */
const isHeader = ({ kind: what }: Item): boolean =>
  /^(?:company|dept|title|site|label)$/.test(what);

/**
 * The things in a section that go with one of its people. Between two names a
 * fact goes with the one above it, and a title above a name with that name.
 * What a company shares goes with somebody else only if both are of one
 * company: they stand together without a gap, or have the same mail domain.
 */
export function belongings({ rows }: Section, people: readonly Somebody[], who: Somebody): Item[] {
  const named = people.flatMap((one) => one.names);
  const items = rows.flatMap((row) => row.items).filter((item) => !named.includes(item));
  // nothing in the small print is said about the writer
  const isSaid = (item: Item) => !isImprint(rows.find(({ line }) => line.n === item.line)!);
  if (!isInImprint(who, rows) && items.some((item) => !isSaid(item)))
    return belongings(
      { rows: rows.filter((row) => !isImprint(row)), isQuoted: false },
      people.filter((one) => !isInImprint(one, rows)),
      who
    );
  if (people.length < 2) return items;
  const linesOf = (one: Somebody) => one.names.map(({ line }) => line);
  const top = (one: Somebody) => Math.min(...linesOf(one));
  const end = (one: Somebody) => Math.max(...linesOf(one));
  const inOrder = [...people].sort(
    (a, b) => top(a) - top(b) || a.names[0].at[0] - b.names[0].at[0]
  );
  const isEmpty = (n: number) => !rows.some(({ line, items: own }) => line.n === n && own.length);
  /** No empty line and no frame between these two lines. */
  const isTogether = (from: number, to: number) => {
    for (let n = from + 1; n < to; n++) if (isEmpty(n)) return false;
    return true;
  };
  const headersAbove = (one: Somebody): number => {
    let line = top(one);
    const isAll = (n: number) => {
      const own = rows.find((row) => row.line.n === n)?.items ?? [];
      return own.length > 0 && own.every(isHeader);
    };
    while (isAll(line - 1)) line--;
    return line;
  };
  // titles stand above every name, or below every name
  const isAbove = headersAbove(inOrder[0]) < top(inOrder[0]);
  const ownerOf = (item: Item): Somebody => {
    const here = inOrder.filter((one) => linesOf(one).includes(item.line));
    if (here.length) {
      const places = here.flatMap((one) =>
        one.names.filter(({ line }) => line === item.line).map(({ first }) => ({ one, first }))
      );
      places.sort((a, b) => a.first - b.first);
      return (places.findLast(({ first }) => first < item.first) ?? places[0]).one;
    }
    // the nearest names above it and below it; somebody's may stand there once more at the end
    const near = (isOnSide: (n: number) => boolean) =>
      inOrder
        .flatMap((one) => linesOf(one).map((n) => ({ one, n, far: Math.abs(n - item.line) })))
        .filter(({ n }) => isOnSide(n))
        .sort((a, b) => a.far - b.far)[0];
    const [before, next] = [near((n) => n < item.line), near((n) => n > item.line)];
    if (!before || !next) return (before ?? next).one;
    const isNext = isHeader(item) && headersAbove(next.one) <= item.line;
    return isNext && (isAbove || !isTogether(before.n, item.line)) ? next.one : before.one;
  };
  const owned = new Map(items.map((item) => [item, ownerOf(item)]));
  const own = items.filter((item) => owned.get(item) === who);
  const [mine, first, last] = [hostsOf(own), inOrder[0], inOrder[inOrder.length - 1]];
  // with a mobile phone of their own, the number of the office is still missing
  const kinds = new Set(own.filter((item) => !isPocket(item)).map((item) => item.kind));
  const isFact = ({ kind: what }: Item) => /^(?:mail|url|sns|phone|addr|code)$/.test(what);
  const [from, to] = [top(first), end(last)];
  const isCouple = !items.some((item) => isFact(item) && item.line >= from && item.line <= to);
  const isTheirs = ({ kind: what, text }: Item) =>
    what === 'mail' &&
    people.some((one) => one !== who && one.names.some((name) => isMailOfItem(text, name)));
  const others = items.filter((item) => {
    const owner = owned.get(item)!;
    if (owner === who) return false;
    if (isCouple && isFact(item) && item.line > to && !isTheirs(item)) return true;
    if (!isShared(item) || kinds.has(item.kind)) return false;
    if (item.kind === 'phone' && linesOf(owner).includes(item.line)) return false;
    // Sound Mixer, right below the last of them: what that one does
    const isBelowName =
      /^(?:unknown|latin)$/.test(item.kind) &&
      item.line > end(last) &&
      !items.some((one) => isFact(one) && one.line > end(last) && one.line < item.line);
    if (isBelowName) return false;
    // only what stands above all of them or below all of them
    const isAround = item.line < top(first) || item.line > end(last);
    const theirs = hostsOf(items.filter((other) => owned.get(other) === owner));
    const isSameCompany = mine.length > 0 && theirs.length > 0 && mine[0] === theirs[0];
    const isOneBlock = isTogether(top(first), end(last));
    return isAround && (isSameCompany || isOneBlock);
  });
  return items.filter((item) => own.includes(item) || others.includes(item));
}
