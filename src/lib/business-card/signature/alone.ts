/**
 * (株)ヤマキ商会　佐藤: as far as the line can say it is all one name, since the
 * name of a firm may have gaps (./divide), and signs as in (株)ヤマキ商会／佐藤.
 * The rest of the text knows better.
 * While nobody is named there, the last piece of a company's line is looked at
 * as somebody before it is taken as a part of the company, and so are the first
 * piece and the front of 佐藤部長. A family name that somebody knows is the
 * name. What nobody can tell apart, 中川 in 鮨 中川, stays what the line says and
 * is a question, with both readings as answers.
 */
import { clean, isJapanese } from '../text';
import { GAP, partOfWord, Run, type Gap, type Line } from './cut';
import type { Doubt, Item } from './divide';
import { bondsIn, isCalledLikeAShop, isForm } from './firms';
import * as kind from './kinds';
import * as names from './names';
import { sectionsOf, type Row } from './sections';
import { shifted, type Extent, type Worded } from './torn';

// ---- somebody, by what a piece says

/** 大和, 青葉, and with them every place and every single letter: a family, and a word just as often. */
const WORDS = new Set(
  (
    '大和 青葉 若葉 朝日 日向 富士 白山 高砂 常盤 千歳 和泉 瀬戸 小町 青空 花園 松原 若松 立花 春日 飛鳥 三笠 高原 ' +
    '大空 月見 小川 大山 富岡 本郷 白鳥 小鳥 花房 紅葉 双葉 二葉 高千穂 八雲 出雲 武蔵 日光'
  ).split(' ')
);
const isAWord = (name: string): boolean => [...name].length === 1 || WORDS.has(name);
const isAlsoAWord = (name: string): boolean => isAWord(name) || kind.isArea(name);

/** 別邸, 駅前, 二号店, 企画: which one of them it is, or what they do there. */
const isOfAFirm = (word: string): boolean =>
  /(?:[店館邸亭荘苑園院室棟階号口前側通橋駅町市区村県州]|離れ|支部|支社|丁目|工場)$/u.test(word) ||
  [kind.isArea, kind.isUsual, kind.isBusiness, kind.isKindOfShop].some((is) => is(word)) ||
  [kind.isCompany, kind.isDepartment, kind.isJob, kind.isSite].some((is) => !!is(word));
/** サービス, フーズ, センター: the same in kana, and nobody's name. マリン is somebody as well. */
const isTrade = (word: string): boolean =>
  names.isKana(word) &&
  isOfAFirm(word) &&
  !names.isFirstInKana(word) &&
  !names.isAlsoAWord(names.inLatin(word));
/** マイケル, マリア: a first name from abroad stands in front, and あまね never does. エコ is no Eko. */
const isFirst = (word: string): boolean =>
  names.isFirstInKana(word) ||
  (/^[ァ-ヺー]+$/.test(word) && names.isGivenInLatin(names.inLatin(word)) && !isOfAFirm(word));
/** サービス 佐藤, ソレイユ 佐藤, 山田 テック: a family, and a word that may as well be the firm's. */
function isHalfAFirm(text: string): boolean {
  const [one, two, more] = text.split(' ');
  if (!two || more) return false;
  if (isTrade(one) || isTrade(two)) return names.isFamily(isTrade(one) ? two : one);
  if (!names.isKana(one) || !names.isFamily(two) || isFirst(one)) return false;
  // ブラウン 恵 and スミス 美里 are somebody, though a few families are called 恵 or 美里
  return !names.isRatherGiven(two) && !(names.isFamilyInKana(one) && names.isGiven(two));
}

