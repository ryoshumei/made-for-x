/**
 * 株式会社 MIHON PAPER DESIGN, TOKYO MIHON 株式会社, 東京 みほん 株式会社: a legal
 * form says where a name begins or ends, and what stands on that side of it is
 * the name, whatever else its words can mean. DESIGN is a department, PARTNERS
 * a title and TOKYO a place, but not here. Only what can be nothing else ends
 * it: 営業部, Sales Manager, somebody's whole name.
 */
import { isJapanese } from '../text';
import { GAP, type Word } from './cut';
import * as kind from './kinds';
import * as names from './names';

/** （株）: the brackets say what the letter in them is. */
export const isForm = (words: readonly Word[], i: number): boolean =>
  kind.isLegalForm(words[i].text) ||
  (words[i - 1]?.text === '(' && kind.isLegalForm(`(${words[i].text})`));

/** 営業部, 代表取締役: nothing but work. 白浜酒造店 is a shop, or a firm's name. */
const isWork = ({ text }: Word): boolean => kind.isOnlyWork(text) && kind.isSite(text) !== 'named';
/** 佐藤 健一, from the first of the two. */
const isSomebody = (family?: Word, given?: Word): boolean =>
  !!family && !!given && names.isFamily(family.text) && names.isGiven(given.text);
/**
 * 株式会社　みほん, みほん酒店   （株）: nobody is called only 株式会社. A form belongs to
 * the name it stands nearest to, however wide the gap is, and in みほん　株式会社 営業部
 * to the one of the two that can be a name. These are the words that go on with
 * the word in front of them.
 */
export function bondsIn(words: readonly Word[]): Set<number> {
  const bonds = new Set<number>();
  words.forEach(({ text }, i) => {
    const isAlone = kind.isLegalForm(text);
    if (!isAlone && !(isForm(words, i) && words[i + 1]?.text === ')')) return;
    const [first, last] = isAlone ? [i, i] : [i - 1, i + 1];
    const sides = [
      { at: first, name: words[first - 1], isElse: isSomebody(words[first - 2], words[first - 1]) },
      { at: last + 1, name: words[last + 1], isElse: isSomebody(words[last + 1], words[last + 2]) },
    ].filter(({ name }) => name?.isWord && !kind.isLegalForm(name.text));
    const [near, other] = sides
      .map(({ at, name, isElse }) => ({ at, gap: words[at].gap, isElse: isElse || isWork(name) }))
      .sort((a, b) => a.gap - b.gap);
    if (!near || (!other && kind.isJob(words[near.at].text) === 'sure')) return;
    if (other && near.isElse !== other.isElse) bonds.add(near.isElse ? other.at : near.at);
    else if (!other || near.gap < other.gap) bonds.add(near.at);
  });
  return bonds;
}
/** The same words, with a gap between a form and its name that a name can have. */
export function withFirms(words: readonly Word[]): Word[] {
  const bonds = bondsIn(words);
  return words.map((word, i) =>
    bonds.has(i) && word.gap > GAP.wide ? { ...word, gap: GAP.wide } : word
  );
}

const isWhatItIs = (word: string): boolean =>
  [kind.isKindOfShop, kind.isUsual, kind.isBusiness].some((is) => is(word));
/** 製作所, 商会, 製菓: what a firm is, and nobody's given name. 米 is one. */
export const isOnlyWhatItIs = (word: string): boolean =>
  [...word].length > 1 &&
  isWhatItIs(word) &&
  !names.isGiven(word) &&
  (kind.isKindOfShop(word) || (kind.isCompany(word) === 'maybe' && !names.isFamily(word)));
/** 松月堂 is what a shop is called. 石庵 is what an artist is, and 辻堂 a family. */
export const isCalledLikeAShop = (word: string): boolean =>
  [...word].length > 2 &&
  kind.isCompany(word) === 'maybe' &&
  !isWhatItIs(word) &&
  !names.isFamily(word) &&
  !names.isGiven(word);

