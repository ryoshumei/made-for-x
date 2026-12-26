/**
 * Reads an e-mail signature by rules: no model, no server. The text is cut at
 * the things that separate (./cut), every piece is shown to the readers of the
 * single lines, who take all of it or nothing (./divide), and what they found
 * is given to one person at one place (./people, ./places). When a text holds
 * two of them, or nobody can say which piece is the name, there is a question.
 * Whatever stays unclear is returned as well, so nothing a person wrote
 * disappears without a word.
 */
import { inEnglish } from '../english';
import { SERVICES } from '../lines/handles';
import { countryOf } from '../lines/countries';
import { countryOfHost } from '../lines/home';
import {
  directIn,
  isDirect,
  isKind,
  isMobile,
  kindsOf,
  numberIn,
  type PhoneField,
} from '../lines/phone';
import { clean, fold, isJapanese, narrow } from '../text';
import type { Part, Person } from '../types';
import { findSomebody } from './alone';
import { takeApart } from './apart';
import { findFronts, joinAddresses, joinOnLine } from './blocks';
import { closed, cut, Run, type Span } from './cut';
import { divide, type Item } from './divide';
import { takeEvents } from './events';
import { withFirms } from './firms';
import * as kind from './kinds';
import { isNotice } from './notices';
import { announced, isLabelOfFact, isSpaced } from './labels';
import { isInOtherLetters } from './letters';
import * as names from './names';
import { findNumbers, pairsIn } from './numbers';
import { takePages } from './pages';
import {
  AHEAD,
  belongings,
  ENOUGH,
  findRareNames,
  isCommon,
  isFreeMail,
  namedIn,
  peopleIn,
  SURE,
  type Somebody,
} from './people';
import { isEmpty, toChoose, type Place } from './offices';
import { findHouses, findSites, isDesk, placesIn } from './places';
import { giveRoles, IS_SIGN, isUnexplained, type Role } from './roles';
import { joinProse } from './prose';
import { bannersIn, doubtTheEnd, sectionsOf, tailOf, type Row, type Section } from './sections';
import { divideAround, tornIn, type Extent, type Worded } from './torn';

export { LONGEST_TEXT, shorten } from './shorten';
export type { Part } from '../types';
export type { Span } from './cut';

export interface Piece {
  text: string;
  at: Span;
  /** It is about the other person or the other office, and the page still asks which of them it is. */
  isOthers?: true;
}

/** What a piece can be, when only the person knows: Solvira is where she works, 019-000-0000 a fax. */
export type What = Role | 'addr' | 'fax' | 'tel' | 'none';

/**
 * A question about the text: whose card, which office, which of these is the
 * name. `what`: what is this piece? `whole`: how far does this line go?
 */
export interface Choice {
  kind: 'person' | 'place' | 'name' | 'what' | 'whole';
  /** The piece it is about, for `what`, and all that stood together, for `whole`. */
  about?: string;
  /** The line it is about, for `whole`. */
  line?: Worded;
  options: string[];
  /** What the card shows, until somebody answers and afterwards. */
  chosen?: string;
  isAnswered: boolean;
}
export interface Answers {
  person?: string;
  place?: string;
  name?: string;
  /** For every piece somebody was asked about. */
  what?: Record<string, What>;
  /** And for everything that stood together. */
  whole?: Record<string, Extent>;
}

export interface Reading {
  person: Person;
  /** Where each part stands in the text. */
  at: Partial<Record<Part, Span[]>>;
  /** What the rules couldn't place, in reading order. */
  rest: Piece[];
  asks: Choice[];
  /** How far each phone number reaches, with the words that speak of it. */
  numbers?: Span[];
}

const NAME = /^(?:name|kana|latin|roma)$/;
const FACTS = /^(?:mail|url|sns|phone|addr|code)$/;
const factsIn = (items: readonly Item[]): number =>
  items.filter(({ kind: what }) => FACTS.test(what)).length;
const itemsIn = ({ rows }: Section): Item[] => rows.flatMap(({ items }) => items);
/** 七五三・成人式・家族写真: three things or more. */
const IS_LIST = /^[^ ・、/]{2,12}(?:[・、/][^ ・、/]{2,12}){2,}$/u;
const isLikeAnAddress = ({ kind: what, text }: Item): boolean => what === 'rest' || /\d/.test(text);

/** Between the company and the name, or in front of the name, stands 田ノ上, or what the company says of itself. */
const isBranch = ({ kind: what, placed, text }: Item): boolean =>
  what === 'dept' && (placed === 'between' || placed === 'front') && !kind.isPlainWork(text);

/** No kana, and letters or words that only Chinese texts have. */
export const isInChinese = (text: string): boolean =>
  !/[ぁ-んァ-ヶ]/.test(text) &&
  /[们这说时业东话码邮网务产师总员镇级设电责陈张刘杨赵孙马郑谢韩冯邓苏卢蒋贾阎华汉產總專號灣臺]|公司|經理|手機|郵箱|微信|副教授|助理教授|學系|工程系/u.test(
    text
  ) &&
  !/株式会社|合同会社|有限会社/.test(text);

/** Somebody a card can be made for, and the part of the text that is about them. */
interface Holder extends Somebody {
  section: Section;
  /** Everybody certain in that part, so that facts can be told apart. */
  others: Somebody[];
  items: Item[];
}

/** The name as it stands on a button: the kanji, or else what there is. */
const nameOf = ({ names: all }: Somebody): Item => {
  const [longest, ...others] = all
    .filter((item) => item.kind === 'name')
    .sort((a, b) => b.text.length - a.text.length || a.at[0] - b.at[0]);
  if (!longest) {
    // Nora, and Nora K. Winslow in the block below: the fuller name is the name
    const latin = all.filter(({ kind: what }) => /^(?:latin|roma)$/.test(what));
    const count = ({ text, isLabelled }: Item) => {
      const words = names.nameWords(text);
      const initials = words.filter((word) => /^\p{L}\.?$/u.test(word));
      return (isLabelled ? 100 : 0) + words.length - initials.length / 2;
    };
    return latin.sort((a, b) => count(b) - count(a) || a.at[0] - b.at[0])[0] ?? all[0];
  }
  // 氏名：佐藤 健一, but not the 佐藤 of （担当：佐藤） beside it
  const isPart = ({ text }: Item) => longest.text.startsWith(text);
  return longest.isLabelled
    ? longest
    : (others.find((item) => item.isLabelled && !isPart(item)) ?? longest);
};

function holdersIn(sections: readonly Section[], known: ReadonlySet<string>): Holder[] {
  const holders = sections.flatMap((section) => {
    const sure = peopleIn(section, known).filter(({ points }) => points >= SURE);
    // beside somebody a list or a mail address knows, Azul Marino is a shop and no second person
    const certain = sure.filter(({ isKnown }) => isKnown);
    const others = certain.length ? certain : sure;
    return others.map((one) => ({
      ...one,
      ...{ section, others, items: belongings(section, others, one) },
    }));
  });
  // whoever has no facts of their own, in a part without any, is only mentioned: 田中 太郎 above a letter
  const isMentioned = ({ section }: Holder) => !factsIn(itemsIn(section));
  const all = holders.some((one) => !isMentioned(one))
    ? holders.filter((one) => !isMentioned(one))
    : holders;
  const writers = all.filter((one) => !isAssistant(one));
  if (writers.length && writers.length < all.length) return onlyOnce(writers);
  return onlyOnce(all);
}