/** `known`: a list has the family, or it is a whole name. `maybe`: it is only called like somebody. */
function somebodyIn({ kind: what, hints, text, isLabelled }: Item): 'known' | 'maybe' | undefined {
  const words = text.split(/[ ・]/);
  if (isLabelled || kind.isLegalForm(text)) return undefined;
  if (words.length > 1 && words.some(isTrade)) return undefined;
  if (what === 'kana') return words.some(names.isNameInKana) ? 'maybe' : undefined;
  // 東風谷 早苗, Haruka Asami: no list has the family, and the other word is somebody; not so in 東京 みほん
  const isPlace = isJapanese(text) && kind.isArea(words[0]) && !names.isFamily(words[0]);
  const isWhole = !!hints?.given && words.length === 2 && !isPlace;
  if (what === 'latin') return isWhole ? 'known' : undefined;
  if (what !== 'name') return undefined;
  if (hints?.family ? !hints.shape : isWhole) return 'known';
  return words.some(isOfAFirm) ? undefined : 'maybe';
}

// ---- a firm, by what a piece says

interface Firm {
  /** ヤマキ商会, ひなた in カフェ ひなた. 鮨 and 株式会社 東京 have no name of their own. */
  isNamed: boolean;
  /** On which side its legal form stands, and nothing of the name can follow. */
  form?: 'front' | 'end';
  /** 株式会社, and not a word more. */
  isOnlyForm: boolean;
  /** ヤマキ商会: all of a firm's name. */
  isWhole: boolean;
  /** The same, みほん and GREEN LEAF: nobody's name, whatever stands beside it. In 佐藤 青葉 it can be. */
  isSure: boolean;
  /** 佐藤法律事務所, 山田 工房. */
  isOfFamily: boolean;
  /** The last word of its name: カフェ in 東風谷 カフェ, 山田 in 株式会社 山田. */
  end: string;
}

/** 本店, 二号店, 別館: which one of them it is. */
const IS_BRANCH = /^(?:.{0,3}[店館]|.{0,2}支[店部社])$/u;
/** What firms are, make or do, and where: 鮨, 商会, システム, 東京. */
const isGeneral = (word: string): boolean =>
  isJapanese(word)
    ? kind.isKindOfShop(word) ||
      IS_BRANCH.test(word) ||
      kind.isUsual(word) ||
      word === 'グループ' ||
      (kind.isArea(word) && !names.isFamily(word))
    : kind.isTopic(word) || kind.isCommon(word);

function firmIn({ kind: what, whole: { words } }: Item): Firm | undefined {
  const bare = (word: string) => (kind.hasLegalForm(word) ? kind.nameOfFirm(word) : word);
  const parts = words.flatMap(({ text, isWord }, i) =>
    isWord ? [{ text, isForm: isForm(words, i), name: bare(text) }] : []
  );
  const all = parts.filter((part) => !part.isForm).map(({ name }) => name);
  const own = all.filter((word) => !isGeneral(word));
  if (what !== 'company' && own.length) return undefined;
  const at = parts.findIndex((part) => part.isForm || part.name !== part.text);
  const isFront = at === 0 && (parts[0].isForm || !parts[0].text.startsWith(parts[0].name));
  return {
    isNamed: own.length > 0,
    ...(at >= 0 && { form: isFront ? 'front' : 'end' }),
    isOnlyForm: !all.length,
    isWhole: all.some((word) => kind.isCompany(word) === 'sure'),
    isSure: all.some((word) => /[ぁ-んァ-ヶA-Za-z]/.test(word) || kind.isCompany(word) === 'sure'),
    isOfFamily: [1, 2, 3, 4].some((length) => names.isFamily((all[0] ?? '').slice(0, length))),
    end: all[all.length - 1] ?? '',
  };
}

// ---- two pieces, and what speaks for them

/**
 * `apart`: a firm and somebody. `either`: the same, and it may as well be one
 * name. `whole`: one name, and it may as well be the two.
 */