/** On which side of the form its name stands, and the words of it. */
interface Firm {
  side: 'behind' | 'before';
  name: { text: string; gap: number }[];
}

/** ホールディングス, グループ, システムズ: a name ends with it, and no department is called so. */
const isEndOfName = (words: readonly string[]): boolean =>
  kind.isBusiness(words[words.length - 1]) &&
  !words.some((_, i) => kind.isDepartment(words.slice(i).join('')) === 'sure');

/** What stands beside some words on their line. */
interface Around {
  before?: Word;
  behind?: Word;
}

function firmIn(words: readonly Word[]): Firm | undefined {
  const parts = words.flatMap((word, i) =>
    word.isWord
      ? [{ ...word, isForm: isForm(words, i), hasForm: kind.hasLegalForm(word.text) }]
      : []
  );
  const formed = parts.filter((part) => part.isForm || part.hasForm);
  const at = parts.indexOf(formed[0]);
  if (formed.length !== 1 || parts.length < 3 - Number(formed[0].hasForm)) return undefined;
  const isFirst = at === 0;
  if (!isFirst && at < parts.length - 1) return undefined;
  if (formed[0].isForm)
    return isFirst
      ? { side: 'behind', name: parts.slice(1) }
      : { side: 'before', name: parts.slice(0, -1) };
  // 株式会社MIHON PAPER, 株式会社ミライ ホールディングス: the name goes on; 株式会社みほん and みほん株式会社 are whole
  const { text } = formed[0];
  const bare = kind.nameOfFirm(text);
  const others = parts.filter((part) => !part.hasForm).map((part) => part.text);
  // 株式会社東京 みほん, 東京 みほん株式会社: nobody is called only Tokyo
  const isWork = (word: string) => !!kind.isDepartment(word) || !!kind.isJob(word);
  const isPlace = (word: string) =>
    kind.isArea(word) && (!names.isFamily(word) || !others.some(isWork));
  const isHalf = isFirst
    ? isPlace(bare) || isEndOfName(others)
    : others.every(isPlace) || kind.isHalfAName(text);
  const goesOn = !isJapanese(bare) || isHalf;
  if (!goesOn || (isFirst ? !text.endsWith(bare) : !text.startsWith(bare))) return undefined;
  const name = parts.map((part) => (part.hasForm ? { ...part, text: bare } : part));
  return { side: isFirst ? 'behind' : 'before', name };
}

/** Taro Sato in 株式会社Mihon Taro Sato: somebody at the open end, and a word that is left for the firm. */
function endsInSomebody(name: readonly string[], side: Firm['side']): boolean {
  const [pair, left] =
    side === 'behind' ? [name.slice(-2), name.slice(0, -2)] : [name.slice(0, 2), name.slice(2)];
  // MIHON PAPER FOODS, CREATIVE HOUSE SAMPLE: nobody has a firm that is called only FOODS
  if (left.every(kind.isCommon)) return false;
  if (pair.some((one) => kind.isCommon(one) || kind.isArea(one))) return false;
  if (pair.every(names.isRomaji)) return pair.some(names.isGivenInLatin);
  const isWritten = pair.every((one) => /^\p{Lu}\p{Ll}/u.test(one));
  return isWritten && names.isGivenInLatin(pair[0]) && !names.isAlsoAWord(pair[0]);
}

/**
 * Whether all of these words are one firm. Undefined when its form does not
 * say so: 株式会社みほん 企画 is a firm and its department, or all of it the name.
 */