/** Each of them once: whoever stands there again, further down in the same mail, where most is said about them. */
function onlyOnce(all: readonly Holder[]): Holder[] {
  const letters = (one: Holder) => nameOf(one).text.replace(/\s/g, '').toLowerCase();
  const mailsOf = ({ items }: Holder) => items.filter((i) => i.kind === 'mail').map((i) => i.text);
  const isSame = (a: Holder, b: Holder) =>
    a.section !== b.section &&
    (letters(a) === letters(b) || mailsOf(a).some((mail) => mailsOf(b).includes(mail)));
  return all.filter((one, i) =>
    all.every((other, k) => {
      if (one === other || !isSame(one, other)) return true;
      const [mine, theirs] = [factsIn(one.items), factsIn(other.items)];
      return mine > theirs || (mine === theirs && i < k);
    })
  );
}

/** Whether every name of somebody stands behind a word and a colon, and which one that is. */
const isBehind = ({ names: all, section }: Holder, isWanted: (label: string) => boolean): boolean =>
  all.every(({ line, first }) => {
    const { words } = section.rows.find((row) => row.line.n === line)!.line;
    const isSaid = first > 1 && words[first - 1].text === ':' && words[0].isWord;
    return isSaid && isWanted(new Run(words.slice(0, first - 1)).text);
  });
/** 担当：倉田 千佳: somebody for others to call. */
const isHelper = (one: Holder): boolean => isBehind(one, () => true);
/** 秘書：倉田 千佳, Assistant: Maya Lind: beside anybody else, never the one who writes. */
const isAssistant = (one: Holder): boolean =>
  isBehind(one, (label) =>
    /(?:秘書|アシスタント|助理|assistante?|asistente|assistente|assistentin|assistenz|sekret[äa]r(?:iat|in)?|secr[ée]tai?r[eiy]?a?|p\.?a\.?)$/iu.test(
      label
    )
  );

/** Of a text without a certain name: the part with the most facts, and of two the later one. */
function mainSection(sections: readonly Section[]): Section | undefined {
  const points = (section: Section) =>
    2 * factsIn(itemsIn(section)) +
    (section.isQuoted ? 0 : 1) +
    (itemsIn(section).length ? 0.5 : 0);
  return [...sections].sort(
    (a, b) => points(b) - points(a) || sections.indexOf(b) - sections.indexOf(a)
  )[0];
}

/** Pieces nobody knows, any of which can be the name: 栗田谷芝喜松, right above 参事. */
function nobodies(items: readonly Item[], known: readonly Somebody[]): Somebody[] {
  const taken = known.flatMap((one) => one.names);
  const facts = items.filter(({ kind: what }) => FACTS.test(what)).map(({ line }) => line);
  const first = facts.length ? Math.min(...facts) : Infinity;
  return (
    items
      .filter((item) => {
        const isOpen =
          item.kind === 'unknown' || (/^(?:company|dept|title)$/.test(item.kind) && !!item.isMaybe);
        const isShort = isJapanese(item.text)
          ? /^[\p{Script=Han}々〆ヶぁ-んァ-ヶー・ ]{1,12}$/u.test(item.text) &&
            !IS_SIGN.test(item.text)
          : names.isLatinName(item.text) ||
            (isInOtherLetters(item.text) && item.text.split(' ').length < 5);
        // お茶の山峡園, 北欧家具のソルト: nobody has a の in the middle of a long name
        const isOfSomething = /^お\p{Script=Han}|^[^ ]{2,}の[^ ]{2,}$/u.test(item.text);
        const isSomething = isOfSomething || kind.isSentence(item.text) || isNotice(item.text);
        return isOpen && isShort && !isSomething && !taken.includes(item) && item.line <= first;
      })
      // 北欧家具のソルト　カスタマーサポート: nobody is called like that
      .filter((item) => {
        const next = items.find((other) => other.line === item.line && other.first > item.last);
        return !(
          next?.kind === 'dept' &&
          /(?:サポート|窓口|相談室|センター|係|デスク|事務局)$/u.test(next.text)
        );
      })
      .map((item) => ({ names: [item], points: 0, isKnown: false }))
  );
}

const FOR_SOMETHING =
  /予約|\b(?:buchen|vereinbaren|(?:erst|kennenlern)gespräch|prendre|réserver|rdv|agendar|reservar|prenota(?:re|zioni?)?|appuntamento|afspraak|inplannen|boka|bestil|varaa)\b|打ち?合わ?せ|面談|商談|採用|応募|求人|募集|地図|アクセス|マップ|アンケート|申し?込み?|セミナー|イベント|新刊|発売|キャンペーン|資料|ダウンロード|\b(?:book|booking|schedule|consultations?|appointments?|meeting|calendar|call|map|directions|careers?|jobs?|hiring|survey|feedback|reviews?|register|registration|tickets?|donate|newsletter|subscribe|download|termin(?:e|buchung)?|rendez-vous|cita|reservas?|karriere|jobs)\b/iu;
const IS_HOME = /サイト|ホームページ|HP|ウェブ|ブログ|\b(?:web|website|site|home ?page|blog)\b/iu;
const TO_BOOK =
  /^(?:cal|calendar|calendly|book|booking|reserve|yoyaku|meet|meeting|form|forms|map|maps|goo)\.|(?:calendly|timerex|spirinc|youcanbook|eeasy|jicoo|reserva|coubic|airrsv|hotpepper|calendar)\b/i;

class Card {
  readonly person: Person = {};
  readonly at: Reading['at'] = {};
  readonly asks: Choice[] = [];
  private readonly used = new Set<Item>();
  /** On no card, and somebody knows why: the heading of an office. */
  private readonly explained = new Set<Item>();
  /** Perhaps only a part of something, and that is asked first. */
  private readonly doubted = new Set<Item>();

  constructor(
    readonly text: string,
    readonly answers: Answers
  ) {}

  // ---- keeping things

  /** Keep a part. Returns false when another value is there already. */
  private put(part: Part, value: string, item: Item, at: Span = item.at): boolean {
    const text = clean(value);
    const known = this.person[part];
    if (known && known !== text) return false;
    this.person[part] = text;
    (this.at[part] ??= []).push(at);
    this.used.add(item);
    return true;
  }

  /** One more of the same kind, because somebody said so: two numbers on one line. */
  private more(part: Part, value: string, item: Item, at: Span) {
    if (this.put(part, value, item, at)) return;
    this.person[part] += ` / ${clean(value)}`;
    (this.at[part] ??= []).push(at);
    this.used.add(item);
  }

