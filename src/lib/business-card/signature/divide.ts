/**
 * Divides a line into whole things. Every run of neighbouring words is shown to
 * every reader, who says of all of it: mine, or not mine. Of all the ways to
 * divide the line, the one that explains it best wins; what nobody wants is
 * left over, and comes back as it was typed.
 */
import { hasTown, isHouse, isStreet, isSureCode, isTown, placeIn, townIn } from '../lines/address';
import { isInArea } from '../lines/areas';
import { countryOf } from '../lines/countries';
import { accountIn, isService } from '../lines/handles';
import { linkIn } from '../lines/link';
import { mailIn } from '../lines/mail';
import {
  isDigits,
  isExtension,
  kindsOf,
  labelBefore,
  phoneIn,
  type FoundPhone,
} from '../lines/phone';
import { isPhoneWord } from '../lines/phone-words';
import { isJapanese } from '../text';
import { GAP, isPicture, Run, type Line, type Span, type Word } from './cut';
import { isEvent } from './events';
import {
  bondsIn,
  isCalledLikeAShop,
  isEmployer,
  isForm,
  isGoverned,
  isOfficeOfPlace,
  isOneFirm,
  isOnlyWhatItIs,
} from './firms';
import { isHours } from './hours';
import * as kind from './kinds';
import { announced, isLabelOfFact, type Announced } from './labels';
import { withLeads } from './leads';
import * as names from './names';
import {
  isCatchphrase,
  isLanguages,
  isNotice,
  isOfEvent,
  isOffice,
  isTimed,
  isWork,
} from './notices';
import { isRegister } from './registers';
import { isAllSaid, isEnding, isOneSaying, isSaying } from './sayings';
import { Certain, type Weighed } from './swallowed';
import type { Worded } from './torn';

export type Kind =
  // facts, which have a shape of their own
  | 'mail'
  | 'url'
  | 'sns'
  | 'phone'
  /** 内線 123 by itself: it belongs to the number in front of it. */
  | 'ext'
  | 'code'
  | 'addr'
  /** Part of an address: a floor, a building, a country. */
  | 'rest'
  /** Tokyo, Berlin, 東京・大阪. */
  | 'area'
  /** 本社, Head Office: which of several addresses this is. */
  | 'site'
  // words
  | 'company'
  | 'dept'
  | 'title'
  /** A name with Japanese, Chinese or Korean letters in it. */
  | 'name'
  /** Only kana: a name, or how one is read. */
  | 'kana'
  /** A name in Latin letters. */
  | 'latin'
  | 'roma'
  // what is on no card
  | 'label'
  | 'notice'
  | 'addressee'
  | 'former'
  /** 博士（理学）: on the card only when there is no title. */
  | 'degree'
  | 'unknown';

/** What speaks for a name. */
export interface Hints {
  /** The family name is one somebody knows. */
  family?: true;
  /** So is the given name, or it looks like one. */
  given?: true;
  /** The given name is a word as well: Rose, Hunter, Luna. */
  word?: true;
  /** It has the shape of a name, and nothing more. */
  shape?: true;
}

export interface Item {
  kind: Kind;
  line: number;
  /** Its first and last word in the line. */
  first: number;
  last: number;
  /** All of it, with its label. */
  whole: Run;
  /** What it says, without the label: as typed, and in ordinary letters. */
  raw: string;
  text: string;
  /** Where that stands in the pasted text. */
  at: Span;
  cost: number;
  /** A label says what it is. */
  isLabelled?: boolean;
  /** The reader is not certain: 月光堂 may be a shop. */
  isMaybe?: true;
  phone?: FoundPhone;
  hints?: Hints;
  /** For an account: Instagram @mihon. */
  said?: string;
  /** For a label by itself: what it announces for the next line. */
  what?: Announced;
  /** A greeting or a sentence, and no opening hours. */
  isProse?: true;
  /** Three things or more that somebody does: it is a title only when nothing else is. */
  isOffer?: true;
  /** It got its kind from where it stands (./roles), or a mail address says it. */
  placed?: Placed;
  /** Nobody knows it, and it stands right below an address. */
  isBelowAddress?: true;
  /** Anton Kern Musterstadt GmbH, Greg Paulson Paulson Landscaping: a company, or somebody and one. */
  apart?: Item[];
  /** Only the person knows how far it goes. */
  doubt?: Doubt;
  /** Its legal form says that all of these words are the name (./firms). */
  isOneFirm?: true;
  /** PLUM STREET 営業部, ミライ 推進室: a department, or somebody's name and one of theirs. */
  isOfTwo?: true;
}

/** 鮨 中川: how far a line of the card goes. All that stands there, what it can say, and what it says now. */
export interface Doubt {
  line: Worded;
  whole: string;
  options: string[];
  chosen: string;
}

export type Placed =
  | 'said'
  | 'above'
  | 'between'
  | 'front'
  | 'beside'
  | 'behind'
  | 'below'
  | 'only'
  | 'last'
  | 'middle'
  /** Below everything else, where slogans stand as well. */
  | 'end'
  | 'chosen';

export type Answer = Pick<Item, 'kind' | 'cost'> & Partial<Item> & { from?: number; to?: number };

/** Longer runs are never one thing. An address in Latin letters has the most words. */
const MOST = { words: 12, address: 40 };
/** A line with more words is a whole paragraph, and most of it is prose. */
const PARAGRAPH = { words: 60, most: { words: 8, address: 16 } };
const LEFT_OVER = 3;

