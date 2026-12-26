/**
 * 高円寺 晴美 NPO法人 まちのえんがわ, Priya Sandhu Head of Partnerships: two things on
 * one line, and nothing but a space between them. Whoever reads a company or a
 * title finds its words in there and takes the others along. So every such run
 * is looked at once more, when all of the line has been read: whether somebody's
 * whole name, a company with its form, an address or a number stands in it.
 */
import { isStreet } from '../lines/address';
import { isWhere } from '../lines/phone-words';
import { isJapanese } from '../text';
import { GAP, Run, type Word } from './cut';
import type { Answer } from './divide';
import { isHours } from './hours';
import * as kind from './kinds';
import * as names from './names';
import { saysRegister } from './registers';

/** An answer, and the words of the line it is about. */
export type Weighed = Answer & { first: number; last: number };

const IS_FACT = /^(?:mail|url|phone|sns)$/;
const IS_NAME = /^(?:name|latin|kana)$/;
const IS_WORK = /^(?:title|dept)$/;

/** Yoga インストラクター, Amazon 運用担当: these sound like a name, and are what somebody works with. */
const NOBODY = new Set(
  (
    'aroma yoga piano sake sushi ramen soba karate judo aikido kendo iaido reiki manga anime kimono koto tango samba rumba ' +
    'origami ikebana bonsai zen kaizen kanban amazon kintone yahoo zoho maya nuke nano auto moto mono robo homo tuna tofu ' +
    'casino domino bingo soto kana kanji romaji mama papa nihongo note noto web tokyo kyoto osaka'
  ).split(' ')
);

/** 研究室, Interior Design: with somebody's name in front it is what their own firm is called. */
const isOnlyKind = (text: string): boolean => {
  const words = text.split(' ').filter((word) => !kind.isLegalForm(word));
  if (!isJapanese(text)) return words.every((word) => kind.isCommon(word));
  return words.every(
    (word) =>
      kind.isKindOfShop(word) || /^(?:研究室|ゼミ|ゼミナール|教室|一座|楽団|バンド)$/.test(word)
  );
};

/** Whether this is all of somebody's name, and nothing a shop or a job could begin with. */
function isSomebody({ kind: what, cost, hints, isMaybe }: Weighed, text: string): boolean {
  if (isMaybe) return false;
  if (what === 'name') return cost < 1.2 && !!hints?.family && !!hints.given;
  const words = names.nameWords(text);
  // Sora Tachikawa: both sound Japanese, whatever Sora is in other languages
  const isKnown = hints?.given || hints?.family || (hints?.word && words.every(names.isRomaji));
  if (what !== 'latin' || cost > 1.35 || !isKnown) return false;
  return words.length > 1 && !words.some(kind.isCommon);
}

/** 西表 さやか, 辻堂 新: two short words that can be a name, and a company with a name of its own behind them. */
const isLikely = ({ kind: what, cost, isMaybe }: Weighed, text: string): boolean =>
  !isMaybe && cost < 2 && /^(?:name|kana)$/.test(what) && /^[^ ]{1,5} [^ ]{1,5}$/.test(text);

/** ASP.NET エンジニア is no link and a job. */
const isLink = (text: string): boolean =>
  !/^(?:asp|vb|ado|ml)\.net$|\.(?:js|py|ai|io)$/i.test(text);

/** What is whole by itself: whoever holds it holds two things. */
const isWhole = (
  { kind: what, cost, isMaybe, phone, isLabelled }: Weighed,
  text: string
): boolean => {
  if (isMaybe) return false;
  // 416-555-0114: the numbers of other countries are known by their length, or by a label
  if (what === 'phone')
    return cost < 1.4 && (!!phone?.number || !!isLabelled || text.replace(/\D/g, '').length > 8);
  if (what === 'url') return cost < 1.2 && isLink(text);
  if (what === 'addr' || what === 'code') return cost < 1.2 && /\d/.test(text);
  return cost < 1.2 && /^(?:mail|sns|company|title|dept)$/.test(what);
};

/** 00, 00a, 0-00-0, 0-0-0-0000; but 0000-0000 is somebody's phone. */
const HOUSE_NUMBER =
  /^(?:\d{1,5}[a-z]?|\d{1,4}(?:-\d{1,3}){1,2}|\d{1,3}-\d{1,2}-\d{1,2}-\d{1,4})$/i;

/** Musterstraße 0, 10115 Berlin; Umeda 0-0-0: the number of the house, and no postcode. */
const HAS_ITS_NUMBER = /^(?:[^,]*\p{L} )?(?!\d{3}-\d{4})\d{1,4}[a-z]?(?:-\d+)*(?=[ ,]|$)/iu;