export function isOneFirm(words: readonly Word[], around: Around): boolean | undefined {
  const firm = firmIn(words);
  // 株式会社 みほん 法務・知財部: it ends in the middle of something
  const isCut = !!around.behind && !around.behind.gap && /^[・･]$/.test(around.behind.text);
  if (!firm || isCut) return undefined;
  const { side } = firm;
  const name = firm.name.map(({ text }) => text);
  // the space between the form and the name may be a wide one, but none inside of the name
  const isApart = firm.name.some(({ gap }, i) => i > 0 && gap >= GAP.wide);
  if (isApart || name.length > 6) return undefined;
  const runs = name.slice(1).map((_, i) => {
    const [front, end] = [name.slice(0, i + 1), name.slice(i + 1)];
    return (side === 'behind' ? end : front).join(' ');
  });
  // 天神 経営企画部 広報グループ: no name goes on behind a department
  const others = side === 'behind' ? name.slice(1) : name.slice(0, -1);
  if (
    runs.some(kind.isOnlyWork) ||
    others.some((word) => isJapanese(word) && kind.isOnlyWork(word))
  )
    return false;
  if (name.every((word) => !isJapanese(word))) {
    // STUDIO 54, but 株式会社Mihon 1-2-3 Jingumae goes on with an address
    const isNumbered = name.some((word, i) => /^[\d-]+$/.test(word) && i < name.length - 1);
    return isNumbered ? undefined : !endsInSomebody(name, side);
  }
  // 東京 みほん 株式会社: the form closes all of it; 株式会社 東京 みほん: nothing stands between the two
  // 株式会社 みほん 佐藤 健一, but in 株式会社 大阪 あおば there is nothing else the firm could be called
  const next = side === 'behind' ? around.before : around.behind;
  const isAll = name.length === 2 && (!next?.isWord || kind.isOnlyWork(next.text));
  const isPerson =
    !isAll &&
    name.some((word, i) => names.isFamily(word) && !!name[i + 1] && names.isGiven(name[i + 1]));
  if (isPerson || name.some((word) => names.splitsOf(word).length && word.length > 3))
    return undefined;
  if (side === 'before' || isEndOfName(name.slice(1))) return true;
  const isWork = kind.isDepartment(name[1]) || kind.isJob(name[1]);
  // 株式会社 山本 太郎, 株式会社 石川 工房
  const isOfFamily = isAll && names.isFamily(name[0]) && !isWork;
  if (isOfFamily && (names.isGiven(name[1]) || kind.isKindOfShop(name[1]))) return true;
  const isPlace = (word: string) => kind.isArea(word) && !names.isFamily(word);
  return isPlace(name[0]) && !name.slice(1).some(isPlace) ? true : undefined;
}

/** 鳥取県, 札幌市, 世田谷区, 国土交通省: whoever has offices of its own. */
const GOVERNS =
  /^(?:北海道|東京都|京都府|大阪府|[\p{Script=Han}ぁ-んァ-ヶ]{2,5}県|[\p{Script=Han}ぁ-んァ-ヶ]{1,6}[市区町村]|\p{Script=Han}{2,6}[省庁])$/u;
export const isGoverned = (word: string): boolean => GOVERNS.test(word) && !names.isFamily(word);
const AN_OFFICE =
  /(?:局|庁|支所|支庁|事務所|役所|役場|議会|委員会|警察署|警察本部|消防署|消防本部|センター|保健所|病院|館|学校|高校|大学|園|公社|機構|協会|協議会)$/u;
/** 見本県 中部総合事務所, 東京都 福祉局, 国土交通省 九州運輸局: whose office it is belongs to its name. */
export const isOfficeOfPlace = (words: readonly string[]): boolean =>
  words.length > 1 &&
  words.length < 4 &&
  words.slice(0, -1).every(isGoverned) &&
  AN_OFFICE.test(words[words.length - 1]) &&
  !isGoverned(words[words.length - 1]);
/** 横浜市 総務部: with a department right behind it, the town is who somebody works for. */
export const isEmployer = (word: string, next: Word | undefined): boolean =>
  isGoverned(word) &&
  !!next?.isWord &&
  next.gap < GAP.far &&
  /[部課室係]$/u.test(next.text) &&
  kind.isDepartment(next.text) === 'sure';