  /** The same once more: it is on the card, too. */
  private again(part: Part, item: Item) {
    if (!this.used.has(item) && this.person[part] === clean(item.raw))
      this.put(part, item.raw, item);
  }

  /**
   * One part in several pieces: 営業本部 / 第一営業部. On one line it stays as
   * typed, with the signs between the pieces; from line to line comes a space.
   */
  private join(part: Part, items: readonly Item[], joint: string, sort: (text: string) => string) {
    const texts: string[] = [];
    for (let i = 0; i < items.length; ) {
      let end = i;
      while (items[end + 1] && this.isNext(items[end], items[end + 1])) end++;
      const at = closed(this.text, [items[i].at[0], items[end].at[1]]);
      const typed = end > i ? this.text.slice(...at) : items[i].raw;
      const text = clean(sort(typed));
      if (!texts.includes(text)) texts.push(text);
      (this.at[part] ??= []).push(at);
      for (; i <= end; i++) this.used.add(items[i]);
    }
    if (texts.length) this.person[part] = [this.person[part], ...texts].filter(Boolean).join(joint);
  }

  /** On one line, with nothing but signs between them. */
  private isNext(a: Item, b: Item): boolean {
    return a.line === b.line && !/[\p{L}\p{N}\n]/u.test(this.text.slice(a.whole.at()[1], b.at[0]));
  }

  // ---- who

  /** Whose card it is. Two people are a question, and their facts never mix. */
  chooseSomebody(holders: readonly Holder[]): Holder | undefined {
    // Beth, and below it Elizabeth Marlowe
    const isLatin = (one: Holder, hasSpace: boolean) =>
      !isJapanese(nameOf(one).text) && / /.test(nameOf(one).text) === hasSpace;
    const isShort = (one: Holder) =>
      isLatin(one, false) && holders.some((other) => isLatin(other, true));
    const usual = [...holders].sort(
      (a, b) =>
        Number(a.section.isQuoted) - Number(b.section.isQuoted) ||
        Number(isHelper(a)) - Number(isHelper(b)) ||
        Number(isShort(a)) - Number(isShort(b)) ||
        // of two mails the later one, of two people in one signature the first
        (a.section === b.section
          ? holders.indexOf(a) - holders.indexOf(b)
          : holders.indexOf(b) - holders.indexOf(a))
    )[0];
    if (holders.length < 2) return usual;
    const said = (one: Holder) => clean(nameOf(one).raw);
    const answer = holders.find((one) => said(one) === this.answers.person);
    const chosen = answer ?? usual;
    this.asks.push({
      kind: 'person',
      options: [...new Set(holders.map(said))],
      ...{ chosen: said(chosen), isAnswered: !!answer },
    });
    return chosen;
  }

  /** Which of these pieces is the name, when none of them is certain. */
  chooseName(
    all: readonly Somebody[],
    certain: Somebody | undefined,
    others: readonly Somebody[]
  ): Somebody | undefined {
    const said = (one: Somebody) => clean(nameOf(one).raw);
    const answer = [...all, ...others].find((one) => said(one) === this.answers.name);
    const ranked = [...all].sort((a, b) => b.points - a.points);
    const best = certain ?? ranked[0];
    // きららざか あお, and 雲母坂蒼 beside it: a reading alone is nobody's name while there are kanji
    const isRead = !!best?.names.every(({ kind: what }) => what === 'kana');
    const isWritten = ({ names: [{ kind: what, line, text }] }: Somebody) =>
      what === 'name' && text.length > 2 && Math.abs(line - best.names[0].line) < 2;
    const rivals = ranked.filter(
      (one) =>
        one !== best &&
        ((one.points > best.points - AHEAD && (one.isKnown || !best.isKnown)) ||
          (isRead && isWritten(one)))
    );
    // the only one there is, and its family name is one somebody knows
    const isOnly =
      all.length === 1 &&
      best.names.some(({ hints }) => hints?.family || (hints?.given && !others.length));
    if (best && !rivals.length && (best.points >= ENOUGH || isOnly)) return answer ?? best;
    // with nobody certain, any piece that no list has can be it
    const list = [
      ...(best ? [best] : []),
      ...(rivals.length ? rivals : [...ranked.filter((one) => one !== best), ...others]),
    ];
    if (!list.length) return undefined;
    const options = list.slice(0, 4).sort((a, b) => nameOf(a).at[0] - nameOf(b).at[0]);
    const chosen = answer ?? best;
    if (answer && others.includes(answer))
      for (const item of answer.names)
        Object.assign(item, { kind: isJapanese(item.text) ? 'name' : 'latin', isMaybe: undefined });
    this.asks.push({
      kind: 'name',
      options: [...new Set(options.map(said))],
      ...{ ...(chosen && { chosen: said(chosen) }), isAnswered: !!answer },
    });
    return chosen;
  }

  name(somebody: Somebody, items: readonly Item[]) {
    const { names: all } = somebody;
    const name = nameOf(somebody);
    const isLatin = ({ kind: what }: Item) => what === 'latin' || what === 'roma';
    const near = (list: Item[]) =>
      [...list].sort((a, b) => Math.abs(a.line - name.line) - Math.abs(b.line - name.line))[0];
    const roma =
      all.find((item) => item.kind === 'roma') ??
      (isLatin(name) ? name : near(all.filter(isLatin)));
    const kana = all.filter((item) => item.kind === 'kana' && item !== name);
    const reading = kana.find((item) => item.isLabelled) ?? near(kana);
    // Sato, Kenichi: the comma turns the two around
    const latin = (item: Item) =>
      item.raw.replace(/^([^,]+), ?([^,]+)$/, (all_, last, first) =>
        kind.SUFFIX.test(first) || kind.DEGREE.test(first) ? all_ : `${first} ${last}`
      );
    if (isLatin(name)) this.put('roma', latin(name), name);
    else {
      this.put('name', name.raw, name);
      if (roma) this.put('roma', latin(roma), roma);
    }
    if (reading) this.put('yomi', reading.raw, reading);
    for (const item of all)
      for (const part of ['name', 'roma', 'yomi'] as const) this.again(part, item);
    // 直樹, signed above 佐野 直樹: the card says that already
    const isAlone = (item: Item) => !items.some((one) => one !== item && one.line === item.line);
    for (const item of new Set([...all, ...items.filter(isAlone)]))
      if (/^(?:name|latin|unknown|company|title|dept)$/.test(item.kind))
        if (!this.used.has(item) && names.isPartOf(item.text, name.text)) {
          this.used.add(item);
          (this.at[isLatin(name) ? 'roma' : 'name'] ??= []).push(item.at);
        }
  }

  // ---- what

  private ask(item: Item, options: What[], answer: What | undefined, guess: What) {
    const about = clean(item.raw);
    if (this.asks.some((one) => one.about === about)) return;
    const chosen = answer ?? guess;
    this.asks.push({ kind: 'what', about, options, chosen, isAnswered: !!answer });
  }