/** Two for certain, or two if nothing else in the text speaks against it. */
export type Two = 'sure' | 'maybe' | false;

type Known = Weighed & { text: string; isPerson: boolean; isLikely: boolean };

/** What a notice in front of or behind it is no reason to lose. */
const IS_KEPT = /^(?:mail|url|sns|title)$/;
/** With a sign between the two, these aren't either: First Example Bank • NMLS #000000. */
const IS_KEPT_APART = /^(?:company|dept|addr|phone)$/;
const SEPARATES = /^[•·∙・|,、/–—~〜-]$/;
/** 宅地建物取引士 登録番号…, 責任者 不在時は…: these say something about the job in front of them. */
const ABOUT_A_JOB =
  /^(?:登録|免許|許可|資格|第|番号|常駐|不在|在籍|在室|選任|募集|会員|認定|試験|合格|養成|育成|向け|の|が|は|まで|から|\d)/;

/** Everything on a line that is certain by itself, to hold against what is not. */
export class Certain {
  /** By the word that they begin with. */
  private readonly from: Known[][];
  /** How many words the longest mail address, link or number has. */
  private readonly longest: number = 0;

  constructor(
    answers: readonly Weighed[],
    private readonly words: readonly Word[]
  ) {
    this.from = words.map(() => []);
    for (const answer of answers) {
      const text = this.textOf(answer.first, answer.last);
      const [isPerson, isMaybe] = [isSomebody(answer, text), isLikely(answer, text)];
      if (!isPerson && !isMaybe && !isWhole(answer, text)) continue;
      this.from[answer.first].push({ ...answer, text, isPerson, isLikely: isMaybe });
      if (IS_FACT.test(answer.kind))
        this.longest = Math.max(this.longest, answer.last - answer.first + 1);
    }
    this.from.forEach((known, i) => {
      this.from[i] = known.filter((one) => !this.takesHouseNumber(one));
    });
  }

  /** Those that begin between these two words. */
  private between(first: number, last: number): Known[] {
    return this.from.slice(Math.max(0, first), last + 1).flat();
  }

  /** The words from here to there, without the signs around them. */
  private textOf(from: number, to: number): string {
    while (from <= to && !this.words[from].isWord) from++;
    while (to >= from && !this.words[to].isWord) to--;
    return from > to ? '' : new Run(this.words.slice(from, to + 1)).text;
  }

  /** Whether all of this is one thing of that kind. */
  private isAll(what: string, from: number, to: number): boolean {
    const text = this.textOf(from, to);
    return this.between(from, to).some(
      (one) => one.kind === what && one.last <= to && one.text === text
    );
  }

  /**
   * LINE ID：mihon 完全予約制, ヨガインストラクター RYT200取得, 雨宮 静 古物商許可 第0号: something
   * certain, and beside it what is a notice without it.
   */
  hasNotice(
    first: number,
    last: number,
    isNoticeAt: (from: number, to: number) => boolean
  ): boolean {
    return this.between(first, last).some((one) => {
      if (one.last > last) return false;
      const [front, back] = [this.textOf(first, one.first - 1), this.textOf(one.last + 1, last)];
      if (!!front === !!back) return false;
      const isTitle = one.kind === 'title';
      const sign = this.words[front ? one.first - 1 : one.last + 1].text;
      // but Winner, Best Bakery 2025 is no company
      const isApart = SEPARATES.test(sign) && !(front && sign === ',');
      const isKept =
        IS_KEPT.test(one.kind) ||
        (isApart && IS_KEPT_APART.test(one.kind)) ||
        one.isPerson ||
        (one.isLikely && !!one.hints?.family);
      if (!isKept || (isTitle && !isApart && (!back || ABOUT_A_JOB.test(back)))) return false;
      return front ? isNoticeAt(first, one.first - 1) : isNoticeAt(one.last + 1, last);
    });
  }

  /** www.example.com, CONFIDENTIAL: …: a mail address, a link or a number stands in front, with a sign behind it. */
  leadsWithFact(first: number, last: number): boolean {
    return this.from[first].some(
      ({ kind: what, last: end }) =>
        IS_FACT.test(what) && end < last && SEPARATES.test(this.words[end + 1].text)
    );
  }