type Verdict = 'apart' | 'either' | 'whole';
const VERDICTS: readonly Verdict[] = ['apart', 'either', 'whole'];
/** What a line of the card says, and somebody beside it. */
interface Way {
  line: Worded;
  /** The firm, or the rank. */
  rest: Item;
  person: Item;
  verdict: Verdict;
  /** How far apart they stand. A sign between them parts them like the widest gap. */
  gap: Gap;
  /** The form of the firm stands between the two. */
  isClosed?: boolean;
  /** Nothing is left of the firm but what it is: カフェ of カフェ ひなた・大和. */
  isBare?: boolean;
  /** It cuts in the middle of a firm's name, as far as one can say. */
  isTorn?: boolean;
}
/** Where somebody stands beside a firm. */
interface Place {
  side: 'front' | 'behind';
  /** The form of the firm stands between the two: 佐藤 (株)ヤマキ商会, ヤマキ商会(株) 佐藤. */
  isClosed: boolean;
  /** They are further apart than the words of the firm are, or as in ヤマキ商会／佐藤. */
  isWide: boolean;
  /** The sign between them, if there is one: ヤマキ・佐藤, ヤマキ（佐藤）. */
  sign?: string;
  /** 佐藤 株式会社　ヤマキ商会: the form stands nearer to the name than to the firm. */
  isTorn: boolean;
}

/** 山の 泉, 小さな 森: the first word says something about the second. */
const LEADS_ON =
  /(?:\p{Script=Han}の|[ぁ-ん]{2}の|[さきかせ的]な|\p{Script=Han}[ぁ-ん]?[いるうくすむぶ])$/u;

function verdictOf(firm: Firm, person: Item, place: Place): Verdict | undefined {
  const { side, isClosed, isWide, isTorn, sign } = place;
  const who = somebodyIn(person);
  const isKana = person.kind === 'kana';
  // みほん（ひなた）, 鮨・中川 and 木村・佐藤法律事務所 are one name
  const isOfTwo = side === 'front' && !isClosed && firm.isOfFamily;
  const isOneName = isKana || (sign === '・' && (!firm.isNamed || isOfTwo));
  if (!who || (sign && isOneName)) return undefined;
  if (!firm.isNamed) {
    // nobody is called only 株式会社, and 佐藤 製菓 株式会社 is all of the name
    if (side === 'front' || firm.isOnlyForm) return undefined;
    // 鮨 中川, カフェ ひなた, but 居酒屋 琥珀 and 花屋 青空; and behind a form only a family somebody knows
    const isSomebody = who === 'known' ? firm.form || !isAWord(person.text) : isKana && !firm.form;
    return isSomebody ? 'whole' : undefined;
  }
  const [name, more] = person.text.split(' ');
  if (who === 'maybe') {
    // 株式会社 山田 健一: with the word in front it is somebody's whole name, and so the name of the firm
    if (side === 'behind' && !isKana && names.isFamily(firm.end) && names.isGiven(name))
      return undefined;
    // みどり みほん工業: a firm begins with such a word more often than somebody signs with it
    const isTheirs = !isKana || isClosed || side === 'behind' || names.isFamilyAsSaid(name);
    return isTheirs ? 'whole' : undefined;
  }
  if (isClosed && isTorn) return 'either';
  // みほん（千葉）: the one in Chiba, or somebody
  if (sign === '(' && isAlsoAWord(name)) return 'whole';
  if (sign === '・' && !isClosed) {
    // 木村・佐藤 may be what two of them call their firm
    if (isAlsoAWord(name) || names.isFamily(firm.end)) return 'whole';
    return firm.isWhole && side === 'behind' ? 'apart' : 'either';
  }
  if (isClosed || isWide || more) return 'apart';
  if (side === 'front') {
    if (isAlsoAWord(name) || (firm.form && !firm.isSure)) return 'whole';
    // 佐藤 ヤマキ商会 株式会社, and 山田 オオゾラ 株式会社 may be all of the name
    return (firm.form ? firm.isWhole : firm.isSure) ? 'apart' : 'either';
  }
  // 株式会社 ヤマキ 林 is somebody, and 株式会社 ヤマキ 千葉 may be the one in Chiba
  const isOpen = firm.form ? [...name].length > 1 : true;
  return isOpen && isAlsoAWord(name) ? 'either' : 'apart';
}