  /** What somebody said a piece is comes before every guess. */
  settleRoles(items: readonly Item[]) {
    const isAddress = ({ kind: what }: Item) => what === 'addr' || what === 'code';
    for (const item of items) {
      const answer = this.answers.what?.[clean(item.raw)];
      if (!answer || answer === 'fax' || answer === 'tel') continue;
      // a part of the address beside it, or all of one
      const isPart = items.some((one) => isAddress(one) && Math.abs(one.line - item.line) < 2);
      const chosen = { none: 'unknown', addr: isPart ? 'rest' : 'addr' } as const;
      const kind_ = answer === 'none' || answer === 'addr' ? chosen[answer] : answer;
      Object.assign(item, { kind: kind_, isMaybe: undefined, placed: 'chosen' });
    }
  }

  /** The name, where they work and what they do: whatever else stands there is less than that. */
  isComplete(): boolean {
    const { name, roma, company, companyEn, title, titleEn, dept, deptEn } = this.person;
    return !!(name ?? roma) && !!(company ?? companyEn) && !!(title ?? titleEn ?? dept ?? deptEn);
  }

  /** Where they work, or what they do. */
  knowsWork(): boolean {
    const { company, companyEn, title, titleEn, dept, deptEn } = this.person;
    return !!(company ?? companyEn ?? title ?? titleEn ?? dept ?? deptEn);
  }

  /** 【東京オフィス】 above an address says where that is, and stands on no card. */
  explain(items: Iterable<Item>) {
    for (const item of items) this.explained.add(item);
  }

  /** Where the line of a card goes on that the text goes on with (./torn). */
  askWhole(rows: readonly Row[], isUnknown: (item: Item) => boolean) {
    const { whole: answers = {} } = this.answers;
    const parts = Object.entries(this.at) as [Part, Span[]][];
    const known = new Map(
      rows.flatMap(({ items }) =>
        items.map((item) => {
          const [from, to] = item.at;
          const isIn = ([start, end]: Span) => start <= from && to <= end;
          return [item, parts.find(([, spans]) => spans.some(isIn))?.[0]];
        })
      )
    );
    const partOf = (item: Item) => known.get(item);
    const isExplained = (item: Item) => this.used.has(item) || this.explained.has(item);
    const around = { partOf, isExplained, isUnknown };
    const ask = (line: Worded, whole: string, options: string[], chosen: string) => {
      const isAnswered = Object.hasOwn(answers, whole);
      this.asks.push({ kind: 'whole', about: whole, line, options, chosen, isAnswered });
    };
    // one question after the other: what may still be the name is nothing else yet
    const isAsked = ({ raw }: Item) =>
      this.asks.some((one) => !one.isAnswered && one.options.includes(clean(raw)));
    for (const { items } of rows)
      for (const item of items) {
        const whole = clean(item.raw);
        const answer = item.placed === 'chosen' ? answers[whole] : undefined;
        if (answer) ask(answer.line, whole, [answer.piece, whole], whole);
        const { doubt } = item;
        if (!doubt || !this.used.has(item) || isAsked(item)) continue;
        ask(doubt.line, doubt.whole, doubt.options, doubt.chosen);
        if (!Object.hasOwn(answers, doubt.whole)) this.doubted.add(item);
      }
    for (const { line, piece, whole, items } of tornIn(rows, around)) {
      if (items.some(isAsked) || this.asks.some((one) => one.about === whole)) continue;
      ask(line, whole, [piece, whole], piece);
      if (!Object.hasOwn(answers, whole)) for (const item of items) this.doubted.add(item);
    }
  }

  /**
   * Pieces that no list knows and no mail address explains: only their place
   * says what they are, and the person says whether that is true.
   */
  askWhat(items: readonly Item[], somebody?: Somebody) {
    const { name, roma, company, companyEn, title, titleEn, dept, deptEn } = this.person;
    const isGuessed = ({ placed }: Item) => !!placed && placed !== 'said';
    const isPlaced = (...kinds: Role[]) =>
      items.some((item) => kinds.some((what) => item.kind === what) && isGuessed(item));
    const isKnown = (...kinds: Role[]) =>
      items.some((item) => kinds.some((what) => item.kind === what) && !isGuessed(item));
    const hasName = !!(name ?? roma);
    const hasCompany = !!(company ?? companyEn);
    const hasWork = !!(title ?? titleEn ?? dept ?? deptEn);
    /** 委員長, and somebody's title stands above it: a list knows what it is, and the card has one. */
    const isSecond = ({ kind: what, isMaybe }: Item) =>
      !isMaybe &&
      hasName &&
      ((what === 'company' && hasCompany) ||
        (what === 'dept' && !!(dept ?? deptEn ?? title ?? titleEn)) ||
        (what === 'title' && !!(title ?? titleEn)));
    /** 古座, right in front of the name 義満: perhaps it is one with what the card has. */
    const isTorn = (item: Item) =>
      [...this.used].some(
        (other) => !FACTS.test(other.kind) && (this.isNext(other, item) || this.isNext(item, other))
      );
    /** Plot 00, Sector 00, and the card has no address yet. */
    const isMissing = (item: Item) => isLikeAnAddress(item) && !this.person.addr;
    /** Below the first number or address, with nothing missing: whatever it is, the card can do without. */
    const first = Math.min(
      ...items.filter(({ kind: what }) => FACTS.test(what)).map((i) => i.line)
    );
    const isAtTheEnd = (item: Item) =>
      item.line > first &&
      ((hasName && hasCompany && hasWork && !isPlaced('company', 'title', 'dept')) ||
        // Figma / Webflow: two things, and nobody is called like that
        items.some(
          (other) =>
            other !== item &&
            (this.isNext(other, item) || this.isNext(item, other)) &&
            other.kind === item.kind
        ));
    // with one of the two certain, the other piece is what is missing
    const isOpen = !hasCompany || !hasWork || !hasName;
    // one question after the other: what may still be the name is nothing else yet
    const maybeNames = this.asks.flatMap((one) =>
      one.kind === 'name' && !one.isAnswered ? one.options : []
    );
    for (const item of items) {
      if (maybeNames.includes(clean(item.raw)) || this.doubted.has(item)) continue;
      const answer = this.answers.what?.[clean(item.raw)];
      // 〒150-0041 東京都渋谷区神南0-0-0 / みなも: a house, or the shop nobody named yet
      if (item.isBelowAddress) {
        if (answer || (!hasCompany && this.used.has(item)))
          this.ask(item, ['addr', 'company', 'none'], answer, 'addr');
        continue;
      }
      const isGuess = isGuessed(item);
      const isLeft =
        !this.used.has(item) &&
        !this.explained.has(item) &&
        isUnexplained(item, items, somebody) &&
        // 七五三・成人式・家族写真, below the name of the shop: what there is
        !(hasName && hasCompany && IS_LIST.test(item.text)) &&
        (isTorn(item) || isMissing(item) || !(isSecond(item) || isAtTheEnd(item))) &&
        !this.isInFront(item, items);
      // EAST ASIA LOGISTICS, WEB CREATOR HOUSE, and no company: only they know whether that is one
      const isAlone =
        (item.kind === 'dept' || (item.kind === 'title' && !kind.endsWithJob(item.text))) &&
        !hasCompany &&
        this.used.has(item) &&
        kind.isDoubtfulUnit(item.text);
      // its place says enough as long as the other piece needs no guess
      const isSettled =
        item.kind === 'company'
          ? isKnown('title', 'dept') && !/^(?:behind|end)$/.test(item.placed ?? '')
          : !isBranch(item) &&
            item.placed !== 'end' &&
            (isKnown('company') || !isPlaced('company'));
      const isSure = !isLeft && !isOpen && isSettled && !kind.maySlogan(item.text);
      if (!answer && !isAlone && (isSure || (!isGuess && !isLeft))) continue;
      const guess = (isGuess || isAlone) && this.used.has(item) ? (item.kind as Role) : 'none';
      // Plot 00, Sector 00: with a number in it, it is no job
      const isPlace = (guess === 'none' || guess === 'company') && isLikeAnAddress(item);
      const roles: What[] = isPlace ? ['addr', 'company'] : ['company', 'title', 'dept'];
      this.ask(item, [...roles, 'none'], answer, guess);
    }
  }