  /** ciel-nail 完全予約制 in LINE ID：ciel-nail 完全予約制: it begins in the middle of an account. */
  cutsFact({ kind: what, first, last }: Weighed): boolean {
    if (IS_FACT.test(what)) return false;
    // 8000 Aarhus C - +45 00 00 00 00: the number is whole without the letter in front of it
    const isWhole = (one: Known) =>
      this.between(last + 1, one.last).some(
        (other) => other.kind === one.kind && other.last >= one.last && other.cost < one.cost
      );
    return this.between(first - this.longest, last).some(
      (one) =>
        IS_FACT.test(one.kind) &&
        ((one.first < first && first <= one.last && one.last < last) ||
          (first < one.first && one.first <= last && last < one.last && !isWhole(one)))
    );
  }

  /**
   * Tokyo: 0-0-0 Kamimeguro, Meguro-ku; Office 0-0-0-000 Umeda, Kita-ku; Gallery 00 High Street,
   * London: with its street right behind it the number is no licence, no phone, and no part of a
   * name.
   */
  takesHouseNumber({ kind: what, first, last, phone }: Weighed): boolean {
    if (!/^(?:company|dept|notice|phone)$/.test(what)) return false;
    const number = this.houseNumberIn(first + 1, last);
    if (!number) return false;
    const label = this.textOf(first, number - 1);
    if (/\d$/.test(label)) return false;
    if (what === 'phone') return !phone?.number && label.split(/[ .:]+/).some(isWhere);
    return what !== 'notice' || !(saysRegister(label) || isHours(this.textOf(first, last)));
  }

  /** The number between these words that an address begins with, when it goes on right behind them. */
  private houseNumberIn(first: number, last: number): number | undefined {
    const isNext = (word?: Word) => !!word?.isWord && word.gap === GAP.space;
    const behind = this.words[last + 1];
    if (!isNext(behind) && behind?.text !== ',') return undefined;
    for (let i = last; i >= first; i--) {
      const [{ text }, next] = [this.words[i], this.words[i + 1]];
      if (!HOUSE_NUMBER.test(text) || !isNext(next) || !/^\p{L}/u.test(next.text)) continue;
      const ends = this.from[i].filter((one) => one.kind === 'addr').map((one) => one.last);
      const end = Math.max(...ends);
      if (end <= last) continue;
      // Cafe 00 Kamimeguro, Meguro-ku; Route 00 Diner, Springfield: a number without a hyphen is
      // a part of the name, but not when a street comes next
      const isInStreet = isNext(behind) && isStreet(this.textOf(i + 1, end).split(',')[0]);
      if (!text.includes('-') && !isInStreet) continue;
      if (!HAS_ITS_NUMBER.test(this.textOf(last + 1, end))) return i;
    }
    return undefined;
  }

  /** Whether two things stand in this one, whose own words begin at `value`. */
  holdsTwo({ kind: what, first, last }: Weighed, value: number): Two {
    if (!/^(?:title|dept|company|name|latin|kana|addr)$/.test(what) || value >= last) return false;
    const all = this.textOf(value, last);
    let isMaybe = false;
    for (const one of this.between(first, last)) {
      const from = one.isLabelled && one.first === first && value > first ? value : one.first;
      // 花と暮らし 神田 美咲: it ends in the middle of somebody's name
      const isCut = from > value && from <= last && one.last > last;
      if (isCut && one.kind === 'name' && one.isPerson && !IS_NAME.test(what) && what !== 'addr')
        return 'sure';
      if (from < value || one.last > last) continue;
      const [front, back] = [this.textOf(value, from - 1), this.textOf(one.last + 1, last)];
      if (!front && !back) continue;
      const two = this.compare(what, one, { all, front, back, from, value, last });
      if (two === 'sure') return two;
      isMaybe ||= !!two;
    }
    return isMaybe && 'maybe';
  }