/** Some words that stand together on a line, read as one piece or as two. */
interface Spot {
  row: Row;
  /** What stands there now. */
  items: readonly Item[];
  /** All of it, as the question says it. */
  whole: string;
  ways: () => Way[];
  /** Puts the two pieces where these stand. */
  take: (way: Way) => void;
}
/** Reads a part of a line as if nothing stood beside it. */
type Read = (line: Line) => Item[];
/** Whoever signs with more words than that signs with a sentence. */
const MOST = 9;

const isFirm = ({ kind: what }: Item): boolean => what === 'company';

/** Two pieces of a line, and whatever stands between them, as one. */
function asOne({ words }: Line, one: Item, two: Item): Item {
  const whole = new Run(words.slice(one.first, two.last + 1));
  return { ...one, last: two.last, whole, raw: whole.raw, text: whole.text, at: whole.at() };
}
/** 株式会社みほん | ソレイユ: a word in kana behind a firm may be the rest of its name. */
function wholeFirm(line: Line, [firm, more, ...others]: readonly Item[]): Item | undefined {
  if (!more) return firm;
  const isRest = isFirm(firm) && /^[ぁ-ゖァ-ヺー]+$/.test(more.text);
  return isRest && !others.length ? asOne(line, firm, more) : undefined;
}

/** Every gap between these words, and every sign, with one whole thing on both sides of it. */
function pairsIn(line: Line, first: number, last: number, read: Read): [Item, Item][] {
  const { words } = line;
  const part = (from: number, to: number) =>
    shifted(read({ ...line, words: words.slice(from, to + 1) }), from);
  return words.flatMap(({ gap, text }, at): [Item, Item][] => {
    if (at <= first || at >= last + Number(!!gap)) return [];
    // ヤマキ商会（佐藤）, and not ヤマキ商会（株）
    const isBracket = text === '(' && words[last].text === ')' && !isForm(words, at + 1);
    const isSign = isBracket || /^[/・]$/.test(text);
    if (!gap && !isSign) return [];
    const front = wholeFirm(line, part(first, at - 1));
    const end = wholeFirm(line, part(at + Number(isSign), last - Number(isBracket)));
    return front && end ? [[front, end]] : [];
  });
}

/** (株)ヤマキ商会　佐藤: how a company, or it and what stands right beside it, can be read as two. */
function waysIn(line: Line, first: number, last: number, read: Read): Way[] {
  const bonds = bondsIn(line.words);
  if (last - first >= MOST) return [];
  return pairsIn(line, first, last, read).flatMap((pair) => {
    const { gap } = line.words[pair[1].first];
    const between = line.words[pair[1].first - 1];
    const sign = between.isWord || pair[0].last === pair[1].first - 1 ? undefined : between.text;
    return pair.flatMap((rest, i): Way[] => {
      const [firm, person] = [firmIn(rest), pair[1 - i]];
      // 喫茶 山の 泉
      const isLed =
        LEADS_ON.test(pair[0].text) &&
        (!!i || somebodyIn(person) === 'maybe' || isAlsoAWord(person.text));
      if (!firm || isLed) return [];
      const isClosed = firm.form === (i ? 'front' : 'end');
      const isBond = bonds.has(pair[1].first);
      const verdict = verdictOf(firm, person, {
        ...{ side: i ? 'front' : 'behind', isClosed, isTorn: isBond, sign },
        isWide: !!sign || (gap >= GAP.wide && gap > rest.whole.widest),
      });
      // 東風谷 カフェ | ひなた: behind the word for what it is stands what it is called
      const isOpen = !i && rest.first < rest.last && kind.isKindOfShop(firm.end);
      const isTorn = isBond || (isOpen && verdict === 'whole');
      const how = { gap: sign ? GAP.far : gap, isClosed, isBare: !firm.isNamed, isTorn };
      return verdict ? [{ line: 'company', rest, person, verdict, ...how }] : [];
    });
  });
}