  /** Direkt +41 44 …, 内線：5521: whatever it says, it says it about what follows. */
  private isInFront(item: Item, items: readonly Item[]): boolean {
    const [, end] = item.whole.at();
    const next = items.find((other) => other.line === item.line && other.first > item.last);
    // 玄窯 〒309-0000 茨城県…, and no company anywhere: so this is the one
    const { company, companyEn } = this.person;
    if (/^(?:addr|code)$/.test(next?.kind ?? '') && !(company ?? companyEn)) return false;
    const isFactNext = next && FACTS.test(next.kind) && next.first - item.last < 3;
    return !!isFactNext || /^ ?[:：]/.test(this.text.slice(end, end + 2));
  }

  // ---- where

  /** One of the places. Two of them are a question. */
  choosePlace(all: readonly Place[]): Place | undefined {
    const places = toChoose(all);
    const said = (place: Place): string => {
      const [first] = [...place.japanese, ...place.latin].filter((item) => item.kind !== 'code');
      const [number] = place.numbers;
      const parts = [place.site?.raw, first?.raw ?? (place.site ? number : number?.whole)?.raw];
      return clean(parts.filter((part) => part !== undefined).join(' '));
    };
    const answer = places.find((place) => said(place) === this.answers.place);
    const chosen = answer ?? places.find((place) => !isEmpty(place)) ?? places[0];
    if (places.length > 1)
      this.asks.push({
        kind: 'place',
        options: [...new Set(places.map(said))],
        ...{ chosen: said(chosen), isAnswered: !!answer },
      });
    return chosen;
  }

  address({ site, japanese, latin }: Place) {
    const text = (item: Item) => narrow(item.raw).replace(/[ /|・,、]+$/, '');
    const put = (part: 'addr' | 'addrEn', items: readonly Item[]) => {
      let whole = '';
      for (const item of items) {
        let [value, { at }] = [text(item), item];
        const code = /^〒? ?(\d{3})-?(\d{4})(?![\d-]) ?/.exec(value);
        const isCode = item.kind === 'code' || (part === 'addr' && !!code);
        if (isCode && !this.person.zip) {
          const digits = code ? `${code[1]}-${code[2]}` : value.replace(/^\D+(?=\d)/, '');
          const end = code ? code[0].trimEnd().length : value.length;
          this.put('zip', digits, item, this.within(item, 0, end));
          value = code ? value.slice(code[0].length) : '';
          if (!value) continue;
          at = this.within(item, code![0].length);
        }
        // 東京都渋谷区神南 / 0-0-0: the block belongs to the town
        const isBlock = isJapanese(whole) && /^\d/.test(value) && !/\d/.test(whole);
        whole += (!whole || isBlock ? '' : part === 'addr' ? ' ' : ', ') + value;
        (this.at[part] ??= []).push(at);
        this.used.add(item);
      }
      if (whole) this.person[part] = whole;
    };
    put('addr', japanese);
    // Mihon Language School, Fukuoka, above 福岡市中央区…0-0-0: the town alone is no address for the back
    const has = (items: readonly Item[]) => items.some((item) => /\d/.test(item.text));
    if (!has(japanese) || has(latin)) put('addrEn', latin);
    else for (const item of latin) this.explained.add(item);
    if (site && kind.isSite(site.text) === 'only') this.used.add(site);
  }

  /** A part of what a piece says, as a place in the text. */
  private within(item: Item, from: number, to = item.raw.length): Span {
    const start = item.whole.text.length - item.text.length;
    return item.whole.text.endsWith(item.text) ? item.whole.at(start + from, start + to) : item.at;
  }

  // ---- how to reach them