/** Signs that never stand inside a word or a name. */
const SIGN_INSIDE = /[|<>≪≫⟪⟫‹›{}[\]【】〔〕〈〉《》「」『』“”„«»;:"●■□◆◇▲△▼▽★☆※→⇒]/;
/** Between two things, with space around it: Jane Doe – Architect. */
const DASH = /^[-–—―~〜@]$/;
/** The same, and what else stands there: Holt Surveying • 0 King Street. */
const SEPARATES = /^[-–—―~〜•·∙・|/]$/;
/** Where the street's name stands behind the word for it. */
const ROAD =
  /^(?:\d+\w?(?: bis| ter)?,? )?(?:rue|avenue|av\.?|boulevard|bd|place|quai|cours|impasse|chemin|calle|c ?\/|plaza|paseo|avenida|avda\.?|carrer|via|viale|piazza|corso|largo|rua|praça|travessa|jalan|jl\.?|ul\.?|ulica|place|platz|am|an der|zum|zur)(?: |$)/i;
/** Vestergade, Lindenstr.: a street with its name, in one word. */
const NAMED_STREET =
  /[\p{L}-]{3}(?:stra(?:ß|ss)e|str\.?|gasse|allee|platz|weg|damm|ufer|gade|gata|gatan|vägen|veien|vej|vei|torget|straat|laan|plein|kade|dijk|gracht|steeg|singel|utca|katu)$/iu;
/** Alte Dorfstrasse, An der Hauptstrasse, Nieuwe Kerkstraat: these belong to the street. */
const OF_A_STREET =
  /(?:^| )(?:am|an|auf|im|in|zum|zur|der|die|dem|den|de|het|bei|vor|hinter|(?:alt|neu|ober|unter|gro(?:ß|ss)|klein|hoh|lang|kurz|breit|vorder|hinter|nieuw|oud|grot|kort|hog|lag|first|norder|süder|oster|wester)e[rnsm]?|gamle|nye|store|lille|søndre|nordre|østre|vestre|norra|södra|östra|västra|stora|lilla|gamla|nya|sankt|st\.?|dr\.?|prof\.?)$/iu;
/** No. 00-00 110111, P.O. Box 00000000: digits that nobody calls. */
const IS_COUNTED =
  /(?:^|[ .,])(?:no|nr|n[°ºr]|num|nº|box|postfach|postbus|b\.?p|cep|zip|pin|plz)\.? ?:?$|#$/i;
/** tel./fax 25 000 07 12 behind a town: the words for a number are no part of it. */
const PHONE_LABEL =
  /^(?:tel|tél|telf?|telefon|telefono|teléfono|telefone|téléphone|phone|fono|fon|fax|mob|mobil|mobile|cell|cel|handy|whatsapp|wa|gsm|ph)\.?$/iu;
/** Suite 0000, Unit 0000: behind these words stands no postcode. */
const IS_ROOM =
  /^(?:unit|suite|ste|room|rm|flat|apt|floor|level|shop|lot|no|nr|box|block|studio|office|building|bldg)\b/i;
/** What is read by itself, so that whatever stands beside it is something else. */
const IS_ALONE = /^(?:company|name|latin|addr)$/;
/** A phone number, and no house number: it has seven digits or more. */
const ENDS_IN_NUMBER = /[(+]*\d(?:[ ().-]{0,3}\d){6,}$/;
const OPENING = /^[([{<≪⟪‹【〔〈《「『“„«]$/;
const CLOSING = /^[)\]}>≫⟫›】〕〉》」』”»]$/;

/** What may follow a sentence on its line. */
const IS_SOMETHING = /^(?:company|title|dept|mail|url|phone|sns)$/;

/** SIA "Mihon", ООО «Михон»: the form in front of the quotes says what they hold. */
const IS_QUOTED =
  /^(?:SIA|UAB|MB|AB|AS|IĮ|VšĮ|ООО|ОАО|ЗАО|ПАО|АО|ИП|ТОВ|ПП|ТДВ|ООД|ЕООД) ["«„“][^"«»„“”]+["»“”]$/u;

/** 丸山組, メガネの山本: a trade and the family that is in it. */
const isOfAFamily = (text: string): boolean => {
  const [, builder, dealer] = /^(?:(.{1,4})組|.{1,5}の(.{1,5}))$/.exec(text) ?? [];
  if (builder) return names.isFamily(builder);
  return (
    !!dealer &&
    (names.isFamily(dealer) ||
      // 肉のはしもと, but not 印刷のことなら
      (/^(?:[ぁ-ん]{2,4}[^るいうくすむぶぐ]|[ァ-ヶー]{3,6})$/u.test(dealer) &&
        !/^(?:こと|もの|とき|ため|ところ|ほう|なか|まま)|(?:なら|から|まで|より|ので|には|では|とは)$/.test(
          dealer
        ))) &&
    kind.isTrade(text.slice(0, -dealer.length - 1))
  );
};

/** 北欧家具のソルト, お茶の山峡園: what they sell, and what they are called. */
const isOfATrade = (text: string): boolean => {
  const [, front, name] = /^([^ の]{1,8})の([^ の]{2,8})$/u.exec(text) ?? [];
  if (!front || !name || kind.isJob(text) || kind.isPart(text) || isNotice(text)) return false;
  // 花のある暮らし, お茶の時間, 本の話 say something about it
  const isSaid =
    /^(?:ある|ない|いる|こと|もの|ため|まち|街|町|国|里|会|日|時間|話|道|先生|専門|相談|販売|製造|卸|会社|仕事|お|ご)|[をにがはでへ]|(?:教室|教え方|作り方|楽しみ方|魅力|世界|暮らし|写真|本|日)$/u.test(
      name
    );
  const trade = front.replace(/^お/, '');
  return (
    !isSaid &&
    [0, 1, 2, 3, 4].some((from) => trade.length > from && kind.isTrade(trade.slice(from)))
  );
};

/**
 * ソラナ 営業部, MARINE SPORTS CLUB 営業部: nothing says that the first words are a
 * part of the department. In DX 推進部 and 第二 営業部 they are.
 */
const isLedByAName = (text: string): boolean => {
  const words = text.split(' ');
  if (/^(?:\p{Lu}[\p{Lu}\d&'’.-]+ ){2,}[^ ]+[部課室係]$/u.test(text)) return true;
  const isWork = (word: string) =>
    isJapanese(word)
      ? kind.isUsual(word) ||
        kind.isBusiness(word) ||
        kind.isArea(word) ||
        kind.isDepartment(word) === 'sure' ||
        /^第?[一二三四五六七八九十\d]+$|[東西南北]$|^[東西]日本$/u.test(word)
      : kind.isCommon(word) || /^\p{Lu}[\p{Lu}&/+]{0,2}$/u.test(word);
  return /[部課室係]$/u.test(words[words.length - 1]) && !words.slice(0, -1).every(isWork);
};

/** What a run is asked. Everything that needs the line around it is prepared here. */
class Divider {
  /** For each word: what a run of words that begins here is for certain, and where it ends. */
  private readonly surely: { kind: Kind; last: number }[][];
  /** V92 XX00, LS0 0AA: whether this word is the second half of a postcode. */
  private readonly inCode: boolean[];
  /** For each word: where the longest notice ends that begins with it. */
  private readonly notices: number[] = [];
  /** みほん in 株式会社 みほん: the words that are one name with the word in front of them. */
  private readonly bonds: ReadonlySet<number>;
  /** The last words of names that are likely: a known family name, and one word behind it. */
  private readonly named = new Set<number>();
  /** Whether the words from here to there are only said: many runs ask about the same ones. */
  private readonly onlySaid = new Map<number, boolean>();
  /** The first and the last word of every number that somebody is called at, and no postcode. */
  private readonly numbers: { first: number; last: number }[] = [];

  constructor(
    readonly line: Line,
    readonly isChinese: boolean
  ) {
    this.surely = line.words.map(() => []);
    this.bonds = bondsIn(line.words);
    this.inCode = line.words.map(({ text }, i) => {
      const front = line.words[i - 1]?.text ?? '';
      return /^[A-Z]{1,2}\d[A-Z\d]?$/.test(front) && isSureCode(`${front} ${text}`);
    });
  }

  divide(): Item[] {
    const { words } = this.line;
    if (!words.length) return [];
    const most = words.length > PARAGRAPH.words ? PARAGRAPH.most : MOST;
    const answers: Weighed[] = [];
    const ask = (first: number, last: number, about: (run: Run) => Answer[]) => {
      if (!this.isWhole(first, last)) return;
      const run = new Run(words.slice(first, last + 1));
      for (const answer of about(run)) {
        const torn = answer.cost > 1.1 && this.isTorn(run, first, last) ? 0.3 : 0;
        answers.push({ ...answer, cost: answer.cost + torn, first, last });
      }
    };
    const each = (length: number, about: (first: number, last: number) => void) => {
      for (let first = 0; first < words.length; first++)
        for (let last = first; last < Math.min(words.length, first + length); last++)
          about(first, last);
    };
    // ☎ 03-0000-0000 is a number, but 👤 佐藤 健一 is a name behind a picture, and ~Cafe Mihon~ a shop
    const isTrimming = ({ text }: Word) => isPicture(text) || text === '~';
    const askPlain: typeof ask = (first, last, about) => {
      if (!isTrimming(words[first]) && !isTrimming(words[last])) ask(first, last, about);
    };
    // facts and single kinds first: an address or a company may hold none of them
    each(most.words, (first, last) => {
      ask(first, last, (run) => this.facts(run));
      askPlain(first, last, (run) => [...this.labelled(run, first), ...this.words(run, first)]);
    });
    /** Hours, licences, greetings: whatever is said around the facts, between two things that are certain. */
    const say = () =>
      each(most.words, (first, last) => {
        const isShown = isPicture(words[first].text) || isPicture(words[last].text);
        if (!isShown && this.isBounded(first, last))
          ask(first, last, (run) => this.said(run, first));
      });
    let known = 0;
    const learn = () => {
      for (const { kind: what, cost, first, last, isMaybe, hints } of answers.slice(known)) {
        if (cost <= 1.1 && !isMaybe && what !== 'label')
          this.surely[first].push({ kind: what, last });
        if (what === 'name' && hints?.family && last > first && cost < 1.4) this.named.add(last);
        if (what === 'phone' && this.isNumber(first, last)) this.numbers.push({ first, last });
      }
      known = answers.length;
    };
    learn();
    // then what is said around them, which ends where a number or an address begins
    say();
    learn();
    each(most.words, (first, last) =>
      askPlain(first, last, (run) => [...this.company(run, first), ...this.name(run, first)])
    );
    learn();
    each(most.address, (first, last) => askPlain(first, last, (run) => this.address(run, first)));
    learn();
    // 藤森 健太 予約優先: with the name known, what follows it can be read as well
    if (this.named.size || this.surely.some((list) => list.some((one) => IS_ALONE.test(one.kind))))
      say();
    for (const { kind: what, last } of [...answers])
      if (what === 'phone' || what === 'mail' || what === 'url') this.remark(last, what, ask);
    for (const [first, last] of [[0, words.length - 1] as const, ...this.stretches()])
      ask(first, last, (run) => this.sentence(run, first));
    const certain = new Certain(answers, words);
    const firms = answers.filter((one) => one.kind === 'company');
    const bonds = [...this.bonds].filter((i) =>
      firms.some(({ first, last }) => first < i && last >= i)
    );
    /** What may stand behind a sentence. */
    const others = answers.filter(({ kind: what, hints, isMaybe }) =>
      IS_SOMETHING.test(what)
        ? !isMaybe
        : /^(?:name|latin)$/.test(what) && !!(hints?.family || hints?.given)
    );
    /** What may be two things, and the word where the second one begins, if that is known. */
    const twos = new Map<Weighed, number | undefined>();
    const isRight = (answer: Weighed): boolean => {
      const { first, last } = answer;
      if (bonds.some((i) => first === i || last === i - 1)) return false;
      if (certain.cutsFact(answer) || this.endsInLabel(answer)) return false;
      if (this.isBeforeItsNumber(answer) || certain.takesHouseNumber(answer)) return false;
      if (answer.kind === 'notice')
        if (this.isBesideNotice(certain, first, last) || this.goesOn(others, first, last))
          return false;
      // みほん工務店　定休日：水曜日: a notice is no reason to lose the company in front of it
      if (answer.kind === 'notice') {
        const { text } = new Run(words.slice(first, last + 1));
        const isSaid = (answer.isProse || isSaying(text)) && !isOneSaying(text);
        return !this.hidesSomething(first, last) && !(isSaid && certain.isMadeOf(first, last));
      }
      const value = answer.isLabelled ? (this.labelAt(first, last)?.next ?? first) : first;
      if (!/^(?:mail|url|phone|sns)$/.test(answer.kind) && this.hasLabelInside(value, last))
        return false;
      if (answer.isOneFirm) return true;
      const later = this.beginsLater(answer);
      const two =
        certain.holdsTwo(answer, value) || ((later !== undefined || answer.isOfTwo) && 'maybe');
      if (two === 'maybe') {
        answer.cost += 0.1;
        twos.set(answer, later);
      }
      return two !== 'sure';
    };
    const right = answers.filter(isRight);
    const items = this.cheapest(right, 0, words.length - 1);
    // Greg Paulson Paulson Landscaping: a company, unless he is the only one here (./index)
    // and Physio am See, Hauptstrasse 00 has small words, and is no sentence all the same
    const parts = right.filter((one) => !twos.has(one) && !one.isProse);
    for (const { answer, item } of items) {
      if (!answer || !twos.has(answer)) continue;
      const { first, last } = answer;
      const later = twos.get(answer);
      const all =
        later === undefined
          ? this.cheapest(parts, first, last)
          : [...this.cheapest(parts, first, later - 1), ...this.cheapest(parts, later, last)];
      item.apart = this.joined(all.map((one) => one.item));
    }
    return withLeads(this.joined(items.map((one) => one.item)), words);
  }

  /** web:mihon.example.jp ISO9001認証取得, nail room mika ご予約はLINEから: a notice, and something else. */
  private isBesideNotice(certain: Certain, first: number, last: number): boolean {
    const { words } = this.line;
    const { text } = new Run(words.slice(first, last + 1));
    if (last - first >= PARAGRAPH.words) return false;
    // www.example.com, CONFIDENTIAL: This e-mail …: whatever is said, it begins behind the fact
    const isSaid =
      isRegister(text) ||
      isOfEvent(text) ||
      isTimed(text) ||
      isOneSaying(text) ||
      (isAllSaid(text) && !certain.leadsWithFact(first, last));
    if (!this.greets(first, last) && isSaid) return false;
    const isNoticeAt = (from: number, to: number) =>
      this.isOnlySaid(from, to, (said) => kind.isSlogan(said));
    if (certain.hasNotice(first, last, isNoticeAt)) return true;
    // two words or more in Latin letters, and none of them says where or how: Instagram DM にて受付中
    const at = words.findIndex((word, i) => i >= first && word.isWord && isJapanese(word.text));
    const front = words.slice(first, Math.max(first, at)).map((word) => word.text);
    if (SEPARATES.test(front[front.length - 1] ?? '')) front.pop();
    const isName =
      front.length > 1 &&
      front.every((word) => /^\p{L}[\p{L}'’&.]*$/u.test(word)) &&
      !front.some((word) => isService(word) || isPhoneWord(word) || !!announced(word)) &&
      !/^[A-Z]{2,4}$/.test(front.join(''));
    return isName && isJapanese(text) && words[at].gap > 0 && isNoticeAt(at, last);
  }

  /** Whether all of this, without the signs around it, is a notice or a sentence. */
  private isOnlySaid(from: number, to: number, isElse?: (text: string) => boolean): boolean {
    const { words } = this.line;
    while (from < to && !words[from].isWord && !OPENING.test(words[from].text)) from++;
    while (to > from && !words[to].isWord && !CLOSING.test(words[to].text)) to--;
    if (!this.isWhole(from, to)) return false;
    const key = from * words.length + to;
    const known = this.onlySaid.get(key);
    if (known) return true;
    const { text } = new Run(words.slice(from, to + 1));
    const isSaid = known ?? (isNotice(text) || kind.isSentence(text) || kind.isGreeting(text));
    this.onlySaid.set(key, isSaid);
    return isSaid || !!isElse?.(text);
  }

  /** よろしくお願いします。 佐藤: behind the end of a sentence stands somebody, or their company. */
  private goesOn(others: readonly Weighed[], first: number, last: number): boolean {
    const { words } = this.line;
    if (last - first >= PARAGRAPH.words) return false;
    let end = last - 1;
    while (end >= first && !isEnding(words[end].text)) end--;
    const { text } = new Run(words.slice(first, last + 1));
    if (end < first || isRegister(text)) return false;
    // “Make it simple.” – Don D.: whoever said it; How did I do? Tell my manager
    if (/^["“”„«].*["“”»] ?[-–—―~]/u.test(text)) return false;
    if (/(?:^| )(?:my|me|us|our|your)(?: |$)/i.test(new Run(words.slice(end + 1, last + 1)).text))
      return false;
    const rest = this.cheapest(others, end + 1, last);
    return rest.length > 0 && rest.every(({ answer }) => answer);
  }

  /** みほん市議会 事務所：〒000-0000 …: the last word is the label of what follows. */
  private endsInLabel({ kind: what, first, last, isLabelled }: Weighed): boolean {
    const { words } = this.line;
    if (first === last || isLabelled || words[last + 1]?.text !== ':') return false;
    if (!/^(?:title|dept|company|name|latin|kana)$/.test(what)) return false;
    const { text } = words[last];
    return isLabelOfFact(text) || isPhoneWord(text) || !!announced(text) || !!kind.isSite(text);
  }

  /** Jl. Sudirman No. in front of 0, Jakarta: the number belongs to it. */
  private isBeforeItsNumber({ kind: what, last }: Weighed): boolean {
    const { words } = this.line;
    if (what === 'label' || !/^\d/.test(words[last + 1]?.text ?? '')) return false;
    const { text } = new Run(words.slice(Math.max(0, last - 1), last + 1));
    return /(?:^|[ .,])(?:no|nr|n[°º]|num|nº)\.?$|#$/i.test(text) && last > 0;
  }

  /** 役職：係長 氏名：佐藤 健一: where a second label stands, a second thing begins. */
  private hasLabelInside(first: number, last: number): boolean {
    const { words } = this.line;
    for (let i = first + 1; i < last; i++) {
      if (!words[i].isWord || (!words[i].gap && words[i - 1].isWord)) continue;
      const label = this.labelAt(i, last);
      if (!label || label.next > last) continue;
      const isColon = label.hasColon && words[label.next - 1].text !== '|';
      if (isColon || words[label.next].gap >= GAP.wide) return true;
    }
    return false;
  }

  /**
   * Holt Surveying, 00 King Street, Bristol; Kjær Keramik Vestergade 0, 8000 Aarhus C: the
   * address may as well begin later than the run does. The word where that is.
   */
  private beginsLater({ kind: what, first, last }: Weighed): number | undefined {
    if (what !== 'addr') return undefined;
    const { words } = this.line;
    const isComma = ({ text }: Word) => text === ',';
    const textOf = (from: number, to: number) => new Run(words.slice(from, to + 1)).text;
    const comma = words.findIndex((word, i) => i > first && i < last && isComma(word));
    if (comma > 0 && !this.isPlace(first, comma - 1)) {
      const next = words.findIndex((word, i) => i > comma && word.isWord);
      const end = words.findIndex((word, i) => i > next && isComma(word));
      const part = textOf(next, end < 0 || end > last ? last : end - 1);
      // Château d'Estrées, 33000 Bordeaux; The Pier, Isle of Tiree PA77 0AA: behind it is no street
      const isNumbered =
        /^(?:\p{L}+\.? ?|#)?\d/u.test(part) &&
        !/^(?:\d{4,6}|[A-Z]{1,2}\d.*\d[A-Z]{2})(?: |$)/.test(part) &&
        // Butler, PA 16001; Zapopan, Jalisco 45100: a region and its code, and in front of it a town
        !(/^\p{L}+\.? \d{4,6}$/u.test(part) && !IS_ROOM.test(part));
      const isOpen = !isHouse(textOf(first, comma - 1));
      return isOpen && (isStreet(part) || isNumbered) ? next : undefined;
    }
    for (let i = first + 1; i < last; i++) {
      const { text, isWord, gap } = words[i];
      if (!isWord || !gap || !words[i - 1].isWord) break;
      const front = textOf(first, i - 1);
      const isOpen =
        !/\d/.test(front) &&
        !isStreet(front) &&
        !placeIn(front) &&
        !isHouse(front) &&
        !isTown(front);
      if (!isOpen) break;
      if (/^\d/.test(text)) {
        const rest = textOf(i, last);
        return /^\d+[a-z]?(?: bis| ter)?,? \p{L}/iu.test(rest) && isStreet(rest) ? i : undefined;
      }
      // Alte Dorfstrasse 00 and Hans Lindenstrasse 00 are all of it
      const isNumbered = /^\d/.test(words[i + 1].text) && NAMED_STREET.test(text);
      if (isNumbered && !OF_A_STREET.test(front) && / /.test(front)) return i;
    }
    return undefined;
  }

  /** Tel. 01 99 00 01 11, 930 000 132: long enough, or with a label, and no postcode. */
  private isNumber(first: number, last: number): boolean {
    const { text } = new Run(this.line.words.slice(first, last + 1));
    if (placeIn(text) === 'code') return false;
    return text.replace(/\D/g, '').length > (/^\p{L}/u.test(text) ? 5 : 7);
  }

  /** Whether these words are a part of an address by themselves: a street, a town, a code. */
  private isPlace(first: number, last: number): boolean {
    const { text } = new Run(this.line.words.slice(first, last + 1));
    if (placeIn(text) === 'code') return true;
    if (this.numbers.some((one) => one.first === first)) return false;
    return /\d/.test(text) || isStreet(text) || isTown(text) || kind.isArea(text);
  }

  /**
   * Holt Surveying • 00 King Street, Bristol; 00 Main St, Asheville, NC 28801 • 828-555-0125:
   * a sign with space around it, and in front of it or behind it stands something else.
   */
  private isOfTwo(first: number, last: number): boolean {
    const { words } = this.line;
    // 07700 900112, Unit 0, Mill Yard; Plac Wolności 0/00, 61-738 Poznań, 61 000 00 50
    const isBehind = (i: number) => i > first && !words[i - 1].isWord;
    const isSign = (i: number) => words[i]?.text === ',' || SEPARATES.test(words[i]?.text ?? '');
    for (const { first: i, last: end } of this.numbers) {
      if (i < first || i > last) continue;
      if (i === first || (isBehind(i) && isSign(i - 1))) return true;
      // 0 Main Street, Denver, CO 80202 (303) 555-0101; but Carrera 00 No. 00-00 110111 is all of it
      if (end === last && !IS_COUNTED.test(new Run(words.slice(first, i)).text)) return true;
    }
    const signs = words.flatMap(({ text, gap }, i) =>
      i > first && i < last && SEPARATES.test(text) && gap > 0 && words[i + 1].gap > 0 ? [i] : []
    );
    if (!signs.length) return false;
    const [begin, end] = [signs[0], signs[signs.length - 1]];
    if (!this.isPlace(first, begin - 1)) return true;
    if (this.isPlace(end + 1, last)) return false;
    // 0 Mill Lane • Machynlleth: a town may be called anything
    const { text } = new Run(words.slice(end + 1, last + 1));
    const isNamed = /^\p{Lu}[\p{L}.'’-]+(?: \p{L}[\p{L}.'’-]+){0,2}$/u.test(text);
    const isKnown = this.surely[end + 1].some((one) => one.last === last && one.kind !== 'area');
    const isOpen = !hasTown(new Run(words.slice(first, end)).text);
    return !(isNamed && !isKnown && isOpen && !isPhoneWord(text) && !names.isGivenInLatin(text));
  }

  /** The cheapest way through these words. */
  private cheapest(answers: readonly Weighed[], first: number, last: number) {
    const { words, n } = this.line;
    // Red Gum Constructions Pty Ltd, 0 George Street: a line is cut at its signs, and not beside them
    const isCut = ({ text }: Word) =>
      text === ',' || SEPARATES.test(text) || OPENING.test(text) || CLOSING.test(text);
    const isSigned = words.some((word) => isCut(word));
    const between = (i: number) =>
      isSigned && i > 0 && i < words.length && words[i].gap < GAP.wide
        ? [words[i - 1], words[i]].some(isCut)
          ? 0
          : 0.01
        : 0;
    const price = (answer: Weighed) =>
      answer.cost + between(answer.first) + between(answer.last + 1);
    /** By the word that they end with. */
    const endingAt = new Map<number, Weighed[]>();
    for (const answer of answers) {
      if (answer.first < first || answer.last > last) continue;
      const list = endingAt.get(answer.last);
      if (list) list.push(answer);
      else endingAt.set(answer.last, [answer]);
    }
    const best: { cost: number; by?: Weighed; from: number }[] = [];
    best[first] = { cost: 0, from: first };
    for (let end = first + 1; end <= last + 1; end++) {
      const left = words[end - 1].isWord ? LEFT_OVER : 0;
      best[end] = { cost: best[end - 1].cost + left, from: end - 1 };
      for (const answer of endingAt.get(end - 1) ?? []) {
        const cost = best[answer.first].cost + price(answer);
        if (cost < best[end].cost - 1e-9) best[end] = { cost, by: answer, from: answer.first };
      }
    }
    const items: { item: Item; answer?: Weighed }[] = [];
    let loose: number[] = [];
    const flush = () => {
      if (loose.length) items.push(...this.leftOver(loose).map((item) => ({ item })));
      loose = [];
    };
    for (let end = last + 1; end > first; end = best[end].from) {
      const { by } = best[end];
      if (!by) loose.unshift(end - 1);
      else {
        flush();
        const whole = new Run(words.slice(by.first, by.last + 1));
        const { from = 0, to = whole.text.length, ...answer } = by;
        const item: Item = {
          ...{ line: n, whole, at: whole.at(from, to) },
          ...{ raw: whole.raw.slice(from, to), text: whole.text.slice(from, to) },
          ...answer,
        };
        items.push({ item, answer: by });
      }
    }
    flush();
    return items.reverse();
  }

  /** 本とお茶 ひなげし: two words side by side, and nobody knows either of them. */
  private joined(items: readonly Item[]): Item[] {
    const isLoose = ({ kind: what, hints, isLabelled }: Item) =>
      !isLabelled &&
      (what === 'unknown' ||
        ((what === 'kana' || what === 'latin' || what === 'name') &&
          !hints?.given &&
          !hints?.family));
    const list: Item[] = [];
    for (const item of items) {
      const last = list[list.length - 1];
      const isBeside = last?.last === item.first - 1 && this.line.words[item.first].gap < GAP.wide;
      const isReading =
        item.kind === 'kana' && !!last && names.heardIn(last.text, item.text).points > 0;
      const isPair = last && isBeside && isLoose(last) && isLoose(item) && !isReading;
      if (!isPair || (last.kind !== 'unknown' && item.kind !== 'unknown')) {
        list.push(item);
        continue;
      }
      const whole = new Run(this.line.words.slice(last.first, item.last + 1));
      list[list.length - 1] = {
        ...{
          kind: 'unknown',
          cost: LEFT_OVER,
          line: item.line,
          first: last.first,
          last: item.last,
        },
        ...{ whole, raw: whole.raw, text: whole.text, at: whole.at() },
      };
    }
    return list;
  }

  // ---- runs

  /** It begins and ends with a word, or with brackets that both are in it. */
  private isWhole(first: number, last: number): boolean {
    // nothing begins or ends in the middle of a postcode
    if (this.inCode[first] || this.inCode[last + 1]) return false;
    const { words } = this.line;
    const isEdge = ({ isWord, text }: Word) =>
      isWord || /^[+〒~#@&©]/.test(text) || isPicture(text);
    if (!isEdge(words[first]) && !OPENING.test(words[first].text)) return false;
    // 佐藤＠みほん工業: nothing ends with it
    if (words[last].text === '@') return false;
    // SIA "Mihon": the quote at the end closes the one inside
    const quotes = words.slice(first, last + 1).filter(({ text }) => text === '"').length;
    if (
      !isEdge(words[last]) &&
      !CLOSING.test(words[last].text) &&
      !(words[last].text === '"' && quotes === 2 && isEdge(words[first])) &&
      !/^[:.!?。！？]$/.test(words[last].text) &&
      !this.echoIn(first, last)
    )
      return false;
    // 11:00 CLOSE 19:00: nothing begins or ends in the middle of a time
    const isTime = (i: number) =>
      words[i]?.text === ':' &&
      !words[i].gap &&
      !words[i + 1]?.gap &&
      /\d$/.test(words[i - 1]?.text ?? '') &&
      /^\d/.test(words[i + 1]?.text ?? '');
    if (isTime(first - 1) || isTime(last + 1)) return false;
    let depth = 0;
    let hasWord = false;
    // FAX > 03-0000-0000: with nothing opened on the line it is an arrow
    const isLone = (open: string) => !words.some((word) => word.text === open);
    // TEL)03-0000-0000
    const isArrow = (text: string, i: number) =>
      (text === '>' && isLone('<')) ||
      (text === ')' && isLone('(') && isPhoneWord(words[i - 1]?.text ?? ''));
    for (let i = first; i <= last; i++) {
      const { text, isWord } = words[i];
      hasWord ||= isWord || isPicture(text);
      if (OPENING.test(text)) depth++;
      else if (CLOSING.test(text) && !isArrow(text, i) && depth-- === 0) return false;
      // (代表) 03-…: a bracket may close inside, but not all of the run may be two of them
    }
    return depth === 0 && hasWord;
  }

  /** 整体院 楽 -RAKU-: between dashes, the same name in other letters. Where that begins, or 0. */
  private echoIn(first: number, last: number): number {
    const { words } = this.line;
    if (!DASH.test(words[last].text) || words[last].gap) return 0;
    for (let i = last - 1; i > first && last - i < 5; i--) {
      const { text, gap, isWord } = words[i];
      if (DASH.test(text)) return i < last - 1 && gap && !words[i + 1].gap ? i : 0;
      if (!isWord || /\d/.test(text)) return 0;
    }
    return 0;
  }

  /** 潮音寺 リオ　課長: リオ stands closer to the word in front of it than to the one behind. */
  private isTorn({ widest }: Run, first: number, last: number): boolean {
    const { words } = this.line;
    const [before, after] = [words[first - 1], words[last + 1]];
    const isCloser = (word: Word) => word.gap > 0 && word.gap < widest;
    return (!!before?.isWord && isCloser(words[first])) || (!!after?.isWord && isCloser(after));
  }

  /** 青森県五所川原市…: somebody left the end out. */
  private isBroken(last: number): boolean {
    return /^,? ?(?:…|‥|\.{2,3})+\)?(?:[ ,、]|$)/.test(
      new Run(this.line.words.slice(last + 1)).text
    );
  }

  /** Something separates it from what stands around it: an edge of the line, a sign, a wide gap. */
  private isBounded(first: number, last: number): boolean {
    const { words } = this.line;
    const [before, after] = [words[first - 1], words[last + 1]];
    const isApart = (gap: number) => gap >= GAP.wide;
    const isFact = (one: { kind: Kind }) =>
      /^(?:mail|url|phone|sns)$/.test(one.kind) || IS_ALONE.test(one.kind);
    // 24時間受付 0120-000-000, 雨宮 静 古物商許可 第0号
    const isBehindFact = () =>
      this.named.has(first - 1) ||
      this.surely.some((list) => list.some((one) => one.last === first - 1 && isFact(one)));
    // よろしくお願いします 佐藤
    const isEnd = (word: Word) =>
      /。$|[ぁ-ん](?:ます|ました|です|でした|ません|ください|まで)$/.test(word.text);
    // 佐藤 拝
    const isLast = first === words.length - 1 && words[first].text === '拝';
    return (
      (!before ||
        !before.isWord ||
        isApart(words[first].gap) ||
        isEnd(before) ||
        isLast ||
        isBehindFact()) &&
      (!after ||
        !after.isWord ||
        isApart(after.gap) ||
        isEnd(words[last]) ||
        this.surely[last + 1].some(isFact))
    );
  }

  /** What stands between bars, bullets, brackets and wide gaps. */
  private stretches(): [number, number][] {
    const { words } = this.line;
    // お返事お待ちしております。 佐藤: the sentence ends in front of the name
    const upToEnd = ([from, to]: [number, number]): [number, number][] => {
      const end = words.findIndex(({ text }, i) => i >= from && i < to && isEnding(text));
      if (end < 0 || to - from >= PARAGRAPH.words) return [[from, to]];
      return [[from, to], [from, end], ...upToEnd([end + 1, to])];
    };
    const all = [...this.stretchesAt(GAP.far), ...this.stretchesAt(GAP.wide)].flatMap(upToEnd);
    // よろしくお願いします right behind a number
    const behind = this.surely.flatMap((list) =>
      list.flatMap(({ kind: what, last }): [number, number][] =>
        /^(?:mail|url|phone|sns)$/.test(what) || IS_ALONE.test(what)
          ? all.flatMap(([from, to]): [number, number][] => {
              // 080-0000-0000, お急ぎの場合は…
              const next = words.findIndex((word, i) => i > last && word.isWord);
              return last >= from && next > 0 && next <= to ? [[next, to]] : [];
            })
          : []
      )
    );
    const seen = new Set<string>();
    return [...all, ...behind].filter(([from, to]) => {
      const key = `${from} ${to}`;
      return !seen.has(key) && !!seen.add(key);
    });
  }

  private stretchesAt(least: number): [number, number][] {
    const { words } = this.line;
    const list: [number, number][] = [];
    let first = -1;
    words.forEach(({ gap, text, isWord }, i) => {
      const isCut = (!isWord && SIGN_INSIDE.test(text)) || /^[()]$/.test(text);
      if (first >= 0 && (gap >= least || isCut)) {
        list.push([first, i - 1]);
        first = -1;
      }
      if (first < 0 && !isCut) first = i;
      if (first >= 0 && i === words.length - 1) list.push([first, i]);
    });
    // 〜毎日に、花を〜: the signs around it are no part of it
    return list.flatMap(([from, to]): [number, number][] => {
      while (from < to && !words[from].isWord) from++;
      while (to > from && !words[to].isWord && !/^[.!?。！？)]$/.test(words[to].text)) to--;
      return words[from].isWord ? [[from, to]] : [];
    });
  }

  /** What nobody could read, joined again where nothing separates it. */
  private leftOver(indexes: readonly number[]): Item[] {
    const { words, n } = this.line;
    const runs: number[][] = [];
    for (const i of indexes) {
      const last = runs[runs.length - 1];
      const { isWord, text } = words[i];
      if (!isWord && (SIGN_INSIDE.test(text) || isPicture(text))) runs.push([]);
      else if (last && words[i].gap < GAP.far) last.push(i);
      else runs.push([i]);
    }
    const items = runs.flatMap((run): Item[] => {
      const isWord = (i: number) => words[i].isWord;
      const [first, last] = [run.find(isWord), run.findLast(isWord)];
      if (first === undefined || last === undefined) return [];
      const whole = new Run(words.slice(first, last + 1));
      const { raw, text } = whole;
      return [
        {
          kind: 'unknown',
          cost: LEFT_OVER,
          line: n,
          first,
          last,
          whole,
          raw,
          text,
          at: whole.at(),
        },
      ];
    });
    return items.reverse();
  }

  /** A sign between two of these words says that they are two things. */
  private isSplit({ words }: Run): boolean {
    return words.some(({ text, isWord, gap }, i) => {
      if (isWord) return false;
      const isBetween = i > 0 && i < words.length - 1;
      const isDot = /^[•·∙・]$/.test(text) && gap > 0 && !!words[i + 1]?.gap;
      return (isBetween && (DASH.test(text) || isDot)) || SIGN_INSIDE.test(text) || isPicture(text);
    });
  }

  /** Clara Beaumont · Head of Studio · Atelier Beaumont */
  private isDotted({ words }: Run): boolean {
    return words.some(
      ({ text, gap }, i) => i > 0 && /^[•·∙・]$/.test(text) && gap > 0 && !!words[i + 1]?.gap
    );
  }

  private isSurely(first: number, last: number, kinds: readonly Kind[]): boolean {
    return this.surely[first].some((one) => one.last === last && kinds.includes(one.kind));
  }

  /** Whether something else for certain stands inside these words. */
  private holds(first: number, last: number, kinds: readonly Kind[]): boolean {
    for (let i = first; i <= last; i++)
      if (this.surely[i].some((one) => one.last <= last && kinds.includes(one.kind))) return true;
    return false;
  }

  /**
   * 東京都渋谷区神南0-0-0 渋谷駅徒歩5分, 株式会社みほん オフィスを移転しました: where a notice begins,
   * something else has ended, and it doesn't end in the middle of one either.
   */
  private endsInNotice(first: number, last: number): boolean {
    for (let i = first + 1; i <= last; i++) {
      this.notices[i] ??= this.noticeFrom(i);
      if (this.notices[i] >= last) return true;
    }
    return false;
  }

  /** The last word of the longest notice that begins here, behind a gap or a bracket, or -1. */
  private noticeFrom(first: number): number {
    const { words } = this.line;
    const isStart = (i: number) =>
      OPENING.test(words[i].text) ||
      (words[i].isWord && (!!words[i].gap || !words[i - 1].isWord) && !this.bonds.has(i));
    if (!isStart(first)) return -1;
    // 神南0-0-0 登録番号 T0…: the notice begins behind the first word, which says nothing of it
    const isLate = (last: number) => {
      for (let i = first + 1; i <= last; i++) {
        // but 東京税理士会 登録番号 000000 is all of it
        const isPart = () =>
          this.isAside(first, i - 1) || isOffice(new Run(words.slice(first, i)).text);
        if (isStart(i) && this.isAside(i, last) && !isPart()) return true;
      }
      return false;
    };
    for (let last = Math.min(words.length - 1, first + 7); last >= first; last--)
      if (this.isAside(first, last) && !isLate(last)) return last;
    return -1;
  }

  /** A notice, or something said: よろしくお願いいたします. */
  private isAside(first: number, last: number): boolean {
    const { words } = this.line;
    if (!this.isWhole(first, last)) return false;
    const text = new Run(words.slice(first, last + 1)).text.replace(/^\((.*)\)$/, '$1');
    // 神南0-0-0　花のある毎日を: what sounds like something said may also be a building, right behind the number
    const isSaid =
      isJapanese(text) &&
      (words[first].gap >= GAP.wide ||
        /(?:ます|ました|ません|です|ください|下さい|から|まで|[!?！？。])$/.test(text));
    return isNotice(text) || (isSaid && kind.isSentence(text));
  }

  /** Whether this notice has something certain in front of it or behind it that is no part of it. */
  private hidesSomething(first: number, last: number): boolean {
    const { words } = this.line;
    if (last - first >= PARAGRAPH.words) return false;
    const isNoticeAt = (from: number, to: number) => this.isOnlySaid(from, to);
    // 理容師免許 第000号, 古物商許可 東京都公安委員会: these are what the notice is about
    const isOne = ({ kind: what, last: end }: { kind: Kind; last: number }, from: number) => {
      const { text } = new Run(words.slice(from, end + 1));
      const isPart = isNotice(text) || isOffice(text);
      return !isPart && (IS_ALONE.test(what) || /^(?:title|dept|latin)$/.test(what));
    };
    const { text: all } = new Run(words.slice(first, last + 1));
    // Winner, Best Bakery 2025: whatever follows is the prize
    const isPrize = /^(?:winners?|finalists?|runners?-up|shortlisted|nominated|awarded)\b/i.test(
      all
    );
    // Need help? Visit our support centre
    if (/[?!] ?\S/.test(all) && !isJapanese(all)) return false;
    if (isRegister(all) || isPrize || isTimed(all) || isWork(all) || isAllSaid(all) || isEvent(all))
      return false;
    // Proud member of the Chamber of Commerce
    const isLed = (from: number, to: number) =>
      /(?:^| )(?:of|by|for|in|at|on|off|the|with|from|to|our|your|my|an?|all|every)$|^certified$/i.test(
        new Run(words.slice(from, to + 1)).text
      );
    for (let i = first; i <= last; i++)
      for (const one of this.surely[i]) {
        if (one.last > last || (i === first && one.last === last) || !isOne(one, i)) continue;
        const [isFront, isEnd] = [i === first, one.last === last];
        if (!isFront && isLed(first, i - 1)) continue;
        const isApart = (n: number) => !words[n].isWord || words[n].gap >= GAP.wide;
        // 代表 藤森 健太 東京弁護士会所属: whatever stands in front of a name, the notice begins behind it
        const isFree = IS_ALONE.test(one.kind);
        const [hasMore, hasFront] = [!isEnd && one.last < last, !isFront];
        if (
          hasMore &&
          (isFree || (isFront && isApart(one.last + 1))) &&
          isNoticeAt(one.last + 1, last)
        )
          return true;
        if (hasFront && (isFree || (isEnd && isApart(i))) && isNoticeAt(first, i - 1)) return true;
      }
    return false;
  }

  // ---- facts

  private facts(run: Run): Answer[] {
    const { text, widest } = run;
    const answers: Answer[] = [];
    const isCut = ({ text: sign }: Word) => /^[|■●□◆◇▲△▼▽★☆※→⇒▶►"]/.test(sign);
    const cut = run.words.findIndex((word, i) => i > 0 && isCut(word));
    const before = new Run(run.words.slice(0, Math.max(0, cut))).text;
    // FAX｜03-0000-0000: the sign belongs to the label in front of it
    const isBehindLabel =
      cut > 0 &&
      /^[|→⇒▶►]$/.test(run.words[cut].text) &&
      (isLabelOfFact(before) || labelBefore(before)?.from === 0) &&
      !run.words.slice(cut + 1).some(isCut);
    if (cut > 0 && !isBehindLabel) return [];
    // two of them with a sign between are two; one with the sign in it costs more than two would
    const inner = run.words.length > 1 && /[/,;]/.test(text.replace(/^https?:\/\//i, ''));
    const mail = text.includes('@') && mailIn(text);
    if (mail) answers.push({ ...mail, kind: 'mail', cost: inner ? 2.5 : 1 });
    const account = widest < GAP.far && accountIn(text);
    // LinkedIn: Haruka Asami: that is how the page is called, and nobody's account has a space in it
    const next = this.line.words[this.line.words.indexOf(run.words[run.words.length - 1]) + 1];
    const isPhrase =
      !!next?.isWord &&
      next.gap === GAP.space &&
      /[: ]\p{Lu}[\p{L}’'-]*$/u.test(text) &&
      /^\p{Lu}[\p{L}’'.-]*$/u.test(next.text);
    if (account && !isPhrase)
      answers.push({
        ...account,
        kind: 'sns',
        cost: account.isLabelled ? 1 : 1.05,
      });
    const link = text.includes('.') && linkIn(text);
    // example.jp/info@example.jp is a link and a mail address
    if (link && !/\/[^/]+@[^/]+\.\w+$/.test(text)) answers.push({ ...link, kind: 'url', cost: 1 });
    if (isExtension(text)) return [{ kind: 'ext', cost: 1 }];
    if (!answers.length && isRegister(text)) return [{ kind: 'notice', cost: 1 }];
    // Lun–Ven 9.00–18.00
    if (isHours(text)) return answers;
    // 代表 090-0000-0000: a phone in somebody's pocket is no switchboard, so this is what they are
    const isRank = /^代表(?:者)?[ :,、・|/–—-]*(?:\+81 ?)?0?[789]0[- ]?\d{4}/.test(text);
    // (312) 555-0122, 000 W. Wacker Drive: behind a comma begins something else
    const isOne = !isRank && !/\d, \d/.test(text);
    const phone = isOne && /\d(?:\D{0,3}\d){5}/.test(text) && phoneIn(text);
    // 佐藤 健一 ｜ 代表 ｜ 03-0000-0000: here it is what somebody is, and not whose number
    const isTitle =
      !!phone &&
      !!phone.note &&
      run.words[0] !== this.line.words[0] &&
      !!kind.isJob(phone.note) &&
      /^[^\d:]*[|/→⇒▶►]/.test(text);
    if (phone && !isTitle) {
      // 直通 03-0000-0000: a word without brackets belongs to the number behind it
      const isBare = !!phone.number?.note && /\d ?(?:代表|直通)$/.test(text);
      const { words } = this.line;
      // 8000 Aarhus C +45 00 00 00 00: in Denmark the letter is a part of the town
      const isOfTown =
        /^[CKNSVØ]$/.test(run.words[0].text) &&
        /(?:^|[ ,])\d{4} \p{Lu}\p{Ll}+$/u.test(
          new Run(words.slice(0, words.indexOf(run.words[0]))).text
        );
      const cost =
        1 +
        (isOfTown ? 0.05 : 0) +
        (phone.number || phone.isLabelled ? 0 : 0.3) +
        (isBare ? 0.2 : 0) +
        this.taken(run, phone);
      answers.push({ ...phone, phone, kind: 'phone', cost });
    } else if (!phone && widest < GAP.far && isDigits(text)) {
      // 55 00 00 83: if nothing else explains it, the rest of the text may (./numbers)
      const digits = { from: 0, to: text.length, isLabelled: false, kinds: [] };
      answers.push({ kind: 'phone', phone: digits, cost: 2.9, isMaybe: true });
    }
    return answers;
  }

  /** What a number costs more with a word that speaks of the number beside it. */
  private taken(run: Run, { to }: FoundPhone): number {
    const { words } = this.line;
    const first = words.indexOf(run.words[0]);
    const end = first + run.words.length;
    const front = first > 0 ? new Run(words.slice(0, first)).text : '';
    if (ENDS_IN_NUMBER.test(front)) {
      // 090-0000-0000（携帯） 03-0000-0000（直通）
      if (run.words[0].text === '(') return this.isForNext(first) ? 0 : 0.1;
      const kinds = labelBefore(front.replace(ENDS_IN_NUMBER, ''))?.kinds;
      // TEL 03-0000-0000 代表 / FAX 03-0000-0000; but a fax has no 直通, and 直通 TEL is one label
      if (/^(?:代表|直通)(?: ?[^\d\p{L} (+:]| (?=\p{L}))/u.test(run.text))
        return !kinds?.length || kinds.includes('tel') ? 0.3 : 0;
      // 03-0000-0000 tel, 03-0000-0000 fax
      const isSaid = !kinds && isPhoneWord(run.words[0].text);
      if (isSaid && /^[/|,;、・]$/.test(run.words[1]?.text ?? '')) return 0.3;
    }
    // TEL) 03-… FAX) 03-…, (TEL) 03-… (FAX) 03-…, Tel/03-… Fax/03-…
    if (to === run.text.length || !words[end]) return 0;
    const behind = new Run(words.slice(end)).text;
    const isLabelOfNext =
      /^[)\]:.]{0,2} ?[(+]*\d/.test(behind) ||
      (words[end].gap === GAP.none && /^[/=>→][(+]*\d/.test(behind));
    if (!isLabelOfNext) return 0;
    if (!CLOSING.test(words[end - 1].text)) return 0.1;
    const open = words.findLastIndex(({ text }, i) => i < end - 1 && OPENING.test(text));
    return this.isForNext(open) ? 0.1 : 0;
  }

  /** (TEL) 03-… (FAX) 03-…: whether the brackets that open here, behind a number, speak of the next. */
  private isForNext(open: number): boolean {
    const { words } = this.line;
    const close = words.findIndex(({ text }, i) => i > open && CLOSING.test(text));
    if (open < 1 || close < 0 || !words[close + 1]) return false;
    const [front, inside, behind] = [
      words.slice(0, open),
      words.slice(open + 1, close),
      words.slice(close + 1),
    ].map((part) => new Run(part).text);
    // the first number of the line has its word in front of it
    const isLed = [...front.matchAll(/[([][^()[\]\d]{1,16}[)\]] ?(?=[(+]*\d)/g)].some(
      (led) => labelBefore(led[0]) && !ENDS_IN_NUMBER.test(front.slice(0, led.index).trimEnd())
    );
    if (isLed) return /^[(+]*\d/.test(behind);
    // TEL 03-… (FAX) 03-…: and behind the last one stands none
    if (!isPhoneWord(inside) || !/^[(+]*\d[\d ().-]*$/.test(behind)) return false;
    const isPocket = (number: string) => /^\(?0[6-9]0/.test(number);
    const [kind] = kindsOf(inside);
    if (kind !== 'mobile') return kind === 'fax' && !isPocket(behind);
    return isPocket(behind) && !isPocket(/[(+]*\d[\d ().-]*$/.exec(front)?.[0] ?? '');
  }

  // ---- words

  /** 氏名：佐藤 健一. The label says what it is, as long as it can be. */
  private labelled(run: Run, first: number): Answer[] {
    const label = this.labelAt(first, first + run.words.length - 1);
    if (!label) return [];
    const { what, next } = label;
    const { words } = this.line;
    const last = first + run.words.length - 1;
    if (next > last) return [{ kind: 'label', cost: label.hasColon ? 0.4 : 0.6, what }];
    if (what === 'none' || !(words[next].isWord || words[next].text === '〒')) return [];
    const value = new Run(words.slice(next, last + 1));
    const from = run.text.length - value.text.length;
    const labelled = { from, isLabelled: true as const, cost: 0.9 };
    const { text } = value;
    // 会社名：肉のはしもと, 店名：花を編む: a shop may be called whatever it likes
    const isCalled =
      what === 'company' &&
      text.length < 14 &&
      !/[。!?]|(?:です|ます|ました|ません|ください|下さい)$/.test(text);
    const isSaid = !isCalled && kind.isSentence(text);
    if (value.widest >= GAP.far || isSaid || /[|@]|https?:|^www\./i.test(text)) return [];
    // Address - company: 0 High Street
    if (what !== 'addr' && what !== 'code' && placeIn(text) === 'whole') return [];
    // 会社 住所：東京都…: what follows is a label again
    const inner = value.words.findIndex((word) => word.text === ':');
    if (inner > 0 && announced(new Run(value.words.slice(0, inner)).text)) return [];
    // 会社：03-0000-0000 / 直通：…
    if (/^\(?\+?\d[\d() .-]{7,}/.test(text) && what !== 'addr' && what !== 'code') return [];
    if (what === 'code')
      return /^[A-Z\d][A-Z\d -]{2,9}$/i.test(text) && /\d{2}/.test(text)
        ? [{ ...labelled, kind: 'code' }]
        : [];
    if (what === 'addr') {
      const place = this.isBroken(last) ? undefined : placeIn(text.replace(/,$/, ''));
      if (place === 'code') return [{ ...labelled, kind: 'code' }];
      return place === 'whole' ? [{ ...labelled, kind: 'addr' }] : [];
    }
    if (/[<>[\]【】■●;]/.test(text) || kind.ADDRESSEE.test(text)) return [];
    const isOther = isNotice(text) || (/\d{4}/.test(text) && what !== 'company');
    if (isOther || value.words.length > 8 || (/\d{4}/.test(text) && phoneIn(text))) return [];
    if (what === 'name' || what === 'yomi' || what === 'roma') {
      const isName =
        names.isLatinName(text) ||
        /^[\p{Script=Han}々〆ヶぁ-んァ-ヶー가-힣・=.A-Za-z ]{1,24}$/u.test(text);
      if (!isName || value.words.length > 5 || kind.isCompany(text) === 'sure') return [];
      if (text.split(' ').some((word) => kind.isJob(word) === 'sure')) return [];
      if (/^[^ ]+ [^ ]+ [ぁ-んァ-ヶー]+ [ぁ-んァ-ヶー]+$/.test(text) && !names.isKana(text))
        return [];
      // 水庭浬子 みずにわ りこ, but 佐藤 マリア ルイサ
      const [one, ...more] = text.split(' ');
      const isRead = more.length === 2 && more.every(names.isKana) && !names.isKana(one);
      if (isRead && (names.splitsOf(one).length || !names.isFamily(one))) return [];
      // 担当：営業企画, but 氏名：庭井織部 is somebody
      const isWeak = words.slice(first, next).some((word) => /担当|窓口|contact/i.test(word.text));
      if (isWeak && kind.isDepartment(text) === 'sure' && !names.isFamily(text))
        return [{ ...labelled, kind: 'dept' }];
      const hints = { family: true, given: true } as const;
      if (what === 'yomi') return names.isKana(text) ? [{ ...labelled, kind: 'kana' }] : [];
      if (what === 'roma') return isJapanese(text) ? [] : [{ ...labelled, kind: 'roma', hints }];
      return [{ ...labelled, kind: isJapanese(text) ? 'name' : 'latin', hints }];
    }
    // 会社：株式会社みほん 営業部: the second word is something else
    const parts = text.split(' ');
    // 所属：スタジオ・フレア, but 部署：産業保健センター
    const isWhole = words.slice(first, next).some((word) => /^(?:所属|소속)/.test(word.text));
    if (isWhole && parts.length === 1 && kind.isCompany(text) === 'sure')
      return [{ ...labelled, kind: 'company' }];
    if (what !== 'company' && parts.some((word) => kind.hasLegalForm(word)))
      return parts.length > 1 ? [] : [{ ...labelled, kind: 'company' }];
    const isMixed =
      parts.length > 1 &&
      ((what !== 'dept' && kind.isDepartment(parts[parts.length - 1]) === 'sure') ||
        (what !== 'title' && kind.isJob(parts[parts.length - 1]) === 'sure'));
    return isMixed && isJapanese(text) ? [] : [{ ...labelled, kind: what }];
  }

  /** The label that begins here, with the brackets around it and the colon behind it. */
  private labelAt(first: number, last: number) {
    const { words } = this.line;
    const isOpen = OPENING.test(words[first].text);
    const begin = isOpen ? first + 1 : first;
    for (let end = Math.min(last, begin + 3); end >= begin; end--) {
      if (!words[begin].isWord || !words[end].isWord) continue;
      const { text, widest } = new Run(words.slice(begin, end + 1));
      if (widest >= GAP.far) continue;
      const label = announced(text);
      if (!label) continue;
      let next = end + 1;
      if (isOpen && !CLOSING.test(words[next]?.text ?? '')) continue;
      if (isOpen) next++;
      // 氏名（ふりがな）：, 住所（本社）：
      const isPlace = label.what === 'addr' || label.what === 'code';
      const isAside = words[next]?.text === '(' && words[next + 2]?.text === ')';
      if (isAside && (isPlace || announced(words[next + 1].text))) next += 3;
      // 住所……, Address –: only an address can follow it, so any sign will do
      const isLead = ({ text: sign, isWord }: Word) =>
        !isWord && !OPENING.test(sign) && !CLOSING.test(sign) && !isPicture(sign) && sign !== '〒';
      // Brackenvik A/S is a company
      const isInWord = words[next]?.text === '/' && !words[next].gap;
      const hasLead = isPlace && !!words[next + 1] && isLead(words[next]) && !isInWord;
      const hasColon = hasLead || (label.isJob ? /^:$/ : /^[:|]$/).test(words[next]?.text ?? '');
      if (label.isJob && !hasColon && !isOpen) continue;
      if (hasColon) next++;
      while (hasLead && words[next + 1] && isLead(words[next])) next++;
      const isSet =
        hasColon ||
        isOpen ||
        (isAside && isPlace) ||
        !words[next] ||
        // Address 東京都…
        (isPlace && /^[\d〒\p{Script=Han}]/u.test(words[next].text)) ||
        words[next].gap >= (label.needsColon ? GAP.far : GAP.space);
      if (!isSet || (label.needsColon && !hasColon && !isOpen && !words[next])) continue;
      return { what: label.what, next, hasColon: hasColon || isOpen };
    }
    return undefined;
  }

  /** Departments, jobs, places, labels without a value. */
  private words(run: Run, first: number): Answer[] {
    const { text, words } = run;
    if (run.widest >= GAP.far) return [];
    const answers: Answer[] = [];
    const isOne = words.length === 1;
    // 革工房 ハンドル エリアマネージャー: the word in the middle is what the shop is called
    const isDot = this.line.words[first - 1]?.text === '・';
    const before = this.line.words[first - (isDot ? 2 : 1)];
    const isBehindShop =
      !isOne &&
      !!before?.isWord &&
      words[0].gap < GAP.far &&
      kind.isKindOfShop(before.text) &&
      !kind.isUsual(words[0].text);
    if (kind.PRONOUNS.test(text) && /[(/]/.test(text)) return [{ kind: 'notice', cost: 0.5 }];
    if (/^\([^()]*\)$/.test(text) || (!isOne && this.cutsFirm(first))) return [];
    // London Office +44 20 7946 0000 is a place and its number
    if (/\+ ?\d|\d{5}|\d[ .-]\d{3,4}[ .-]\d{3}/.test(text)) return [];
    if (kind.IS_CERTIFICATE.test(text)) return [{ kind: 'degree', cost: 0.95 }];
    if (/[()]/.test(text)) return this.explained(run, first);
    // Award-winning Photographer is what somebody is
    if (this.isSplit(run) || (isNotice(text) && !(/^award/i.test(text) && kind.isJob(text))))
      return [];
    // i. A. Felix Kern: signed for somebody else
    if (/^(?:i\. ?[av]\.|ppa\.|p\. ?p\.|gez\.)$/i.test(text))
      return [{ kind: 'notice', cost: 0.4 }];
    // Gerente de, de Vendas: half of something
    const isFront = !!this.line.words[first + words.length] && kind.IS_OPEN_END.test(text);
    const isBack = first > 0 && /^(?:of|for|de|du|des|di|do|da|dos|das|del) /.test(text);
    if (!isJapanese(text) && (isFront || isBack)) return [];
    // two things may stand side by side; one with a wide gap inside is less likely
    const apart = run.widest >= GAP.wide ? 0.15 : 0;
    const count = words.filter(({ isWord }) => isWord).length;
    if (/,/.test(text)) {
      // Vice President, Operations; Professor, Department of Art are two
      const [rank, field, more] = text.split(/, ?/);
      const isField = !!field && !more && kind.isDepartment(field) && !kind.isUnit(field);
      // Sound Engineer, Sampan Studio: that is where they work
      const isFirm = !isJapanese(text) && !!field && kind.isFirm(field);
      if (isField && !isFirm && kind.isJob(rank) === 'sure') return [{ kind: 'title', cost: 1 }];
      // Translation, Editing & Proofreading
      const fields = text.split(/, ?(?:& |and )?| (?:&|and|und|et|y|e|och|og|en) /);
      const isAll = fields.every((one) => kind.isJob(one) || kind.isDepartment(one));
      // Press Group, Public Affairs Division
      const isWithin = fields.every((one) => kind.isDepartment(one) === 'sure');
      if (!isJapanese(text) && isWithin && kind.isOnlyWork(text))
        return [{ kind: 'dept', cost: 1 }];
      // Visual identity, packaging and web design
      const isOffer =
        fields.length > 2 &&
        fields.every((one, i) => /^[\p{L}'’ -]+$/u.test(one) && (!i || /^\p{Ll}/u.test(one))) &&
        fields.every((one) => one.split(' ').length < 5);
      if (!isJapanese(text) && isOffer)
        return [{ kind: 'title', cost: 1.45, isMaybe: true, isOffer: true }];
      if (!isJapanese(text) && isAll && !fields.some(kind.isFirm))
        return [{ kind: 'title', cost: 1.5, isMaybe: true }];
      return this.area(run);
    }
    // Violette Lefebvre / Assistante de direction
    const sides = text.split(/ ?\/ ?/);
    const isDivided = sides.length > 1 && (isJapanese(text) || !sides.every(kind.isDepartment));
    // 國立みほん大學 建築系: a word with this end is a department of a school, and of nothing else
    const isOfSchool =
      /^\p{Script=Han}{2,8}系$/u.test(text) &&
      (this.isChinese || /(?:大[学學]|[学學][院校])$/.test(before?.text ?? ''));
    const dept =
      !isDivided &&
      !(/・/.test(text) && isJapanese(text)) &&
      (isOfSchool ? 'sure' : kind.isDepartment(text));
    const known = isJapanese(text) ? text.split(' ').map((word) => kind.isDepartment(word)) : [];
    // 大阪 営業所, 東京 オフィス
    const [front, office, more] = text.split(' ');
    const isPlaced =
      isJapanese(text) &&
      !!office &&
      !more &&
      kind.isArea(front) &&
      kind.isSite(office) === 'only' &&
      // 本社：東京 支社：大阪
      this.line.words[first + words.length]?.text !== ':';
    if (isPlaced) answers.push({ kind: 'dept', cost: 1 });
    else if (dept && isJapanese(text) && count > 1) {
      // 営業本部 第二営業部, or カスタマー サクセス チーム
      const isAll =
        known.every((one) => one === 'sure') && !names.isFamily(words[words.length - 1].text);
      // 東都日報社 編集局, 世田谷区 福祉部: whose department it is, and the department
      const isOfOther =
        (known[0] !== 'sure' && !!kind.isCompany(text.split(' ')[0])) || isGoverned(front);
      const isLed = known[known.length - 1] === 'sure' && count < 5 && !apart && !isOfOther;
      if (isAll) answers.push({ kind: 'dept', cost: 1.1 });
      else if (isLed && !this.isOther(run))
        answers.push({ kind: 'dept', cost: 1.35, ...(isLedByAName(text) && { isOfTwo: true }) });
    } else if (dept && !(isOne && names.isFamily(text)))
      answers.push({
        kind: 'dept',
        cost: dept === 'sure' ? 1 : 1.5,
        ...(dept === 'maybe' && { isMaybe: true }),
      });
    else if (dept) answers.push({ kind: 'dept', cost: 1.7, isMaybe: true });
    // Mads Kjær Nielsen Partner: a word that no job begins with belongs to the name in front of it
    const isLed =
      !isJapanese(text) && !isOne && !!before?.isWord && !kind.beginsAJob(words[0].text);
    if (isLed) for (const answer of answers) answer.cost += 0.02;
    // IT エンジニア, UX/UI 디자이너: the letters say which one
    const [, field, who] = /^([^ ]+) ([^ ]+)$/.exec(text) ?? ['', '', ''];
    const isOfField =
      /^(?:[A-Z][A-Z&/]{1,5}|[23]D)$/.test(field) &&
      field.split('/').some((one) => kind.isDepartment(one) || /D$/.test(one)) &&
      /^[^A-Za-z]+$/.test(who) &&
      kind.isJob(who) === 'sure';
    // 消防設備士 甲種4類: which class of it
    const isOfClass = /^[^ ]+(?:士|者) [甲乙丙]種(?:第?\d類)?$/u.test(text);
    if (isOfField || isOfClass) return [{ kind: 'title', cost: 0.98 + apart }];
    const job = this.job(run);
    if (job === 'sure' && isOne && names.isFamily(text))
      answers.push({ kind: 'title', cost: 1.39, isMaybe: true });
    else if (job && !(isOne && names.isFamily(text))) {
      const isApart =
        (apart && !/^[^ ]+ (?:兼 )?[^ ]+$/.test(text) ? 0.4 : apart) + (isBehindShop ? 0.3 : 0);
      answers.push({
        ...{ kind: 'title', cost: (job === 'sure' ? 1 : 1.5) + isApart + (isLed ? 0.02 : 0) },
        ...((job === 'maybe' || isApart > 0.2) && { isMaybe: true }),
      });
    } else if (
      !job &&
      isJapanese(text) &&
      /^[^ ]+ [^ ]+$/.test(text) &&
      !apart &&
      !this.isOther(run)
    ) {
      // 和紙 職人, 出張 料理人: better all of it than half
      const [word, end] = [words[0].text, words[words.length - 1].text];
      const isOwn =
        !!kind.isDepartment(word) ||
        !!kind.isCompany(word) ||
        kind.isKindOfShop(word) ||
        isOfAFamily(word);
      // ジョン・スミス 司会・ナレーター
      const isSomebody = /^[ァ-ヶー]+(?:[・=][ァ-ヶー]+)+ /.test(text);
      if (kind.isJob(end) === 'sure' && !isOwn && !isBehindShop && !isSomebody)
        answers.push({ kind: 'title', cost: 1.9, isMaybe: true });
    }
    return [...answers, ...this.area(run)];
  }

  /** LEAF 東風谷部長 in 株式会社 GREEN LEAF 東風谷部長: a firm's name goes up to where its Latin letters end. */
  private cutsFirm(first: number): boolean {
    const { words } = this.line;
    const isLatin = ({ text, isWord }: Word) => isWord && /^\p{Script=Latin}/u.test(text);
    if (!isLatin(words[first])) return false;
    // 株式会社 MIHON IT 部長
    const { text } = words[first];
    if (kind.isCommon(text) || kind.isDepartment(text) || /^\p{Lu}[\p{Lu}&/]{0,2}$/u.test(text))
      return false;
    let i = first - 1;
    while (i >= 0 && isLatin(words[i]) && words[i + 1].gap < GAP.wide) i--;
    const front = words[i]?.text ?? '';
    return kind.isLegalForm(front)
      ? i < first - 1
      : kind.hasLegalForm(front) && /\p{Script=Latin}$/u.test(front);
  }

  /** 講師（非常勤）, Translator (EN/JA): the brackets say more about the job or the department. */
  private explained(run: Run, first: number): Answer[] {
    const { words } = run;
    const open = words.findIndex(({ text }) => text === '(');
    const inner = new Run(words.slice(open + 1, -1));
    const isLast = open > 0 && words.findIndex(({ text }) => text === ')') === words.length - 1;
    // ALT (Assistant Language Teacher): the letters, and what they stand for
    const letters = inner.text
      .split(/[ -]/)
      .filter((word) => !/^(?:of|for|the|and|in|&)$/i.test(word))
      .map((word) => word[0]);
    const isShortFor =
      isLast && open === 1 && letters.length > 1 && letters.join('') === words[0].text;
    if (isShortFor && kind.isJob(inner.text) === 'sure') return [{ kind: 'title', cost: 1 }];
    if (!isLast || inner.text.length > 16 || !inner.text) return [];
    const isOther =
      (isNotice(inner.text) && !isLanguages(inner.text)) ||
      kind.FORMER_NAME.test(inner.text) ||
      this.facts(inner).length > 0 ||
      names.isFamily(inner.text.split(' ')[0]) ||
      (names.isKana(inner.text) && /[ ・]/.test(inner.text)) ||
      words
        .slice(0, open)
        .some((_, i) => names.heardIn(new Run(words.slice(i, open)).text, inner.text).points > 0);
    if (isOther) return [];
    const before = new Run(words.slice(0, open));
    const isTwice =
      isJapanese(before.text) !== isJapanese(inner.text) &&
      (kind.isJob(inner.text) === 'sure' || kind.isDepartment(inner.text) === 'sure') &&
      !/^[A-Z&/・ ]{2,5}$/.test(inner.text);
    if (isTwice) return [];
    if (kind.IS_DEGREE.test(run.text) && isJapanese(before.text))
      return [{ kind: 'degree', cost: 0.95 }];
    return this.words(before, first)
      .filter(({ kind: what, cost }) => (what === 'title' || what === 'dept') && cost < 1.2)
      .map((answer) => ({ ...answer, cost: answer.cost + 0.05 }));
  }

  private job({ text, words }: Run): kind.Strength {
    // 0 Baker Street, MD 21202; Product Designer at Fernway, but Editor at Large
    if (
      /\d{4}|^\d+ |(?:^| )\d{3,}(?: |$)| (?:at|@|bei|chez|presso) (?!(?:large|law|home|sea)\b)/i.test(
        text
      )
    )
      return false;
    // Sales Manager at SIA "Mihon": the firm begins behind it
    if (/ (?:at|@|bei|chez|presso)$/i.test(text)) return false;
    // Translator EN>DE, Dolmetscherin DE-JA
    const task = /^(.*\p{L}{4}),? [A-Z]{2}(?: ?[^\p{L}\p{N} ]{1,3} ?[A-Z]{2})+$/u.exec(text)?.[1];
    if (task) return kind.isJob(task);
    const job = kind.isJob(text);
    // 課長 / Sales Manager: the same in two languages, or two things
    const sides = text.split(/ ?[/|] ?/);
    const isBoth = new Set(sides.map(isJapanese)).size > 1;
    const isTwice = sides.some(
      (side) => !isJapanese(side) && (kind.isJob(side) || kind.isDepartment(side))
    );
    if (isBoth && isTwice) return false;
    // Angus Carmody / Real Estate Broker
    const isWork = (side: string) => !!kind.isJob(side) || !!kind.isDepartment(side);
    if (!isBoth && !isJapanese(text) && sides.length > 1) {
      if (!sides.every(isWork)) return false;
      // Florist / Bosphorus Design
      if (sides.length === 2 && sides.some(kind.isFirm)) return false;
    }
    if (job !== 'maybe') return job;
    // 代表取締役 森川泰士: the second word ends like a job and is somebody's name
    if (isJapanese(text))
      return words.length > 1 && words.some((word) => names.splitsOf(word.text).length)
        ? false
        : job;
    // a Pastry Chef has no first name, Nora Carpenter has one
    return kind.endsWithJob(text) && !names.isGivenInLatin(words[0].text) ? 'sure' : job;
  }

  /** A company or a person in it: all of it is no department and no job. */
  private isOther(run: Run): boolean {
    return run.words.some(
      ({ text }) =>
        kind.isLegalForm(text) ||
        kind.isCompany(text) === 'sure' ||
        names.isFamily(text) ||
        names.splitsOf(text).length > 0 ||
        names.isKoreanName(text) ||
        (this.isChinese && names.isChineseName(text))
    );
  }

  private area(run: Run): Answer[] {
    if (!kind.isArea(run.text)) return [];
    // 千葉, 石川 and 福島 are families as well
    const isFamily = run.words.length === 1 && names.isFamily(run.text);
    const isPlace = this.isBeforeAddress(run) || this.isBeforeNumber(run);
    return [{ kind: 'area', cost: isFamily && !isPlace ? 1.6 : 1.1 }];
  }

  /** 大阪：06-0000-0000: the number is in that town. */
  private isBeforeNumber({ text, words }: Run): boolean {
    const { words: all } = this.line;
    const rest = new Run(all.slice(all.indexOf(words[words.length - 1]) + 1)).text;
    const number = /^[\])】〕:： ]*(?:TEL|電話)?[:： ]*(\+?\d[\d() -]{8,16})(?!\d)/i.exec(
      rest
    )?.[1];
    return !!number && !!isInArea(number, text);
  }

  /** 【大阪】〒530-0001 …, 大阪 大阪府大阪市…: a heading, and the address says the town again. */
  private isBeforeAddress({ text, words }: Run): boolean {
    const { words: all } = this.line;
    const rest = new Run(all.slice(all.indexOf(words[words.length - 1]) + 1)).text;
    const isNext =
      /^[\])】〕 ]*(?:[:：] ?)?(?:〒|\d{3}-\d{4}(?!\d)|北海道|東京都|京都府|大阪府|\p{Script=Han}{2,3}県)/u;
    return isNext.test(rest) && (/^[\])】〕:：]/.test(rest) || rest.includes(text));
  }

  /** Greetings, hours, licences, labels alone: only what is separated from everything around it. */
  private said(run: Run, first: number): Answer[] {
    const { words } = run;
    const text = run.text.replace(/^\((.*)\)$/, '$1').replace(/^【(.*)】$/, '$1');
    const answers: Answer[] = [];
    const label = text.replace(/ ?:$/, '');
    const end = this.line.words[first + words.length];
    // みほん商事　お客様窓口, and no number behind it: that is where somebody works
    const isDesk = first > 0 && !end && kind.isDepartment(label) === 'sure';
    if (words.length < 6 && !/\d/.test(label) && isLabelOfFact(label) && !isDesk)
      answers.push({ kind: 'label', cost: 0.5, what: 'none' });
    // App Store 販売者名：…: it only says what the next words are
    if (end?.text === ':' && words.length < 6 && /[^ ]{2}名$/.test(label))
      answers.push({ kind: 'label', cost: 0.5, what: 'none' });
    // Facebook, or LinkedIn Instagram YouTube
    if (label.split(' ').every(isService) || isService(label))
      answers.push({ kind: 'label', cost: 0.5, what: 'none' });
    // Schedule a call →, Privacy policy »: something to click on
    const behind = this.line.words.slice(first + words.length);
    const isLink =
      !isJapanese(text) &&
      /^[→⇒➔➤▶►»›>]+$/.test(end?.text ?? '') &&
      !behind.some(({ isWord }) => isWord);
    if (isLink) answers.push({ kind: 'notice', cost: 0.9 + this.factsIn(run), isProse: true });
    // オフィス・ヤマモト is no office of somebody else
    const isNamed = end?.text === '・' && !end.gap && /^[ァ-ヶー]+$/.test(label);
    // nor is it in Studio Garam, 00, Insadong-gil
    const isBegun = /^\p{Lu}\p{Ll}/u.test(end?.text ?? '') && end.gap < GAP.wide;
    if (kind.isSite(label) === 'only' && !isNamed)
      answers.push({ kind: 'site', cost: isBegun ? 1.1 : 0.6 });
    // hello@example.com is no greeting, nor is HI 96822; Get Outlook for iOS<https://…> is one all the same
    if (kind.isGreeting(text) && (!/\S@\S|\d{4}/.test(text) || kind.isByMachine(text)))
      answers.push({ kind: 'notice', cost: 1, isProse: true });
    // Ngā mihi, Um abraço,: whatever the language, a line like this ends with a comma
    const next = this.line.words[first + words.length];
    const isClosing =
      first === 0 &&
      next?.text === ',' &&
      next === this.line.words[this.line.words.length - 1] &&
      /^\p{Lu}\p{Ll}*(?: \p{Ll}+){0,3}$/u.test(text);
    if (isClosing)
      answers.push({ kind: 'notice', cost: words.length > 1 ? 1.6 : 2.2, isProse: true });
    // Good design is honest; in capitals it may as well be a name: Do Thi Lan
    if (kind.isSlogan(text) && words.length < 12 && !this.isSplit(run)) {
      const cost = (/ \p{Ll}/u.test(text) ? 1.3 : 1.95) + this.factsIn(run);
      answers.push({ kind: 'notice', cost, isProse: true });
    }
    // 〜 季節の花とグリーン 〜
    const isFramed =
      /^[〜~～]$/.test(this.line.words[first - 1]?.text ?? '') &&
      /^[〜~～]$/.test(next?.text ?? '');
    // ～いつもあなたのパートナー～: whatever it ends with, it is something said
    const isPhrase =
      isJapanese(text) && text.length > 6 && /[ぁ-ん][^ぁ-ん]*[のをにでがはと]/u.test(text);
    if (isFramed && words.length < 12)
      answers.push({ kind: 'notice', cost: isPhrase ? 0.9 : 1.6, isProse: true });
    // 鈴木部長: that is how one speaks to somebody
    const rank =
      /^(?!本部|支部)(.{1,4})(?:部長|課長|係長|次長|専務|常務|社長|副社長|会長|教授)$/.exec(
        text
      )?.[1];
    if (rank && names.isFamily(rank) && !kind.isArea(rank) && !kind.WORK_WORDS.has(rank))
      answers.push({ kind: 'addressee', cost: 0.95 });
    // 本名 山本 花子 stands behind another name, 本名 昭之 is somebody called Honna
    const isHonna = /^本名 ?\S+$/.test(text) && names.isGiven(text.slice(2).trim());
    if (kind.FORMER_NAME.test(text) && !isHonna) answers.push({ kind: 'former', cost: 0.9 });
    if (kind.ADDRESSEE.test(text) && words.length < 8 && !kind.isSentence(text))
      answers.push({ kind: 'addressee', cost: 1 });
    const outside = text.replace(/ ?\([^()]*\)/g, '');
    const isInBrackets = outside !== text && !!outside && !isNotice(outside);
    if (isNotice(text) && !isInBrackets)
      answers.push({
        kind: 'notice',
        // 新刊『石のことば』発売中: in the name of a book nobody is meant
        cost:
          1.05 +
          (isOfEvent(text) ? 0 : this.factsIn(run)) +
          (isWork(text) ? 0 : this.peopleIn(run)),
      });
    return answers;
  }

  /** TEL 03-0000-0000（休日担当）: what stands in brackets behind a number is about the number. */
  private remark(
    last: number,
    what: Kind,
    ask: (first: number, last: number, about: (run: Run) => Answer[]) => void
  ) {
    const { words } = this.line;
    if (words[last + 1]?.text !== '(' || words[last + 1].gap >= GAP.far) return;
    const end = words.findIndex(({ text }, i) => i > last && text === ')');
    if (end < 0 || this.holds(last + 1, end, ['mail', 'url', 'phone', 'sns', 'addr'])) return;
    // （担当：佐藤）
    if (this.holds(last + 1, end, ['name', 'latin'])) return;
    // info@example.jp（代表）: here it is nobody's title, but （営業部） may be where somebody works
    const inside = new Run(words.slice(last + 2, end)).text;
    if (what !== 'phone' && !/^(?:代表|担当|個人|会社|共[通用]|受付|窓口)$/.test(inside)) return;
    ask(last + 1, end, () => [{ kind: 'notice', cost: 0.5 }]);
  }

  /** What a sentence costs more for every mail address or number it holds. */
  private factsIn({ text }: Run): number {
    const facts =
      text.match(
        // 第000000000000号 is a licence, and nobody's number
        /\S@\S+\.\S|(?<![\w.])@[\w.-]{3,}|https?:\/\/|www\.|(?<![\dT第])\+?\d(?:[ ().-]{0,2}\d){8,}(?![\d号])/g
      ) ?? [];
    return facts.length * 2.2;
  }

  /** 弁護士 長谷部 透（みほん弁護士会 登録番号00000）: hours and licences hold nobody's name. */
  private peopleIn({ words }: Run): number {
    const isPerson = words.some(
      ({ text }, i) =>
        i > 0 &&
        !kind.isJob(text) &&
        !kind.isArea(text) &&
        ((names.isFamily(words[i - 1].text) && names.isGiven(text)) ||
          (text.length < 7 && names.splitsOf(text).length > 0))
    );
    return isPerson ? 4 : 0;
  }

  private sentence(run: Run, first: number): Answer[] {
    const isLong = run.text.length >= 90 && !this.isSplit(run);
    if (!isLong && (!kind.isSentence(run.text) || / [|·•] /.test(run.text))) return [];
    if (this.endsInFirm(run)) return [];
    // Rémi de la Fontenelle, Rédacteur en chef: many little words, and no sentence
    const isWork = this.holds(first, first + run.words.length - 1, ['latin', 'title']) ? 1.5 : 0;
    const cost = 1.2 + isWork + this.factsIn(run) + this.peopleIn(run);
    return [{ kind: 'notice', cost, isProse: true }];
  }

  // ---- companies and people

  /** 石田 株式会社はなまる, 石田 （株）はなまる: a firm may be called like a verb. */
  private endsInFirm({ words }: Run): boolean {
    const parts = words.flatMap(({ text, isWord }, i) =>
      isWord ? [{ text, isForm: isForm(words, i) }] : []
    );
    const end = parts.pop();
    const hasForm = !!parts[parts.length - 1]?.isForm && !!parts.pop();
    const [before, more] = parts;
    return (
      !!end &&
      !!before &&
      !more &&
      (hasForm || kind.hasLegalForm(end.text)) &&
      !/[はがのをにでとも]$/.test(before.text)
    );
  }

  private company(run: Run, first: number): Answer[] {
    const { text, words } = run;
    if (run.widest >= GAP.far || this.endsInNotice(first, first + words.length - 1)) return [];
    if (/^[&+] /.test(text)) return [];
    // Elko, NV 89801 is a town, and P.O. Box 000, P.C. 000 stands in Muscat
    const next = this.line.words[first + words.length]?.text ?? '';
    const end = words[words.length - 1].text;
    // (株)みほん　佐藤　拝: so ends a letter, and nobody's firm
    if (end === '拝' && words.length > 1) return [];
    // 佐藤＠みほん工業, 佐藤＠Mihon Inc.: the sign is no part of the name. Designer @ みほん工業 is further down
    if (words[0].text === '@' && words[1] && !words[1].gap)
      return /^\w/.test(words[1].text)
        ? this.company(new Run(words.slice(1)), first + 1)
            .filter(({ from, to }) => from === undefined && to === undefined)
            .map((answer) => ({ ...answer, from: 1 }))
        : [];
    const isInState = /^\d{5}/.test(next) && isSureCode(`${end} ${next}`);
    // Hansen DA is a firm in Norway, and Leonor DA ROCHA is not
    const isInName = end === 'DA' && /^\p{Lu}/u.test(next);
    if (isInState || isInName || /^(?:P\.? ?O\.? ?)?Box \d/i.test(text)) return [];
    // 八百屋容（やおや ひろし）: somebody with an old family name, and how they are read
    if (words.length === 1 && /^[\p{Script=Han}々]{2,}[ぁ-ん]*$/u.test(text)) {
      const behind = new Run(this.line.words.slice(first + 1).slice(0, 4)).text;
      const said = /^\(([ぁ-んァ-ヶー]+ [ぁ-んァ-ヶー]+)\)/.exec(behind)?.[1];
      if (said && names.isReading(text, said, true)) return [];
    }
    if (!isJapanese(text) && (isNotice(text) || /^(?:of|by|for|with|from|and) /.test(text)))
      return [];
    // Product Designer at Fernway, but Attorney at Law
    const at =
      /^(?:at|@|bei|chez|presso) (?!(?:Law|Large|Home|Sea)(?: |,|$))(?=[\p{Lu}\p{Lo}"«„“(])/u.exec(
        text
      )?.[0].length;
    if (at) {
      const isBehindJob = this.surely.some((list) =>
        list.some((one) => one.last === first - 1 && one.kind === 'title')
      );
      const isNamed = /^(?:[\p{Lu}\d][^ ]*|&|of|and|the|de|von|für)(?: |$)/u;
      const firm = text.slice(at);
      // Sales Manager at Mihon spol. s r.o.
      const isAll =
        words.slice(1).every(({ text: word }) => isNamed.test(`${word} `)) ||
        kind.isCompany(firm) === 'sure' ||
        IS_QUOTED.test(firm);
      return isBehindJob && isAll && !kind.isArea(firm)
        ? [{ kind: 'company', cost: 0.45, from: at }]
        : [];
    }
    if (IS_QUOTED.test(text)) return [{ kind: 'company', cost: 0.95 }];
    // 风手（上海）贸易有限公司: the brackets stand inside of the name
    if (
      isJapanese(text) &&
      kind.hasLegalForm(text.replace(/\([^()]{1,8}\)/, '')) &&
      /^[^ ()]+\([^ ()]{1,8}\)[^ ()]*(?:公司|集团|集團|株式会社|合同会社|有限会社)$/u.test(text)
    )
      return [{ kind: 'company', cost: 0.95 }];
    // カゼノテ Inc.
    const form =
      /^[^ ,]+(?:,? (?:Inc|LLC|L\.L\.C|Ltd|Co|Corp|GmbH|PLC|LLP|K\.?K|G\.?K|Limited|Corporation)\.?)+$/iu;
    if (isJapanese(words[0].text) && form.test(text)) return [{ kind: 'company', cost: 0.95 }];
    // Copywriter at Solvira Inc. are two things
    const front = / (?:at|@|bei|chez|presso) (?=\p{Lu})/u.exec(text)?.index;
    if (front && kind.isJob(text.slice(0, front))) return [];
    // 株式会社みほん / Mihon Inc. are two names of it
    if (words.some(({ text: sign, gap }, i) => sign === '/' && (gap || words[i + 1]?.gap)))
      return [];
    const echo = this.echoIn(first, first + words.length - 1);
    if (echo)
      return this.company(new Run(words.slice(0, echo - first)), first)
        .filter(({ isMaybe, from }) => !isMaybe && !from)
        .map((answer) => ({ ...answer, cost: answer.cost + 0.02 }));
    if (words.some(({ text: sign }, i) => (i > 0 && DASH.test(sign)) || isPicture(sign))) return [];
    if (this.isDotted(run)) return [];
    const inner = text.replace(
      /\((?:株|有|同|合|資|名|一社|一財|公社|公財|社|財|医|福|学|特非|独|宗|주|유)\)/g,
      ''
    );
    if (SIGN_INSIDE.test(inner.replace(/「([^「」]*)」/g, '$1')) || /(?:^| )#/.test(inner))
      return [];
    // 佐藤（株式会社みほん）, 沢渡 真帆（みほん紙業）: somebody, and where they work
    const [, outside, inside] = /^([^()]+?) ?\(([^()]+)\)$/.exec(inner) ?? [];
    const isSomebody =
      !!outside &&
      isJapanese(outside) &&
      !kind.hasLegalForm(outside) &&
      (names.isFamily(outside.split(' ')[0]) || names.splitsOf(outside).length > 0) &&
      kind.isCompany(outside) !== 'sure' &&
      !!kind.isCompany(inside);
    if (isSomebody) return [];
    if (/[()]/.test(inner) && !/^[^()]+\((?:[^()]{1,10}|haftungsbeschränkt)\)$/.test(inner)) {
      // MIHON (THAILAND) CO., LTD., Mihon (Shanghai) Trading Co., Ltd.: up to the form it is one name
      const [, behind = ''] = /^[^(),]+\([^()]{1,14}\) (.+)$/.exec(inner) ?? [];
      const tail = behind.split(/,? /);
      const form = tail.findIndex(kind.isLatinForm);
      const isNamed = tail.slice(0, form).every((word) => /^(?:[\p{Lu}\d]|&$)/u.test(word));
      if (form < 0 || !isNamed || !tail.slice(form).every(kind.isLatinForm)) return [];
      if (!isJapanese(text)) return [{ kind: 'company', cost: 1 }];
    }
    // of commas only the one before a legal form is part of a name: Mihon Co., Ltd., or Kahn, Lewis & Co.
    const [, ...tails] = inner.split(/, ?/);
    const isFormal = tails.every((tail) => tail.split(' ').every(kind.isLatinForm));
    const isListed =
      / (?:&|and|und|et|y|e) /.test(inner) &&
      (kind.isLatinForm(inner.split(' ').pop()!) || / (?:Co|Cie)\.?$/.test(inner));
    if (!(isFormal || isListed) || /、/.test(inner)) return [];
    const comma = words.findIndex(({ text: sign }) => sign === ',');
    if (!isFormal && this.holds(first, first + comma - 1, ['title', 'dept', 'name'])) return [];
    // Ted Ashworth, CPA, Ashworth & Bell LLP; Senior Associate, Tax, Mihon & Asahi Tax Corporation
    const { text: lead } = new Run(words.slice(0, Math.max(0, comma)));
    if (!isFormal && (kind.DEGREE.test(lead) || kind.isDepartment(lead) || kind.isJob(lead)))
      return [];
    const list = words.filter(({ isWord }) => isWord).map((word) => word.text);
    const last = first + words.length - 1;
    // 株式会社みほん・デザイナー: the dot is in the name, unless a department stands behind it
    const [dot, more] = this.line.words.slice(last + 1, last + 3);
    const isCut =
      dot?.text === '・' && !dot.gap && !!more?.isWord && !more.gap && !kind.isPart(more.text);
    if (isCut && list.some(kind.hasLegalForm)) return [];
    // 株式会社　みほん: the gap behind the form says nothing about the name
    const isApart = ({ gap }: Word, i: number) =>
      i > 0 && gap >= GAP.wide && !this.bonds.has(first + i);
    const isWide = words.some(isApart) ? 0.1 : 0;
    const isOfFamily = isOfAFamily(text) || isOfATrade(text);
    const isMagazine =
      /^[^「」 ]{0,8}「[^「」]+」(?:編集[室部]|事務局|製作委員会|実行委員会|プロジェクト)$/.test(
        text
      );
    if (isMagazine) return [{ kind: 'company', cost: 0.95 }];
    // 有限責任 みほん監査法人: how far they are liable is a part of the name
    if (/^有限責任 ?[^ ]+(?:監査法人|事業組合|中間法人)$/u.test(text))
      return [{ kind: 'company', cost: 0.95, isOneFirm: true }];
    const strength = isOfFamily ? 'sure' : kind.isCompany(text);
    if (isOfficeOfPlace(list)) return [{ kind: 'company', cost: 1, isOneFirm: true }];
    if (list.length === 1) {
      if (isEmployer(text, this.line.words[last + 1])) return [{ kind: 'company', cost: 1 }];
      if (isCatchphrase(text) || (isSaying(text) && !kind.hasLegalForm(text))) return [];
      if (!strength || (names.isFamily(text) && strength === 'maybe')) return [];
      return strength === 'sure'
        ? [{ kind: 'company', cost: names.isFamily(text) ? 1.5 : isOfFamily ? 0.95 : 1 }]
        : [{ kind: 'company', cost: 1.6, isMaybe: true }];
    }
    if (!isJapanese(text)) {
      // Salt & Thistle, Tuin en Zo, Strand & Vik Advokater: joined words are one name, and mostly of a shop
      const isJoined =
        /^\p{Lu}[\p{L}'’-]+ (?:&|\+|and|und|et|y|e|og|och|en|i) \p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+){0,2}$/u.test(
          text
        ) &&
        this.isBounded(first, last) &&
        !this.holds(first, last, ['dept', 'title', 'area']);
      if (strength !== 'sure' && isJoined) return [{ kind: 'company', cost: 2, isMaybe: true }];
      if (strength !== 'sure' || this.holds(first, last, ['mail', 'url', 'phone'])) return [];
      const isForm = list.some(kind.isLatinForm);
      // Red Gum Constructions Pty Ltd 0 George: the name ends with its form
      const form = list.findLastIndex(kind.isLatinForm);
      if (form > 0 && /^\d/.test(list[form + 1] ?? '')) return [];
      const more = form > 0 ? (list.length - 1 - form) * 0.02 : 0;
      // 0 Market Street, 0 Industrial Park: a house number begins no company
      if (/^\d+[a-z]?(?: |$)/i.test(text) && !isForm)
        return [{ kind: 'company', cost: 1.8, isMaybe: true }];
      return [{ kind: 'company', cost: (isForm ? 1 : 1.03) + isWide + more }];
    }
    // みほんシステム（株）: the brackets say what the letter in them is
    const forms = words.filter((_, i) => isForm(words, i));
    const others = words
      .filter((word, i) => word.isWord && !isForm(words, i))
      .map((word) => word.text);
    if (others.some(isCatchphrase)) return [];
    if (this.holds(first, last, ['mail', 'phone', 'addressee', 'former'])) return [];
    // sunny.co 株式会社
    if (!(forms.length && others.length === 1) && this.holds(first, last, ['url'])) return [];
    // オカ・マリ・デザイン is one word, 営業部 みほん商店 are two; NPO法人 まちの図書室 and デザイン室 点と線 are names
    const isOneWord = words.every(({ gap }, i) => !i || !gap);
    // 有限会社 企画 is called like that; in みほん 株式会社 企画 the name stands in front of the form
    const [before, after] = [this.line.words[first - 1], this.line.words[last + 1]];
    const isAlone =
      forms.length === 1 &&
      (kind.isLegalForm(words[0].text)
        ? !before?.isWord || words[0].gap >= GAP.wide
        : !after?.isWord || after.gap >= GAP.wide);
    // （株） 天神, 独立行政法人 みほん研究センター: behind a form stands a company, whatever else it can be
    const isBound = [...this.bonds].some((i) => first < i && last >= i);
    const isFormed =
      forms.length > 0 &&
      others.length === 1 &&
      (isBound ||
        ((!kind.isOnlyWork(others[0]) || kind.isSite(others[0]) === 'named') &&
          (isAlone || !kind.WORK_WORDS.has(others[0]))));
    const isNamed =
      isFormed ||
      (others.length === 2 &&
        !forms.length &&
        kind.isShop([others[0]]) &&
        // 行政書士 川端事務所, but 行政書士 川端 徹
        (!kind.isJob(others[0]) || /(?:事務所|オフィス|センター)$/.test(others[1])) &&
        !names.isFamily(others[0]) &&
        !names.isFamily(others[1]) &&
        // 中華料理 龍鳳 is no person called 龍
        !names.splitsOf(others[1]).some((length) => length > 1 || others[1].length > 2) &&
        !this.isSurely(last, last, ['dept', 'title', 'company', 'name']));
    // 株式会社 MIHON PAPER DESIGN, TOKYO MIHON 株式会社: the form says how far the name goes
    const { words: all } = this.line;
    const isFirm = isOneFirm(words, { before: all[first - 1], behind: all[last + 1] });
    if (isFirm) return [{ kind: 'company', cost: 0.98 + 0.02 * others.length, isOneFirm: true }];
    if (isFirm === false) return [];
    // BARBER SHOP たけうち: the first words say all of what it is
    const latin = others.findIndex(isJapanese);
    const isMixed =
      !forms.length &&
      latin > 1 &&
      latin === others.length - 1 &&
      kind.isCompany(others.slice(0, latin).join(' ')) === 'sure' &&
      !kind.isOnlyWork(others[latin]) &&
      !names.isFamily(others[latin]);
    const isWhole = (isOneWord && strength === 'sure') || isNamed || isMixed;
    if (!isWhole && this.holds(first, last, ['dept', 'title'])) return [];
    // 東洋産業（株）: nobody is called 東 洋産業 where a form follows without a space
    if (isOneWord && forms.length && others.length)
      return [{ kind: 'company', cost: 0.95, ...(others.length === 1 && { isOneFirm: true }) }];
    // 株式会社みほん・デザイン
    if (isOneWord && others.some(kind.hasLegalForm)) return [{ kind: 'company', cost: 1 }];
    // ㈲　有限会社みほん製菓: the form once more, as a sign in front
    if (forms.length && others.some(kind.hasLegalForm)) return [];
    const isKnown = others.map((word) => kind.isCompany(word) === 'sure');
    if (isFormed) return [{ kind: 'company', cost: 1 + isWide }];
    if (others.some((word) => kind.isArea(word) && !names.isFamily(word))) return [];
    // 株式会社 山本 太郎: somebody's name is no company's, unless a form or a kind is in the word
    const isPerson = others.some(
      (word, i) =>
        names.isFamily(word) && !!others[i + 1] && names.isGiven(others[i + 1]) && !isKnown[i + 1]
    );
    if (
      isPerson ||
      others.some(
        (word) =>
          names.splitsOf(word).length &&
          !isKnown[others.indexOf(word)] &&
          word.length > 3 &&
          !kind.isShop([word])
      )
    )
      return [];
    const isClosed = !isOneWord && others.some((word) => kind.hasLegalForm(word));
    if (
      isClosed &&
      others.some((word, i) => !kind.hasLegalForm(word) && !isKnown[i] && isJapanese(word))
    )
      return [];
    const extra = 0.05 * (others.length - 1) + isWide;
    if (forms.length && others.length && others.length < 6)
      return [{ kind: 'company', cost: 1 + extra }];
    // みほん会 みほんクリニック
    if (isKnown.every(Boolean))
      return others.length < 4 ? [{ kind: 'company', cost: 1.05 + extra }] : [];
    // 喫茶 月あかり, みほん 珈琲店, Cafe みほん, 株式会社みほん ABC
    // 整形外科 豊増耿二（トヨマス コウジ）: the last word is somebody, and how they are called follows
    const spoken = this.saidBehind(last);
    if (spoken && names.heardIn(others[others.length - 1], spoken).points > 0) return [];
    const isShop =
      others.length < (isMixed ? 6 : 4) &&
      (strength === 'sure' ||
        isMixed ||
        kind.isShop(list.filter((word) => !names.isFamily(word)))) &&
      !kind.isJob(text);
    const isLed = kind.isShop([others[0]]);
    return isShop && (!isWide || isLed) ? [{ kind: 'company', cost: 1.1 + extra }] : [];
  }

  /**
   * What is said behind these words: 豊増 耿二（トヨマス コウジ）, さだ吟光 さだ ぎんこう,
   * 鐙谷 保秀（Yasuhide Abumiya）. Two words, in brackets or right behind.
   */
  private saidBehind(last: number): string | undefined {
    const { words } = this.line;
    const isOpen = words[last + 1]?.text === '(';
    const from = last + (isOpen ? 2 : 1);
    const [one, two] = [words[from], words[from + 1]];
    const isEnd = isOpen ? words[from + 2]?.text === ')' : !words[from + 2]?.isWord;
    if (!one?.isWord || !two?.isWord || !isEnd || one.gap >= GAP.far) return undefined;
    const text = `${one.text} ${two.text}`;
    return names.isKana(text) || names.isLatinName(text) ? text : undefined;
  }

  /** 佐藤 真凛（サトウ マリン）: how the name in front of the bracket is said, whatever マリン sells. */
  private isReading(first: number, last: number): boolean {
    const { words } = this.line;
    const isInside = words[first - 1]?.text === '(' && words[last + 1]?.text === ')';
    if (!isInside || first < 3 || last !== first + 1) return false;
    const name = new Run(words.slice(first - 3, first - 1));
    if (!name.words.every(({ isWord }) => isWord) || !names.canBeAName(name.text)) return false;
    return names.heardIn(name.text, this.saidBehind(first - 2) ?? '').points === 2;
  }

  private name(run: Run, first: number): Answer[] {
    const { text, words } = run;
    const last = first + words.length - 1;
    const list = words.filter(({ isWord }) => isWord).map((word) => word.text);
    if (list.length > 8 || text.length > (isJapanese(text) ? 48 : 60) || /\d/.test(text)) return [];
    if (this.endsInNotice(first, last)) return [];
    // 佐藤 株式会社 is no name, whatever stands behind it
    if (list.some(kind.isLegalForm)) return [];
    // 以上 佐藤
    if (isJapanese(text) && this.greets(first, last)) return [];
    // 藤森 健太 ㊞: where the seal goes. 佐藤　拝: behind a name it only ends the letter
    const isBehind = list.length > 1 || (first > 0 && text === '拝');
    if (isBehind && /^[印拝記筆]$/.test(list[list.length - 1])) return [];
    if (names.canBeAName(text) && !this.isSplit(run)) {
      const said = this.saidBehind(last);
      const { points } = said ? names.heardIn(text, said) : { points: 0 };
      const isLegal = list.some((word) => kind.isLegalForm(word) || kind.hasLegalForm(word));
      if (points === 2 && !isLegal)
        return [{ kind: 'name', cost: 0.98, hints: { family: true, given: true } }];
      if (points === 1 && !isLegal && !this.holds(first, last, ['company', 'title', 'notice']))
        return [{ kind: 'name', cost: 1.05, hints: { family: true, given: true } }];
    }
    // 佐藤（鈴木）花子, 佐藤（旧姓 鈴木）花子: written by somebody who uses both
    const both = /^([^() ]+) ?\((?:旧姓 ?:? ?)?([^() ]+)\) ?([^() ]+)$/.exec(text);
    if (both && names.isFamily(both[1]) && names.isFamily(both[2]) && names.isGiven(both[3]))
      return [{ kind: 'name', cost: 1.02, hints: { family: true, given: true } }];
    // 丸山 耕平・由紀
    const couple = /^([^ ]+) ([^ ・&]+)[・&]([^ ・&]+)$/.exec(text);
    if (couple && names.isFamily(couple[1]) && couple.slice(2).every(names.isGiven))
      return [{ kind: 'name', cost: 1.02, hints: { family: true, given: true } }];
    // 志水 / 柏原 奈々, William "Bill" Travers
    const twice = /^([^ /]+) ?\/ ?([^ /]+) ([^ /]+)$/.exec(text);
    if (twice && names.isFamily(twice[1]) && names.isFamily(twice[2]) && names.isGiven(twice[3]))
      return [{ kind: 'name', cost: 1.02, hints: { family: true, given: true } }];
    // William "Bill" Travers, CPA
    const called =
      /^(\p{Lu}[\p{L}.'-]+) ["“”„«(](\p{Lu}[\p{L}'-]{1,11})["“”»)] (\p{Lu}[\p{L}'-]+)$/u.test(
        new Run(words.slice(0, this.lastOfName(first, last) - first + 1)).text
      );
    if (called && !isJapanese(text) && !this.holds(first, last, ['mail', 'url', 'phone']))
      return [{ kind: 'latin', cost: 1.1, hints: { given: true } }];
    if (SIGN_INSIDE.test(text) || /[()/|、]/.test(text) || this.isSplit(run)) return [];
    if (/&/.test(text) && !/^[^ ]+ [^ &]+&[^ &]+$/.test(text)) return [];
    // Leila Kamau, MD: that is a degree and no managing director
    const isOther = this.holds(first, this.lastOfName(first, last), [
      'dept',
      'title',
      'company',
      'label',
      'mail',
      'url',
      'phone',
      'sns',
      'addressee',
      'former',
      'notice',
    ]);
    if (!isJapanese(text)) return this.latin(run, list, isOther, first, last);
    if (/,/.test(text)) return [];
    const far = run.widest >= GAP.far ? 0.1 : 0;
    const known = (cost: number, hints: Hints): Answer[] => [
      { kind: 'name', cost: cost + far, hints },
    ];
    if (names.isKoreanName(text)) return isOther ? [] : known(1.05, { family: true, given: true });
    if (names.isKana(text)) {
      if (this.isReading(first, last)) return [{ kind: 'kana', cost: 0.98, hints: {} }];
      if (isOther || list.length > 4 || text.length > 30 || far) return [];
      // ネイルサロン ルフラン
      if (kind.isCompany(text) === 'sure') return [];
      // つかさき みさ つかさき みさ: the name, and once more how it is read
      if (list.length === 4 && list[0] === list[2] && list[1] === list[3]) return [];
      const isNamed = /[・ =]/.test(text) && list.length > 1;
      // さよこ みやぎ さよこ: one word too many for a reading
      const more = list.length > 2 && !/[・=]/.test(text) ? 0.15 : 0;
      return [
        { kind: 'kana', cost: isNamed ? 1.2 + more : 1.7, hints: isNamed ? {} : { shape: true } },
      ];
    }
    const [one, two, three] = list;
    if (list.length === 2 && isJapanese(one) !== isJapanese(two)) {
      const [family, given] = isJapanese(one) ? [one, two] : [two, one];
      const isName = /^\p{Lu}\p{Ll}+$/u.test(given) && !kind.isTopic(given) && !isOther;
      if (names.isFamily(family) && isName)
        return known(1.2, { family: true, ...(names.isGivenInLatin(given) && { given: true }) });
      return [];
    }
    if (list.length === 1) {
      if (names.isFamily(one)) return known(1.4, { family: true });
      // 東京都 is nobody called 東
      if (kind.isArea(one)) return [];
      if (this.isChinese && names.isChineseName(one))
        return known(1.05, { family: true, given: true });
      if (isOther) return [];
      const isFull = names.splitsOf(one).length > 0;
      if (isFull && one.length > 2) return known(1.08, { family: true, given: true });
      if (isFull) return known(1.9, { shape: true });
      if (names.isLikeAName(one)) return known(1.7, { family: true, shape: true });
      // 中島さくら, 林 or こはる have this shape, あしたの灯りを does not
      const isShape = /^(?=..)[\p{Script=Han}々〆ヶヴ]{1,5}[ぁ-ん]{0,4}$|^[ァ-ヶー]{2,7}$/u;
      // 七五三・成人式・家族写真 is what a shop offers
      const { words: all } = this.line;
      const isListed =
        [all[first - 1], all[last + 1]].some((word) => word?.text === '・') &&
        all.filter((word) => word.text === '・').length > 1;
      if (!isShape.test(one) || isListed) return [];
      // ママ 京子: a given name alone
      const isTitled = first > 0 && this.holds(first - 1, first - 1, ['title']);
      const isGiven = isTitled && names.isGiven(one);
      return known(2.4, isGiven ? { given: true, shape: true } : { shape: true });
    }
    if (list.length === 2) {
      const isKnown = (names.isFamily(one) || names.isFamilyWithNo(one)) && names.isGiven(two);
      // 研究開発部 押尾 博士: Hiroshi, and no doctor
      if (isKnown && names.isAlsoTitle(two)) return known(1.3, { family: true, given: true });
      // 小さな庭 川口順子: the second word is all of somebody's name
      const isWholeName =
        [...two].length > 2 &&
        names.splitsOf(two).some((end) => end > 1) &&
        // 御厨田 千代美
        !(names.isOnlyGiven(two) && !names.isKana(one));
      // … and so is it behind 左官, which is a rare family name as well
      if (isWholeName && (!names.isFamily(one) || kind.isJob(one) === 'sure')) return [];
      // 服部 真紀, 保科 健: a known name wins over what its first word ends with
      if (isKnown && !this.isSurely(last, last, ['title', 'dept', 'company']))
        return known(1, { family: true, given: true });
      if (this.isChinese && names.isChineseName(text))
        return known(1.05, { family: true, given: true });
      // 上矢部 紀元: no department anybody knows, and a given name behind it
      const isLikeRoom =
        /^[\p{Script=Han}々ヶ]{2,3}[部室科組]$/u.test(one) && !kind.isPlainRoom(one);
      const isAlone = !this.holds(last, last, ['title', 'dept', 'company', 'notice']);
      if (isLikeRoom && isAlone && names.isGiven(two) && !names.isFamily(two))
        return known(1.3, { given: true, shape: true });
      // 成人式・家族写真 and 鎌倉・横浜 are two things
      if (isOther || (/・/.test(text) && !names.isKana(one))) return [];
      if (this.isFirmAndFamily(first, one, two)) return [];
      const isShort = (word: string) => /^[\p{Script=Han}々〆ヶぁ-んァ-ヶーヴ・]{1,9}$/u.test(word);
      if (names.isFamily(one) && isShort(two)) return known(1.35, { family: true });
      if (names.isFamily(two) && names.isKana(one))
        return known(1.2, { family: true, given: true });
      // ウィリアムズ 怜
      if (names.isFamilyInKana(one) && names.isGiven(two))
        return known(1.05, { family: true, given: true });
      const isEven = /^[\p{Script=Han}々〆ヶヵノツッ]+$/u.test(one) || names.isKana(one);
      const isFit = [...one].length < 6 || (/^[ァ-ヶー]{6,9}$/.test(one) && names.isGiven(two));
      if (isShort(one) && isShort(two) && isEven && isFit)
        return known(
          1.9,
          names.isGiven(two) && !names.isKana(one) ? { given: true, shape: true } : { shape: true }
        );
      return [];
    }
    if (isOther || list.length > 4) return [];
    // 佐藤 マイケル 健, ジョン 健一 スミス
    const isForeign = (word: string) => names.isKana(word) || !isJapanese(word);
    const others = names.isFamily(one) ? list.slice(1) : list.slice(0, -1);
    const hasFamily = names.isFamily(one) || names.isFamily(list[list.length - 1]);
    // 佐藤 健一 Kenichi Sato and 佐藤 健一 さとう けんいち are a name and how it is said
    const isSaid = (word: string, by: string) => names.canSound(word, by) !== false;
    const isTwice =
      list.length === 4 &&
      ((!isJapanese(list[2]) && !isJapanese(list[3]) && isJapanese(two)) ||
        (names.isKana(list[2]) &&
          names.isKana(list[3]) &&
          (!isForeign(two) || (names.isFamily(one) && isSaid(one, names.inLatin(list[2]))))));
    // 華山 のくぼ かざん: a given name, and how all of it is said
    if (
      list.length === 3 &&
      !isForeign(one) &&
      list.slice(1).every((word) => /^[ぁ-ゖー]+$/.test(word))
    )
      return [];
    const isMixed =
      others.some(isForeign) &&
      others.every((word) => names.isKana(word) || names.isGiven(word) || names.isLatinName(word));
    // 五味 遥香 ソラナミ: the first two words are the name, and the third is where they work
    const isComplete =
      list.length === 3 &&
      names.isFamily(one) &&
      !isForeign(two) &&
      names.isGiven(two) &&
      isForeign(three);
    return isMixed && hasFamily && !isTwice && !isComplete && three
      ? known(1.2, { family: true, given: true })
      : [];
  }

  /** 青葉 製作所, 松月堂 佐藤, 東風谷 松月堂: nobody is called like what a firm is, or like a shop. */
  private isFirmAndFamily(first: number, one: string, two: string): boolean {
    // 株式会社 東京 みほん: right behind a form Tokyo is nobody's family
    if (kind.isArea(one) && !names.isFamily(one))
      return first > 0 && kind.isLegalForm(this.line.words[first - 1].text);
    // 平井 石庵, 服部 故里庵 and ながの 鋭利庵 are artists, as far as this line can say (./alone)
    if (names.isFamily(one) || names.isKana(one)) return isOnlyWhatItIs(two);
    // 松月堂 林彩花 is all of somebody's name. 雲母堂 静 can be one, and so can 舎利寺 庄八
    const isWhole = [...two].length > 2 && names.splitsOf(two).length > 0;
    const isTheirs = names.isFamily(two) || isWhole || !(names.isGiven(two) || /寺$/.test(one));
    return isCalledLikeAShop(two) || (isCalledLikeAShop(one) && isTheirs);
  }

  /** Whether a greeting begins here, and something else follows it: Best regards Anna Müller. */
  private greets(first: number, last: number): boolean {
    const { words } = this.line;
    for (let end = Math.min(last - 1, first + 4); end >= first; end--) {
      const { text } = new Run(words.slice(first, end + 1));
      // ありがとうございます 佐藤
      const isSaid = isJapanese(text) && text.length > 5 && kind.isSentence(text);
      // Aroha Ngata is called so, unless a comma follows
      const isCalled = /^aroha$/i.test(text) && words[end + 1].isWord;
      if (words[end].isWord && !isCalled && (isSaid || kind.isGreeting(text))) return true;
    }
    return false;
  }

  /** The last word of a name, without the degrees and Jr. behind it. */
  private lastOfName(first: number, last: number): number {
    const { words } = this.line;
    const isEarned = ({ text }: Word) => kind.DEGREE.test(text) || kind.SUFFIX.test(text);
    let end = last;
    while (end - 2 > first && /^\p{Lu}/u.test(words[end].text) && isEarned(words[end]))
      end -= words[end - 1].text === ',' ? 2 : 1;
    return end;
  }

  private latin(
    run: Run,
    list: readonly string[],
    isOther: boolean,
    first: number,
    last: number
  ): Answer[] {
    const { text } = run;
    if (run.widest >= GAP.far || /[;:]/.test(text)) return [];
    // Regards, Kenichi Sato: nobody is called Regards
    if (this.greets(first, last)) return [];
    // Sato, Kenichi; Anna Müller, PhD
    const end = this.lastOfName(first, last);
    const bare = new Run(this.line.words.slice(first, end + 1)).text;
    // the degrees are hers, and not the beginning of what follows
    const earned = end < last ? -0.03 : 0;
    // Joost van, Khalid Al: the name goes on
    const isHalf =
      last < this.line.words.length - 1 &&
      /(?:^| )(?:van|von|vom|zu|ter|ten|der|den|de|del|da|di|do|dos|das|du|la|le|al|el|bin|binti|bint|ibn|ní|nic|ó|mac|af)$/iu.test(
        bare
      );
    if (isHalf) return [];
    const [family, given, more] = bare.split(/, ?/);
    const isTurned = given !== undefined && !more;
    if (more !== undefined) return [];
    // Hana Tamihana, Kaiako; Nguyễn Minh Anh, Trưởng phòng: a family name has one word, with
    // van der or García in front of it, and nothing goes on behind the given one
    const isName = names.isLatinName;
    if (isTurned) {
      const surnames = family.replace(/^(?:\p{Ll}+ )+/u, '').split(' ');
      const isLong =
        family.split(' ').length > 3 ||
        (surnames.length > 1 && !names.isGivenInLatin(given.split(' ')[0]));
      const { words: all } = this.line;
      const goesOn = (word?: Word, gap = 0) => !!word?.isWord && gap < GAP.wide;
      if (isLong || goesOn(all[first - 1], all[first].gap)) return [];
      if (goesOn(all[last + 1], all[last + 1]?.gap)) return [];
      if (!(isName(surnames.join(' ')) && isName(given))) return [];
    }
    // mei tanabe, all in small letters
    const isSmall = list.length === 2 && /^\p{Ll}+ \p{Ll}+$/u.test(text);
    if (isSmall) {
      const hints: Hints = list.some(names.isGivenInLatin) ? { given: true } : { shape: true };
      const isBoth = list.every((word) => names.isRomaji(word) || names.isGivenInLatin(word));
      // mizuki tanabe web designer
      const isBeforeJob = () => this.surely[last + 1]?.some((one) => one.kind === 'title');
      const isSomebody = isBoth && !isOther && (this.isBounded(first, last) || isBeforeJob());
      return isSomebody ? [{ kind: 'latin', cost: hints.given ? 1.6 : 1.9, hints }] : [];
    }
    if (!isTurned && !isName(text)) return [];
    if (this.isSurely(first, last, ['notice', 'area', 'dept', 'title', 'company'])) return [];
    // Ayala Avenue; but Nora Lane and Toby Hill are people
    if (
      / (?:avenue|ave|road|rd|boulevard|blvd|highway|parkway|drive|terrace|crescent|expressway|square|building|towers?|mall|estate)\.?$/i.test(
        text
      )
    )
      return [];
    const words = names.nameWords(text);
    const plain = words.map(kind.plainWord);
    if (!words.length || plain.some((word) => word.split('-').some((part) => part.length > 14)))
      return [];
    const romaji = words.filter(names.isRomaji).length;
    const isFamily = plain.some(names.isFamilyInLatin) && words.length < 4 && words.length > 1;
    const hasTitle = words.length < text.split(/[ ,]+/).filter(Boolean).length;
    const answer = (cost: number, hints: Hints): Answer[] => [
      { kind: 'latin', cost: cost + earned, hints },
    ];
    if (isTurned) {
      const isPlace = kind.isArea(given) || kind.isArea(bare) || kind.isFirm(given);
      const isKnown = names.isGivenInLatin(given.split(' ')[0]) || romaji === words.length;
      if (isKnown && !isPlace) return answer(1.2, { given: true });
      // Hanneke Hoogeveen, Onderzoeker: her name is there already
      const isNamed = names.isGivenInLatin(words[0]) || names.isAlsoAWord(words[0]);
      const isPair = !isOther && !isPlace && !isNamed && words.length < 4;
      return isPair && this.isBounded(first, last) ? answer(2.2, { shape: true }) : [];
    }
    // Nora Carpenter is a person, a Pastry Chef has no first name
    if (isOther && !(names.isGivenInLatin(words[0]) && words.length === 2)) return [];
    if (words.length === 1) {
      // Chai & Code
      const { words: all } = this.line;
      const isOneOfTwo = [all[first - 1], all[last + 1]].some((word) => /^[&+]$/.test(word?.text));
      // The Book Nook is one thing
      if (isOneOfTwo || names.ARTICLE.test(words[0])) return [];
      if (names.isGivenInLatin(words[0])) return answer(2, { given: true, shape: true });
      const isLikely = names.isAlsoAWord(words[0]) || (romaji > 0 && words[0].length < 8);
      return answer(2.3, isLikely ? { word: true, shape: true } : { shape: true });
    }
    if (names.isGivenInLatin(words[0])) return answer(1.05, { given: true });
    if (hasTitle) return answer(1.2, { given: true });
    // Hunter Vale is somebody, Luna Azul may be a shop
    if (names.isAlsoAWord(words[0]) && words.length < 5) return answer(1.25, { word: true });
    // Kiss Eszter; but La Marina, Casa Bianca and Azul Marino are no people
    const isLed = names.ARTICLE.test(words[0]) || kind.isTopic(words[0]);
    if (!isLed && words.length < 5 && words.some(names.isGivenInLatin))
      return answer(1.25, { family: true });
    if (!isLed && romaji === words.length && words.length < 4) return answer(1.3, { family: true });
    if (!isLed && isFamily) return answer(1.3, { family: true });
    return words.length < 5 ? answer(1.9, { shape: true }) : [];
  }

  // ---- addresses

  /** 0 Elm Street and P.O. Box 0, but not 33000 Bordeaux. */
  private hasStreet(first: number, last: number): boolean {
    const { text } = new Run(this.line.words.slice(first, last + 1));
    const rest = text.replace(/(?:^|[ ,])(?:[A-Z]{1,2}-)?\d{4,6}(?=[ ,]|$)/g, ' ');
    return isStreet(text) || /\d/.test(rest);
  }

  /** Siedlce, tel./fax 25 …; Lewes BN7 0AA, Imogen Clarke: the end is about what follows, or somebody. */
  private isLedOut({ text, words }: Run, last: number): boolean {
    const [end, before] = [words[words.length - 1], words[words.length - 2]];
    const next = this.line.words[last + 1]?.text ?? '';
    const isLabel =
      PHONE_LABEL.test(end.text) &&
      /^[:\d+(/]/.test(next) &&
      // Perth, WA +61 8 …
      (!/^wa$/i.test(end.text) || (!!before && !before.isWord && /\d{4}/.test(text)));
    const isLabelled = words.some(({ text: word }) =>
      /^(?:tel|tél|telf|fax|mob|cell)\.$/iu.test(word)
    );
    const [, behind = ''] =
      /(?:[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}|[A-Z]\d[A-Z] \d[A-Z]\d),? (\p{Lu}\p{L}+ \p{Lu}[\p{L}'’-]+)$/u.exec(
        text
      ) ?? [];
    const isSomebody = !!behind && names.isGivenInLatin(behind.split(' ')[0]) && !countryOf(behind);
    return isLabel || isLabelled || isSomebody;
  }

  private address(run: Run, first: number): Answer[] {
    const { text, words } = run;
    const last = first + words.length - 1;
    // an address has a digit, a town or a floor in it, and mostly begins with a word
    if (words.length > MOST.words && !/\d/.test(text)) return [];
    if (this.isOfTwo(first, last)) return [];
    // Pty Ltd 0 George Street: the form belongs to the name in front of it; SA 5000 is in Australia
    const isState = /^[A-Z]{2,3} (?:\d{4,6}|[A-Z]\d[A-Z])(?:[ ,]|$)/.test(text);
    if (first > 0 && !isState && kind.isLatinForm(words[0].text)) return [];
    const inner = text.replace(/^(?:\(([^()]*)\)|【([^】]*)】)$/, '$1$2');
    if (/[|"<>【】■●◆★※;]/.test(inner) || words.some((word) => isPicture(word.text))) return [];
    const place = placeIn(text.replace(/,$/, ''));
    if (!place) return [];
    // half an address is on no card
    if (this.isBroken(last)) return [{ kind: 'notice', cost: 1 }];
    if (isRegister(text) || this.endsInNotice(first, last)) return [];
    if (this.holds(first, last, ['mail', 'url', 'phone', 'sns', 'addressee'])) return [];
    if (!isJapanese(text) && this.isLedOut(run, last)) return [];
    if (place === 'code') return [{ kind: 'code', cost: 1 }];
    const town = isJapanese(text) ? undefined : townIn(text);
    /** 69800 Saint-Priest; Butler, PA 16001; Frankfurt/Main: beside its code a town may be called anything. */
    const isInTown = (one: { last: number }, i: number): boolean => {
      const [front, before] = [
        new Run(words.slice(0, i - first)).text,
        words[i - first - 1]?.text ?? '',
      ];
      const end = new Run(words.slice(0, one.last - first + 1)).text.length;
      if (town && front.length + 1 >= town[0] && end <= town[1]) return true;
      return (
        /^(?:[A-Z]{1,3}-)?\d{4,6}$/.test(before) ||
        /(?:^| )\d{4,6} \p{Lu}[\p{L} .-]*\/$/u.test(front)
      );
    };
    for (let i = first; i <= last; i++)
      if (
        this.surely[i].some(
          (one) =>
            one.last <= last && (one.kind === 'notice' || one.kind === 'label') && !isInTown(one, i)
        )
      )
        return [];
    const isLocal = isJapanese(text);
    let extra = 0;
    if (/\p{Script=Hangul}/u.test(text)) return [{ kind: 'addr', cost: 0.95 }];
    // what else stands in it: a building may be called anything, but somebody's name ends the address
    for (let i = first; i <= last; i++) {
      const others = this.surely[i].filter(
        (one) => one.last <= last && one.kind !== 'latin' && !isInTown(one, i)
      );
      if (!others.length) continue;
      const rest = new Run(words.slice(i - first)).text;
      const isInside = isLocal && /(?:ビル|館|棟|号室|階|\dF|タワー|内(?!線))/.test(rest);
      // MD 21202 is in Maryland, and no managing director
      const isState = (one: { last: number }) =>
        one.last === i && /^[A-Z]{2}$/.test(words[i - first].text);
      // nor does a baker live in Baker Street, and Hospital Drive is no hospital
      // and Calle Mayor has no mayor
      const isNamed = (one: { last: number }) => {
        const upTo = new Run(words.slice(0, one.last - first + 1)).text;
        const from = new Run(words.slice(i - first, one.last - first + 2)).text;
        return !isLocal && (ROAD.test(upTo.replace(/^.*, /, '')) || isStreet(from.split(',')[0]));
      };
      // Château d'Estrées, 33000 Bordeaux: where others have a street
      // and Room 0000, 0/F, Mihon Centre is in one
      const isHouseName = (one: { last: number }) =>
        i === first
          ? words[one.last - first + 1]?.text === ',' && !this.hasStreet(one.last + 2, last)
          : /\d/.test(new Run(words.slice(0, i - first)).text) &&
            isHouse(new Run(words.slice(i - first, one.last - first + 1)).text);
      const isPart =
        !isLocal &&
        !others.some(
          (one) =>
            (one.kind === 'title' && !isState(one) && !isNamed(one)) ||
            (one.kind === 'company' && one.last > i && !isNamed(one) && !isHouseName(one))
        );
      if (i === first && others.some((one) => one.last === last)) extra += 0.6;
      else if (!isInside && !isPart) return [];
    }
    // Bram Kuipers • Uitgeverij De Kade
    if (place === 'rest' && !/\d/.test(text) && this.isSplit(run)) return [];
    // 森川 〒150-0041 東京都…: the address begins at its code
    if (place === 'rest' && /.(?:〒|\b\d{3}-\d{4} ?\p{Script=Han})/u.test(text)) return [];
    // Fernway AB, Göteborg: a firm and its town, and no town in Alberta
    const [front, behind, more] = text.split(/, ?/);
    const isFirm = !!behind && !more && !/\d/.test(text) && kind.isCompany(front) === 'sure';
    const isCountry = /^(?:canada|usa|u\.s\.a\.|united states|australia)$/i.test(behind);
    if (place === 'rest' && isFirm && !isCountry) return [];
    if (place === 'rest') return [{ kind: 'rest', cost: 1.5 + extra, isMaybe: true }];
    return [{ kind: 'addr', cost: 1 + extra + (run.widest >= GAP.far ? 0.02 : 0) }];
  }
}

/** All things on a line, in order. */
export const divide = (line: Line, isChinese = false): Item[] =>
  new Divider(line, isChinese).divide();