/** A company with whatever stands right beside it and can be a part of its name, or somebody. */
function runsIn({ line: { words }, items }: Row): Item[][] {
  const isOpen = ({ kind: what, isLabelled, placed }: Item) =>
    /^(?:company|name|kana|site|area|unknown)$/.test(what) && !isLabelled && placed !== 'chosen';
  const runs: Item[][] = [];
  items.filter(isOpen).forEach((item) => {
    const run = runs[runs.length - 1];
    const isBeside = run?.[run.length - 1].last === item.first - 1;
    if (isBeside && words[item.first].gap < GAP.far) run.push(item);
    else runs.push([item]);
  });
  return runs.filter((run) => run.some(isFirm) && run.some(({ text }) => isJapanese(text)));
}

const firmsIn = (row: Row, read: Read): Spot[] =>
  runsIn(row).flatMap((run): Spot[] => {
    // two people beside one firm are a question of their own
    if (run.filter(isNamed).length > 1) return [];
    const spots = [run, ...(run.length > 1 ? run.filter(isFirm).map((one) => [one]) : [])];
    return spots.map((items) => {
      const [first, last] = [items[0].first, items[items.length - 1].last];
      let found: Way[] | undefined;
      return {
        ...{ row, items, whole: clean(new Run(row.line.words.slice(first, last + 1)).raw) },
        ways: () => (found ??= waysIn(row.line, first, last, read)),
        take: ({ rest, person }) => {
          const pair = [rest, person].sort((a, b) => a.first - b.first);
          Object.assign(rest, { kind: 'company' });
          row.items.splice(row.items.indexOf(items[0]), items.length, ...pair);
        },
      };
    });
  });

/** 部長, 店長: what somebody is called by, right behind the name. */
const RANK =
  /^ ?(?:(?:代表)?取締役|執行役員|[副本]?部長|副?課長|係長|次長|室長|班長|主任|専務|常務|副?社長|副?会長|副?理事長|理事|代表|副?店長|支店長|工場長|副?所長|副?院長|園長|館長|副?校長|准?教授|マネージャー|リーダー|チーフ)$/u;
/** 福島所長: more likely the head of the one in Fukushima. */
const HAS_A_PLACE = /(?:店|所|工場|室|院|園|館|校)長$/u;

/** Whoever stands in front of the rank in 佐藤部長. */
function beforeRank(text: string): { name: string; verdict: Verdict } | undefined {
  // 藤本部長 is 藤本, and not the 本部長 called 藤; 南部長 is the head of the south
  const fronts = [5, 4, 3, 2, 1]
    .map((length) => text.slice(0, length))
    .filter((front) => /^[\p{Script=Han}々〆ヶ]+$/u.test(front) && !/^[東西南北中]$/.test(front))
    .filter((front) => RANK.test(text.slice(front.length)));
  const isKnown = (front: string) => names.isFamily(front) && !kind.WORK_WORDS.has(front);
  const known = fronts.find(isKnown);
  if (known) {
    const isTheirs = kind.isArea(known) && HAS_A_PLACE.test(text);
    return isTheirs ? undefined : { name: known, verdict: 'apart' };
  }
  const name = fronts[fronts.length - 1];
  const isWork = !name || name.length < 2 || kind.isPlainRoom(`${name}部`) || isOfAFirm(name);
  return isWork ? undefined : { name, verdict: 'whole' };
}