  phones(
    items: readonly Item[],
    extensions: readonly Item[],
    links: readonly Item[],
    isInSentence: (item: Item) => boolean
  ) {
    const { zip = '', addr = '', addrEn = '' } = this.person;
    const country = countryOf(`${zip} ${addr}`) ?? countryOf(addrEn);
    const numberOf = (item: Item) => {
      const isInside = country && country !== 'JP' && !/\+/.test(item.text);
      return (isInside && numberIn(item.text, country)) || item.phone!.number;
    };
    // 07700 900000 and …@example.co.uk: a mobile phone, though the card still asks for the country
    const likely = country ?? links.map(({ text }) => countryOfHost(text)).find(Boolean);
    const isInPocket = (item: Item) => {
      const number = numberOf(item) ?? (likely ? numberIn(item.text, likely) : undefined);
      return number ? isMobile(number) : /^\(?(?:0[6-9]0|010)/.test(item.text);
    };
    // TEL and 直通, Office and Direct: two lines of one person, and both are on the card
    const isOwn = ({ phone }: Item) => !!phone!.isDirect || isDirect(phone!.number?.note ?? '');
    const desks = items.filter((item) => {
      const number = numberOf(item);
      const kinds = [...item.phone!.kinds, ...(number?.note ? kindsOf(number.note) : [])];
      return !isInPocket(item) && !kinds.some((one) => one !== 'tel');
    });
    const [own, house] = [desks.find(isOwn), desks.find((item) => !isOwn(item))];
    const second = own && house ? (own.at[0] > house.at[0] ? own : house) : undefined;
    // TEL 03-…（東京本社）, TEL 06-…（大阪支店）: whose number it is may stand behind it
    const officeOf = ({ at }: Item) => {
      const behind = fold(this.text.slice(at[1], at[1] + 20));
      const [, office = ''] = /^ ?\(([^()]+)\)/.exec(behind) ?? [];
      return kind.isSite(office) || kind.isArea(office) ? office : undefined;
    };
    const dialOf = (item: Item) => numberOf(item)?.dial ?? item.text;
    const pairs = pairsIn(
      items,
      (a, b) =>
        isInPocket(a) === isInPocket(b) && officeOf(a) === officeOf(b) && dialOf(a) !== dialOf(b),
      isInPocket
    );

    // フリーダイヤル 0120-…, 不在時は 03-… まで, and below it TEL 073-…: the plain number comes first
    const isLater = (item: Item) =>
      isInSentence(item) || /^(?:\+81|0)(?:120|800)/.test(dialOf(item).replace(/[ ().-]/g, ''));
    const hasOwn = desks.some((item) => !isLater(item));
    const inOrder = hasOwn ? [...items].sort((a, b) => +isLater(a) - +isLater(b)) : items;
    for (const item of inOrder) {
      const { note } = item.phone!;
      const number = numberOf(item);
      const pair = pairs.get(item);
      let kinds = pair?.kinds ?? item.phone!.kinds;
      const answer = this.answers.what?.[clean(item.raw)];
      if (answer === 'none') continue;
      // TEL: 03-… / +81-3-…: the same number once more, and TEL and FAX with one number are two lines
      const linesOf = ({ phone }: Item) => (phone!.kinds.length ? phone!.kinds : ['tel']);
      const isAgain = (one: Item) =>
        dialOf(one) === dialOf(item) && linesOf(item).every((line) => linesOf(one).includes(line));
      if (items.slice(0, items.indexOf(item)).some(isAgain)) {
        this.explain([item]);
        continue;
      }
      if (answer === 'fax' || answer === 'tel') kinds = [answer];
      let value = narrow(item.raw);
      if (number) {
        // the design prints TEL and 携帯 itself, but 代表 and 直通 stay
        if (number.note && isKind(number.note)) {
          value = value.replace(/ ?[(（][^()（）]*[)）]$/, '');
          if (!kinds.length) kinds = kindsOf(number.note);
        } else if (note && !number.note) value += `（${note}）`;
      }
      if (second && item === own && !note && !number?.note) {
        const word = directIn(item.whole.text.replace(item.text, ' '));
        value += word === 'Direct' ? ' (Direct)' : `（${word}）`;
      }
      const isPocket = isInPocket(item);
      // TEL 090-…: it stands behind TEL, unless the office has a number too
      const isOnly = this.person.tel === undefined && !desks.length;
      const free = isOnly && kinds.length ? 'tel' : 'mobile';
      for (const one of kinds.length ? kinds : (['tel'] as const)) {
        const part: PhoneField = one === 'tel' && isPocket ? free : one;
        const at = note ? item.whole.at() : item.at;
        const isOneMore = answer || pair?.isMore || (item === second && part === 'tel');
        if (isOneMore) this.more(part, value, item, at);
        else this.put(part, value, item, at);
      }
      // two numbers, and no word says which of them is the fax
      const isBare = !kinds.length && !isPocket && !item.isMaybe && !note && !isInSentence(item);
      if (isBare && (answer || !this.used.has(item)))
        this.ask(item, ['fax', 'tel', 'none'], answer, 'none');
      else if (pair?.isTooMany && kinds[0] !== 'mobile')
        this.ask(item, [kinds[0], 'none'], answer, 'none');
      // Kundennummer 000 000 000 has as many digits as a phone number
      else if (item.isMaybe && (answer || this.used.has(item)))
        this.ask(item, ['tel', 'fax', 'none'], answer, 'tel');
    }
    // 03-0000-0000, and 内線 123 behind it or on the next line
    for (const item of extensions) {
      const before = items.filter(({ at }) => at[0] < item.at[0]).pop();
      const [span, other] = this.at.tel ?? [];
      const isTheirs =
        before && item.line - before.line < 2 && !other && span && before.whole.at()[1] >= span[1];
      if (!isTheirs || before.whole.at()[0] > span[0] || before.phone!.number?.extension) continue;
      this.person.tel += ` ${narrow(item.raw).replace(/^\((.*)\)$/, '$1')}`;
      this.at.tel!.push(item.at);
      this.used.add(item);
    }
  }

  /** Somebody's own address comes before the one of the office: info@… */
  mails(items: readonly Item[], isInSentence: (item: Item) => boolean) {
    // PEC: …, in Italy the address for registered mail
    const isOffice = ({ text, whole }: Item) =>
      /^pec\b/i.test(whole.text) ||
      /^(?:info|contact|office|support|mail|webmaster|admin|sales|service|recruit|jobs?|career|press|pr|shop|store|order|reserve|reservation|booking|inquiry|enquiry|hello|hi|team|soumu|kouhou|eigyo|saiyo|postmaster|noreply|no-reply)\d*@/i.test(
        text
      );
    // 請求は …@example.jp へ: that one is for the bills
    const plain = items.filter((item) => !isInSentence(item));
    const own = [...plain, ...items].find((item) => !isOffice(item)) ?? plain[0] ?? items[0];
    if (own) this.put('mail', own.text, own);
    for (const item of items) if (item.text === own?.text) this.again('mail', item);
  }

  /** The person's own site is what the QR code opens. Instagram and the like come second. */
  links(items: readonly Item[]) {
    const serviceAt = (url: string) => {
      const [host] = url
        .replace(/^https?:\/\//i, '')
        .toLowerCase()
        .split('/');
      return SERVICES.find(([, , known]) => known.test(host))?.[1];
    };
    const urls = items.filter((item) => item.kind === 'url');
    const hostOf = (url: string) =>
      url
        .replace(/^https?:\/\/|^www\./gi, '')
        .replace(/^www\./, '')
        .split('/')[0]
        .toLowerCase();
    const house = this.person.mail?.split('@')[1].toLowerCase();
    const isOwn = ({ text }: Item) =>
      !!house && (hostOf(text) === house || house.endsWith(`.${hostOf(text)}`));
    // 打ち合わせのご予約はこちら：https://cal.example.com/me: a page for something, and nobody's own
    const isForSomething = (item: Item, words: string, isNotice = false) => {
      const isSaid = FOR_SOMETHING.test(words);
      // Schedule a consultation: mihon.example.com/book is no home page, though the host is their own
      const hasPath = /^[^/]+\/./.test(item.text.replace(/^https?:\/\//i, ''));
      if (TO_BOOK.test(hostOf(item.text)) || (isSaid && hasPath)) return isSaid;
      const isElsewhere = !!house && !isFreeMail(`@${house}`) && !isOwn(item);
      return isElsewhere && (isSaid || (isNotice && !IS_HOME.test(words)));
    };
    const isWord = ({ kind: what }: Item) => /^(?:notice|unknown|rest|latin)$/.test(what);
    // 採用サイト：…
    const labelOf = ({ whole, text }: Item) => whole.text.slice(0, whole.text.length - text.length);
    const isAside = (item: Item) =>
      isForSomething(item, labelOf(item)) ||
      items.some(
        (other) =>
          other.line === item.line &&
          other.last < item.first &&
          (other.isProse ||
            (isWord(other) && isForSomething(item, other.text, other.kind === 'notice')))
      );
    const main =
      urls.find((item) => isOwn(item) && !isAside(item)) ??
      urls.find((item) => !serviceAt(item.text) && !isAside(item)) ??
      urls.find((item) => !isAside(item));
    for (const item of items) {
      if (item.kind === 'sns') this.put('sns', item.said!, item, item.whole.at());
      else if (item.kind === 'url') {
        const service = serviceAt(item.text);
        const handle = /[^/]\/(?:in\/|@)?([\w.-]+)$/.exec(item.text)?.[1];
        if (item.text === main?.text) this.put('url', item.text, item);
        else if (service && handle) this.put('sns', `${service} @${handle}`, item);
      }
    }
  }

  // ---- what they do

  /** The company of these pieces: certain ones first, 月光堂 only when there is no other. */
  company(items: readonly Item[], somebody?: Somebody) {
    const all = items.filter((item) => item.kind === 'company');
    const certain = all.filter((item) => !item.isMaybe && !this.isElsewhere(item, items));
    const line = somebody ? nameOf(somebody).line : Infinity;
    const maybe = certain.length ? [] : all.filter((item) => item.line <= line).slice(0, 1);
    const list = certain.length
      ? all.filter(
          (item) =>
            certain.includes(item) ||
            certain.some((other) => this.isNext(item, other) || this.isNext(other, item))
        )
      : maybe;
    for (const [part, isOurs] of [
      ['company', isJapanese],
      ['companyEn', (text: string) => !isJapanese(text)],
    ] as const) {
      const every = list.filter(({ text }) => isOurs(text));
      // Institut für Japanologie / Universität Musterstadt: a part and all of it
      const units = every.filter(({ text }) => kind.isUnit(text));
      const own =
        units.length < every.length ? every.filter((item) => !units.includes(item)) : every;
      if (own !== every) for (const unit of units) unit.kind = 'dept';
      const first = own.find((item) => item.isLabelled) ?? own[0];
      if (!first) continue;
      // the group and the firm, the firm and its shop: names that stand together
      const at = own.indexOf(first);
      let end = at;
      while (own[end + 1] && own[end + 1].line - own[end].line < 2 && !own[end + 1].isLabelled)
        end++;
      this.join(part, own.slice(at, end + 1), ' ', String);
    }
  }

  /**
   * 株式会社みほん 代表取締役, and on the next line 一般社団法人みほん会 理事:
   * a second job with a company of its own. Only the first one is on the card.
   */
  private isElsewhere({ line }: Item, items: readonly Item[]): boolean {
    const pairs = items
      .filter((item) => item.kind === 'company' && !item.isMaybe)
      .map((item) => item.line)
      .filter((n) => items.some((item) => item.line === n && item.kind === 'title'));
    const isAlone = (n: number) => !items.some((i) => i.line === n && NAME.test(i.kind));
    const isKnown = (what: Item['kind']) =>
      items.some((item) => item.kind === what && !item.isMaybe && item.line < line);
    return pairs.includes(line) && isAlone(line) && isKnown('company') && isKnown('title');
  }

  /** Titles and departments given in both languages have a side each. */
  work(items: readonly Item[], somebody?: Somebody) {
    const titles = items.filter((item) => item.kind === 'title' && !item.isMaybe);
    const own = titles.find(({ text }) => kind.IS_FREE.test(text));
    if (own && titles.length > 1 && titles.every((item) => item === own || item.line !== own.line))
      this.put('company', own.raw, own);
    // 准教授, and 博士（工学） on the next line; but beside Senior Researcher it would be the front alone
    const isEnglish = titles.length > 0 && !titles.some(({ text }) => isJapanese(text));
    if (!isEnglish) for (const item of items) if (item.kind === 'degree') item.kind = 'title';
    const lines = somebody ? somebody.names.map((item) => item.line) : [];
    const isNear = (item: Item) => lines.some((line) => Math.abs(line - item.line) < 2);
    for (const what of ['dept', 'title'] as const) {
      const all = items.filter(
        (item) =>
          item.kind === what &&
          !this.used.has(item) &&
          !this.isElsewhere(item, items) &&
          (!item.isMaybe || isNear(item))
      );
      const japanese = all.filter(({ text }) => isJapanese(text));
      // 取締役 / CTO is one title, 課長 / Sales Manager the same in two languages
      const isAddition = (item: Item) => {
        const beside = japanese.find(
          (other) => this.isNext(other, item) || this.isNext(item, other)
        );
        if (!beside) return false;
        const english = inEnglish(beside.text);
        // nobody knows how it is said in English: a job or a department beside it may say so,
        // but DJ / トラックメーカー are two jobs
        if (!english) return !!item.placed || /^[A-Z]{2,3}$/.test(item.text);
        const words = new Set(kind.latinWords(english));
        return !kind.latinWords(item.text).some((word) => words.has(word));
      };
      const latin = all.filter((item) => !isJapanese(item.text) && !isAddition(item));
      this.join(
        what,
        all.filter((item) => !latin.includes(item)),
        ' ',
        String
      );
      this.join(`${what}En`, latin, ', ', String);
    }
  }

  // ---- at the end

  /** What was only given in English is what the front says, too. */
  settle() {
    const { person, at } = this;
    const pairs: [Part, Part][] = [
      ['name', 'roma'],
      ['company', 'companyEn'],
      ['dept', 'deptEn'],
      ['title', 'titleEn'],
      ['addr', 'addrEn'],
    ];
    for (const [part, english] of pairs) {
      if (person[part] || !person[english]) continue;
      person[part] = person[english];
      at[part] = at[english];
      if (part === 'name' || part === 'company') continue;
      delete person[english];
      delete at[english];
    }
  }

  /** What is about the others, as long as it is asked which one the card is for. */
  aboutOthers(what: 'person' | 'place', items: readonly Item[]): readonly Item[] {
    return this.asks.some(({ kind: one, isAnswered }) => one === what && !isAnswered) ? items : [];
  }

  /** Everything that is on no line of the card. What stands together is one thing. */
  rest(items: readonly Item[], heads: readonly Span[], others: readonly Item[]): Piece[] {
    const { text } = this;
    const hasLetters = (s: string) => /[\p{L}\p{N}]/u.test(s);
    const spans = [
      ...items
        .filter((item) => !this.used.has(item) && item.kind !== 'label')
        .map((item) => ({ at: item.whole.at(), isOthers: others.includes(item) })),
      ...heads.map((at) => ({ at, isOthers: false })),
    ].sort((a, b) => a.at[0] - b.at[0]);
    const joined: { at: [number, number]; isOthers: boolean }[] = [];
    for (const { at, isOthers } of spans) {
      const last = joined[joined.length - 1];
      const between = last && text.slice(last.at[1], at[0]);
      if (last && !/\n/.test(between) && !hasLetters(between)) {
        last.at[1] = Math.max(last.at[1], at[1]);
        last.isOthers ||= isOthers;
      } else joined.push({ at: [...at], isOthers });
    }
    return joined.map(({ at: [start, end], isOthers }) => {
      const [open, close] = [text[start - 1], text[end]];
      const partner = '」』”】）)]〕》〉'['「『“【（([〔《〈'.indexOf(open ?? ' ')];
      const inside = text.slice(start, end);
      if (close === '>' && inside.includes('<') && !inside.includes('>')) end++;
      if (partner && inside.includes(partner)) start--;
      else if (partner && partner === close && /[「『“]/.test(open))
        [start, end] = [start - 1, end + 1];
      const at = closed(text, [start, end]);
      return { text: text.slice(...at), at, ...(isOthers && { isOthers }) };
    });
  }
}

/** What the text says about one person at one place. */
export function readSignature(text: string, answers: Answers = {}): Reading {
  const isChinese = isInChinese(text);
  const isLabel = (word: string) => !!announced(word) || isLabelOfFact(word);
  const rows = cut(text, isSpaced, isLabel)
    .map((line) => ({ ...line, words: withFirms(line.words) }))
    .map((line) => ({
      line,
      items: divideAround(line, answers.whole ?? {}, (some) => divide(some, isChinese)),
    }));
  takeEvents(rows);
  takePages(rows);
  takeApart(rows);
  joinProse(rows);
  joinOnLine(rows);
  joinAddresses(rows);
  findNumbers(rows);
  findRareNames(rows);
  findSomebody(rows, answers.whole ?? {}, (line) => divide(line, isChinese));
  const { sections, heads } = sectionsOf(rows);
  const card = new Card(text, answers);

  const mentioned = namedIn(heads);
  const holders = holdersIn(sections, mentioned);
  const main = mainSection(sections);
  let holder = card.chooseSomebody(holders);
  let items = holder?.items ?? (main ? itemsIn(main) : []);
  // the facts stand further down, under some sentences, and a mail address there agrees
  if (holder && main && holder.section !== main && !factsIn(holder.items)) {
    const mails = itemsIn(main).filter((item) => item.kind === 'mail');
    const isTheirs = mails.some(({ text: mail }) =>
      holder!.names.some(({ text: name, kind: what }) =>
        what === 'kana'
          ? names.isMailRead(mail, name)
          : isJapanese(name)
            ? names.isMailOfKanji(mail, name)
            : names.isMailOf(mail, name)
      )
    );
    if (isTheirs) items = [...holder.items, ...itemsIn(main)].sort((a, b) => a.at[0] - b.at[0]);
    else {
      holder = undefined;
      items = itemsIn(main);
    }
  }
  const section = holder?.section ?? main;
  const everybody = section ? peopleIn(section, mentioned) : [];
  const uncertain = everybody.filter(({ points }) => points < SURE);
  // the answer to one question can be a name that was no option of the other
  const certain = holder && everybody.find((one) => one.names[0].at[0] === holder!.names[0].at[0]);
  const candidates = certain ? [certain, ...uncertain] : uncertain;
  const somebody = card.chooseName(candidates, certain, certain ? [] : nobodies(items, candidates));
  if (somebody) card.name(somebody, items);

  const isTaken = (item: Item) => !!somebody?.names.some((one) => one.at[0] === item.at[0]);
  const others = holders.filter((one) => one !== holder).flatMap((one) => one.names);
  const free = items.filter((item) => !isTaken(item));
  /** The signs right behind a piece. */
  const behind = (item: Item) =>
    text
      .slice(item.at[1])
      .split(/[\p{L}\p{N}]/u)[0]
      .trim();
  findSites(
    free.filter((item) => !others.includes(item)),
    behind
  );
  findFronts(free.filter((item) => !others.includes(item)));
  findHouses(free, (item) => items.some((one) => one !== item && one.line === item.line));
  if (section) doubtTheEnd(section, isTaken);
  const own = items.filter((item) => !others.includes(item));
  card.settleRoles(own);
  giveRoles(own, somebody, (a, b) => text.slice(a.at[1], b.at[0]));

  // … is registered in England No. 00000000. Registered office: 0 Mill Lane: the small print
  const isSmall = ({ kind: what, isProse, text: said }: Item) =>
    isProse || (what === 'notice' && /\bregistered\b/i.test(said));
  const isAside = (item: Item) =>
    items.some((other) => isSmall(other) && other.line === item.line && other.last < item.first);
  const located = items.filter((item) => !isAside(item) || item.kind === 'phone');
  const places = placesIn(located, behind);
  const place = card.choosePlace(places);
  const isHeading = (site: Item) =>
    /^ ?[:】\])]/.test(fold(text.slice(site.at[1], site.at[1] + 3)));
  // [東京オフィス] above one of two addresses is a heading and no department
  const elsewhere = new Set(
    places.flatMap((one) => [
      ...(places.length > 1 || (one.site && (isHeading(one.site) || isDesk(one.site.text)))
        ? [one.site]
        : []),
      ...(one === place ? [] : one.numbers),
    ])
  );
  card.explain(places.flatMap(({ site }) => (site && elsewhere.has(site) ? [site] : [])));
  if (place && !isEmpty(place)) card.address(place);
  const here = items.filter((item) => !elsewhere.has(item));
  const of = (...kinds: Item['kind'][]) => here.filter((item) => kinds.includes(item.kind));
  const isInSentence = ({ line }: Item) => here.some((item) => item.isProse && item.line === line);
  card.phones(of('phone'), of('ext'), of('mail'), isInSentence);
  card.mails(of('mail'), isInSentence);
  card.links(here);
  card.company(items, somebody);
  card.work(here, somebody);
  card.settle();
  // a campaign between two frames, a motto at the end: with the person, the company and the job known,
  // it is about none of them
  if (section && somebody) {
    const tail = tailOf(section, isTaken);
    card.explain(
      card.isComplete()
        ? [...bannersIn(section, isTaken), ...tail]
        : tail.filter((item) => card.knowsWork() && kind.maySlogan(item.text))
    );
  }
  card.askWhole(rows, (item) => own.includes(item) && isUnexplained(item, own, somebody));
  card.askWhat(own, somebody);

  const all = sections.flatMap(itemsIn);
  const envelopes = heads
    .filter(({ line }) => !line.isBreak)
    .map(({ line }): Span => {
      const words = line.words.filter(({ isWord }) => isWord);
      const [first, last] = [words[0], words[words.length - 1]];
      return [first.letters[0][0], last.letters[last.letters.length - 1][1]];
    });
  const numbers = all.filter((item) => item.kind === 'phone').map((item) => item.whole.at());
  const theirs = holders
    .filter((one) => one !== holder)
    .flatMap((one) => [
      ...one.names,
      ...one.items.filter((i) => one.section !== section || !isCommon(i, one.others)),
    ]);
  const there = places.flatMap((one) =>
    one === place ? [] : [one.site ?? [], one.japanese, one.latin, one.numbers].flat()
  );
  const rest = card.rest(all, envelopes, [
    ...card.aboutOthers(
      'person',
      theirs.filter((item) => others.includes(item) || !items.includes(item))
    ),
    ...card.aboutOthers('place', there),
  ]);
  return { person: card.person, at: card.at, rest, asks: card.asks, numbers };
}