  private compare(
    what: string,
    one: Known,
    around: {
      all: string;
      front: string;
      back: string;
      from: number;
      value: number;
      last: number;
    }
  ): Two {
    const { all, front, back, from, value, last } = around;
    const rest = front && back ? undefined : front || back;
    if (IS_FACT.test(one.kind)) {
      // 0 Main Street, Denver, CO 80202 (303) 555-0101; but Carrera 00 No. 00-00 110111 is all of it
      if (what === 'addr')
        return (
          one.kind === 'phone' &&
          !!rest &&
          !/(?:^|[ .])(?:no|nr|n[°º]|num|#)\.?$/i.test(front) &&
          (front ? this.isAll('addr', value, from - 1) : this.isAll('addr', one.last + 1, last)) &&
          'sure'
        );
      // sunny.co 株式会社, Example.com B.V.
      const isForm = rest
        ?.split(' ')
        .every((word) => kind.isLegalForm(word) || kind.isLatinForm(word));
      return !(what === 'company' && isForm && one.kind !== 'phone') && 'sure';
    }
    if (one.kind === 'addr' || one.kind === 'code') return what !== 'addr' && 'sure';
    if (one.isPerson) {
      if (IS_NAME.test(what) || what === 'addr') return false;
      const isTheirs = rest !== undefined && isOnlyKind(rest);
      if (IS_WORK.test(what)) return !(what === 'dept' && isTheirs) && 'sure';
      // 石川 花子 デザイン事務所, and in Latin letters Anton Kern Musterstadt GmbH as well
      if (isJapanese(all)) return !isTheirs && 'sure';
      // Fernway Ltd Anna Müller, but Công ty TNHH Hoa Sen Việt has its form in front
      if (from > value) return kind.hasForm(front) && !kind.isOnlyForm(front) && 'sure';
      return 'maybe';
    }
    if (one.isLikely) {
      const isFirm =
        what === 'company' &&
        isJapanese(all) &&
        !front &&
        this.isAll('company', one.last + 1, last);
      return isFirm && !isOnlyKind(back) && 'sure';
    }
    if (one.kind === 'company') {
      const isNamed = kind.hasForm(one.text) || !isOnlyKind(one.text);
      // ベルモント・ホテル・みほん
      if (IS_NAME.test(what) && /・/.test(all) && !/ /.test(all)) return false;
      // KODAMA COFFEE　佐藤部長
      const isApart =
        !front && !isJapanese(one.text) && this.words[one.last + 1].gap >= GAP.wide && !!back;
      if (IS_WORK.test(what)) return (kind.hasForm(one.text) || isApart) && isNamed && 'sure';
      if (IS_NAME.test(what)) return isNamed && 'sure';
      if (what === 'addr') {
        const isInFront = !front && this.isAll('addr', one.last + 1, last);
        return isInFront && (kind.hasForm(one.text) ? 'sure' : 'maybe');
      }
      // Hoshizora Inc. 株式会社ホシゾラ
      const isTwice =
        !!rest &&
        isJapanese(one.text) !== isJapanese(rest) &&
        kind.hasForm(one.text) &&
        kind.hasForm(rest);
      return isTwice && 'sure';
    }
    // Traductrice jurée Avenue Louise 0, 1050 Bruxelles; but Baker Street 0
    if (one.kind === 'title' && what === 'addr') {
      const isInFront = !front && / /.test(one.text) && !isJapanese(all);
      return isInFront && this.isAll('addr', one.last + 1, last) && 'sure';
    }
    // Shin Matsuda Tattoo Artist Black Crane Tattoo
    if (one.kind === 'title' && what === 'company' && !isJapanese(all)) {
      const isTheirs = this.from[value].some((name) => name.isPerson && name.last === from - 1);
      return isTheirs && 'sure';
    }
    // MIYU イラストレーター
    if (one.kind === 'title' && what === 'title' && one.last === last && front && !/ /.test(front))
      return this.isCalled(front, all) && 'sure';
    return false;
  }

  /** Miyu and トモ in front of a job are somebody, Web and フード are not. */
  private isCalled(word: string, all: string): boolean {
    if (!isJapanese(all) || kind.isUsual(word) || kind.isArea(word)) return false;
    if (/^[ァ-ヶー]{2,5}$/.test(word)) return names.isGiven(word);
    if (!/^\p{Lu}?\p{Ll}{2,}$|^\p{Lu}{3,}$/u.test(word) || NOBODY.has(word.toLowerCase()))
      return false;
    return !kind.isCommon(word) && (names.isGivenInLatin(word) || names.isRomaji(word));
  }

  /** Whether certain things are all there is from here to there, two of them or more. */
  isMadeOf(first: number, last: number): boolean {
    /** For each word: how many things explain everything in front of it, or none. */
    const count: (number | undefined)[] = [0];
    for (let i = first; i <= last; i++) {
      const at = i - first;
      if (!this.words[i].isWord && count[at] !== undefined) count[at + 1] ??= count[at];
      if (count[at] === undefined) continue;
      for (const one of this.from[i])
        if (one.last <= last && !(i === first && one.last === last)) {
          const next = one.last - first + 1;
          count[next] = Math.max(count[next] ?? 0, count[at]! + 1);
        }
    }
    return (count[last - first + 1] ?? 0) > 1;
  }
}