/** (株)ヤマキ商会 佐藤部長, or 佐藤部長 right below the firm. */
function ranksIn(row: Row, above: Row | undefined): Spot[] {
  if (![...row.items, ...(above?.items ?? [])].some(isFirm)) return [];
  return row.items.flatMap((item): Spot[] => {
    const { words } = item.whole;
    const said = /^(?:addressee|title|dept)$/.test(item.kind) && beforeRank(item.text);
    if (!said || item.isLabelled || item.placed || words.length > 2) return [];
    const [{ text }] = words;
    const end = said.name.length;
    const pair =
      words.length > 1
        ? words
        : [partOfWord(words[0], 0, end), partOfWord(words[0], end, text.length)];
    const [person, rest] = pair.map((word, i): Item => {
      const [whole, at] = [new Run([word]), item.first + i];
      return {
        ...{ kind: i ? 'title' : 'name', line: item.line, first: at, last: at, cost: 1 },
        ...{ whole, raw: whole.raw, text: whole.text, at: whole.at() },
        ...(!i && { hints: { family: true } }),
      };
    });
    const take = () => {
      if (words.length < 2) {
        const all = row.line.words.flatMap((word) => (word === words[0] ? pair : [word]));
        row.line = { ...row.line, words: all };
        for (const other of row.items)
          if (other.first > item.first)
            Object.assign(other, { first: other.first + 1, last: other.last + 1 });
      }
      row.items.splice(row.items.indexOf(item), 1, person, rest);
    };
    const way: Way = {
      line: 'title',
      rest,
      person,
      verdict: said.verdict,
      gap: words[1]?.gap ?? 0,
    };
    return [{ row, items: [item], whole: clean(item.raw), ways: () => [way], take }];
  });
}

// ---- who else is there

const isFact = ({ kind: what }: Item): boolean => /^(?:mail|url|sns|phone|addr|code)$/.test(what);
const isNamed = ({ kind: what, hints, isLabelled }: Item): boolean =>
  /^(?:name|latin|roma|kana)$/.test(what) &&
  !!(isLabelled || hints?.family || hints?.given || (what === 'kana' && !hints?.shape));

/** Sato or さとう below 佐藤: the same person once more. */
function isSaid({ text: name }: Item, { kind: what, text }: Item): boolean {
  if (!/^(?:kana|latin|roma)$/.test(what)) return false;
  const [family] = name.split(' ');
  const words = names.isKana(text)
    ? text.split(/[ ・]+/).map(names.inLatin)
    : names.nameWords(text);
  return words.some((word) => names.canSound(family, word) === true);
}

/** 東風谷 or Zoran Kovač on a line of its own: no list has them, and who else would it be. */
const maybeSomebody = ({ kind: what, text }: Item, { items }: Row): boolean =>
  (what === 'latin' && / /.test(text)) ||
  (/^(?:name|unknown)$/.test(what) &&
    items.every((one) => one.text === text || /^(?:title|dept|kana|latin|roma)$/.test(one.kind)) &&
    text.length > 1 &&
    names.canBeAName(text) &&
    !text.split(' ').some(isOfAFirm));

/** The lines of whoever writes: some way to reach them is there, and they are not quoted. */
function linesOfWriter(rows: readonly Row[]): Row[] {
  const { sections } = sectionsOf(rows);
  const reach = sections.filter((one) => one.rows.some(({ items }) => items.some(isFact)));
  const [here = []] = [reach, sections]
    .flatMap((some) => [some.filter(({ isQuoted }) => !isQuoted), some])
    .filter((some) => some.length);
  const lines = new Set(here.flatMap((section) => section.rows.map(({ line }) => line)));
  return rows.filter(({ line, items }) => items.length && lines.has(line));
}

// ---- and what becomes of it

/**
 * 佐藤　松月堂: somebody of a shop, as long as the text names no other firm.
 * 服部 故里庵 of みほん工業 is an artist. And in 珈琲店 ひなた　佐藤 the 珈琲店 is
 * nobody's department, but the shop called ひなた.
 */
function freeShops(rows: readonly Row[], read: Read) {
  const isOther = ({ kind: what }: Item) => what === 'company' || what === 'unknown';
  if (rows.some(({ items }) => items.some(isOther))) return;
  const isOpen = (item: Item | undefined, what: Item['kind']): item is Item =>
    item?.kind === what && !item.isLabelled && !item.placed;
  for (const { line, items } of rows)
    for (const item of [...items]) {
      const [, shop, more] = item.text.split(' ');
      if (!isOpen(item, 'name') || !shop || more) continue;
      const at = items.indexOf(item);
      const room = items[at - 1];
      if (isCalledLikeAShop(shop)) {
        const [pair] = pairsIn(line, item.first, item.last, read);
        if (pair) items.splice(at, 1, ...pair);
      } else if (isOpen(room, 'dept') && isHalfAFirm(item.text)) {
        const pairs = pairsIn(line, room.first, item.last, read);
        const isShop = pairs.some(([firm, who]) => isFirm(firm) && names.isFamily(who.text));
        if (isShop) items.splice(at - 1, 2, { ...asOne(line, room, item), kind: 'company' });
      }
    }
}

function spotsIn(rows: readonly Row[], read: Read): Spot[] {
  // いつもお世話になっております below 佐藤部長: he is the one it is for
  const isAnswer = (row?: Row) => !!row?.items.every(({ isProse }) => isProse);
  return [
    ...rows.flatMap((row, i) => (isAnswer(rows[i + 1]) ? [] : ranksIn(row, rows[i - 1]))),
    ...rows.flatMap((row) => firmsIn(row, read)),
  ];
}

const isFull = ({ person }: Way): boolean => / /.test(person.text);
const isBehind = ({ rest, person }: Way): boolean => rest.first < person.first;
/**
 * 株式会社 青葉 | ソレイユ 佐藤, 平野 青葉 | 精密 株式会社: the word next to the firm may as
 * well be a part of it. 佐藤 健一 and マイケル 佐藤 are somebody's from end to end.
 */
function isLoose(way: Way): boolean {
  const [one, two, more] = way.person.text.split(' ');
  if (!two || more) return false;
  if (isBehind(way)) return isHalfAFirm(way.person.text);
  // 石堂 渓雪 | 株式会社 みほん: no word of its name stands in front of the form
  return !way.isClosed && names.isFamily(one) && !names.isGiven(two);
}
/**
 * The ways that stand to choice: the best one, or both in 青葉 株式会社 高木, where
 * either can be the firm, and in 株式会社 青葉 ソレイユ 佐藤, where ソレイユ can belong
 * to either.
 */
function choiceOf(ways: readonly Way[]): Way[] {
  const isWhole = (way: Way) => isFull(way) && !isLoose(way);
  const inOrder = [...ways].sort(
    (a, b) =>
      Number(!!a.isTorn) - Number(!!b.isTorn) ||
      VERDICTS.indexOf(a.verdict) - VERDICTS.indexOf(b.verdict) ||
      Number(!!a.isBare) - Number(!!b.isBare) ||
      Number(isWhole(b)) - Number(isWhole(a)) ||
      // 株式会社 青葉 ソレイユ　佐藤: somebody begins where the gap is widest
      b.gap - a.gap ||
      Number(isFull(b)) - Number(isFull(a)) ||
      Number(isBehind(b)) - Number(isBehind(a))
  );
  const [best] = inOrder;
  const alone =
    best &&
    isBehind(best) &&
    isLoose(best) &&
    inOrder.find((way) => !isFull(way) && isBehind(way) && !way.isBare);
  if (alone && alone.verdict !== 'whole')
    // ソレイユ 千葉 is hardly anybody, and then 千葉 is the place or the person
    return alone.verdict === 'either' ? [alone] : [alone, best].sort((a, b) => b.gap - a.gap);
  if (best?.verdict !== 'apart' || !best.isClosed || isFull(best)) return inOrder.slice(0, 1);
  const other = inOrder.find(
    ({ verdict, isClosed, person, ...way }) =>
      isClosed &&
      isBehind({ ...way, verdict, person }) !== isBehind(best) &&
      // 東風谷 株式会社 青葉: no list has the one, and the other is a word as well
      (verdict === 'apart' ||
        (verdict === 'whole' && person.kind === 'name' && isAlsoAWord(best.person.text)))
  );
  // 青葉 is a word as well, so 高木 is more likely somebody
  return (other ? [best, other] : [best]).sort(
    (a, b) => Number(isAlsoAWord(a.person.text)) - Number(isAlsoAWord(b.person.text))
  );
}
/** What a question says about it. */
function doubtOf({ whole }: Spot, choice: readonly Way[], chosen: string): Doubt {
  const pieces = [...choice]
    .sort((a, b) => a.rest.first - b.rest.first)
    .map(({ rest }) => clean(rest.raw));
  const options = pieces.length > 1 ? pieces : [...pieces, whole];
  return { line: choice[0].line, whole, options, chosen };
}

/** One piece where these stand. */
function join({ row, items, whole }: Spot, line: Worded, doubt: Doubt) {
  const [{ first }, { last }] = [items[0], items[items.length - 1]];
  const run = new Run(row.line.words.slice(first, last + 1));
  row.items.splice(row.items.indexOf(items[0]), items.length, {
    ...{ kind: line, line: row.line.n, first, last, cost: 1, whole: run, doubt },
    ...{ raw: whole, text: run.text, at: run.at() },
  });
}

/**
 * Looks for somebody on the lines of the firms. `answers`: how far such a line
 * goes, for whoever was asked.
 */
export function findSomebody(
  rows: readonly Row[],
  answers: Readonly<Record<string, Extent>>,
  read: Read
) {
  const here = linesOfWriter(rows);
  freeShops(here, read);

  // what somebody said comes first, whatever else the text holds
  const answered = () =>
    spotsIn(here, read)
      .filter(({ whole }) => Object.hasOwn(answers, whole) && answers[whole].chosen !== whole)
      .flatMap((spot) => spot.ways().map((way) => ({ spot, way })))
      .find(({ spot, way }) => clean(way.rest.raw) === answers[spot.whole].chosen);
  for (let said = answered(); said; said = answered()) {
    const { spot, way } = said;
    way.rest.doubt = doubtOf(spot, choiceOf(spot.ways()), clean(way.rest.raw));
    way.rest.isMaybe = undefined;
    Object.assign(way.person, {
      ...{ kind: way.person.kind === 'latin' ? 'latin' : 'name', isLabelled: true },
      hints: { family: true, given: true },
    });
    spot.take(way);
  }

  // 佐藤 健一, on whatever line: nobody else is looked for
  const all = here.flatMap((row) => row.items.map((item) => ({ item, row })));
  const isWhole = ({ text }: Item) => / /.test(text) && !isHalfAFirm(text);
  if (all.some(({ item }) => item.kind === 'name' && isNamed(item) && isWhole(item))) return;
  const open = spotsIn(here, read).flatMap((spot) => {
    const others = all.filter(({ item }) => !spot.items.includes(item));
    const [way, other] = others.every(({ item }) => item.kind !== 'name' || !isNamed(item))
      ? choiceOf(spot.ways())
      : [];
    if (!way) return [];
    const strangers = others.filter(({ item }) => !isSaid(way.person, item));
    if (strangers.some(({ item }) => isNamed(item))) return [];
    const isRival = strangers.some(({ item, row }) => maybeSomebody(item, row));
    if (!isRival && other) return [{ spot, choice: [way, other], verdict: 'apart' as const }];
    if (!isRival) return [{ spot, choice: [way], verdict: way.verdict }];
    const isOpen = way.verdict !== 'whole' && !spot.items.some(isNamed);
    return isOpen ? [{ spot, choice: [way], verdict: 'whole' as const }] : [];
  });
  const [found] = VERDICTS.flatMap((what) => open.filter(({ verdict }) => verdict === what));
  if (!found) return;

  const { spot, choice, verdict } = found;
  const [way] = choice;
  const isThere = spot.items.some(
    (item) => isFirm(item) && item.first === way.rest.first && item.last === way.rest.last
  );
  const isAsked = choice.length > 1 || (verdict === 'either' && !isThere);
  if (isAsked) way.rest.doubt = doubtOf(spot, choice, clean(way.rest.raw));
  if (verdict !== 'whole') {
    // one question is enough, also for 東風谷 in 東風谷 株式会社 青葉
    if (isAsked) way.person.hints = { family: true };
    if (!isThere || isAsked) spot.take(way);
  } else if (!isThere) join(spot, way.line, doubtOf(spot, choice, spot.whole));
}
