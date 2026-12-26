/**
 * What stood together in the text and no longer does on the card: 株式会社みほん
 * 企画, read as a company and its department; 橋本 工房, of which only 工房 found
 * a line. No list of words knows every name, so this holds whatever the habit
 * is: where two pieces touch, went to different lines, and one of them can't say
 * by itself what it is, the person says how far the line goes.
 */
import { clean, isJapanese } from '../text';
import type { Part } from '../types';
import { GAP, Run, type Line, type Word } from './cut';
import type { Item, Kind } from './divide';
import * as kind from './kinds';
import type { Row } from './sections';

/** The lines of a card that hold words. Of two that touch, the first one here is asked about. */
const LINES = ['company', 'name', 'title', 'dept'] as const;
export type Worded = (typeof LINES)[number];
const LINE_OF: Partial<Record<Part, Worded>> = {
  ...{ company: 'company', companyEn: 'company', name: 'name', roma: 'name', yomi: 'name' },
  ...{ title: 'title', titleEn: 'title', dept: 'dept', deptEn: 'dept' },
};

/** The answer: what the line said, and what it is to say. */
export interface Extent {
  line: Worded;
  piece: string;
  chosen: string;
}
export interface Torn {
  line: Worded;
  /** What the card says, and all that stood together with it. */
  piece: string;
  whole: string;
  items: readonly Item[];
}

/** 総務, 経理, 品質保証: no firm is called like that, but 企画, デザイン, 開発 and 技術サービス are. */
const IS_OFFICE_WORK =
  /(?:営業|総務|人事|労務|経理|財務|会計|法務|知財|広報|宣伝|購買|調達|資材|事務|庶務|秘書|受付|採用|教務|学務|入試|監査|統制|保証|品質管理|生産管理|渉外|外商|窓口|売場|厨房|ホール|フロア|業務|統括|担当)$/u;
/** 通関士, 主任研究員, 作業員: whoever is called so is somebody. */
const IS_SOMEBODY = /[士師官員者長手役]$/u;
/** IT推進グループ is a part of a firm, みほんグループ is several. */
const isTeam = (word: string): boolean => {
  const [, work] = /^(.+)(?:グループ|チーム)$/u.exec(word) ?? [];
  return !!work && (kind.isPlainWork(work) || /^第[一二三四五六七八九十\d]+$/u.test(work));
};
/** 建築系, 材料系: a part of a school. */
const IS_OF_A_SCHOOL = /^\p{Script=Han}{2,}系$/u;
/** Whether a word says by itself that it is a department or a job, and no part of a name. */
export const isClearWork = (word: string): boolean =>
  kind.isOnlyWork(word) ||
  IS_OF_A_SCHOOL.test(word) ||
  (isJapanese(word) &&
    (isTeam(word) ||
      (!!kind.isDepartment(word) && IS_OFFICE_WORK.test(word)) ||
      (!!kind.isJob(word) && IS_SOMEBODY.test(word))));

/** Both names of somebody, or a reading beside the name. */
const isClearName = ({ kind: what, hints, isLabelled, text }: Item): boolean =>
  !!isLabelled ||
  what === 'kana' ||
  (!!hints?.family && (!!hints.given || isJapanese(text))) ||
  (!isJapanese(text) && !!hints?.given && / /.test(text));

/** 長胤: it may be somebody's name, says its shape, and half of it is missing. */
const isUnclearName = (item: Item): boolean => item.kind === 'name' && !isClearName(item);
const isShort = ({ text }: Item): boolean => /^[\p{Script=Han}々〆ヶぁ-ん]{1,4}$/u.test(text);

/**
 * Whether nothing more can belong to a line on this side of it: 株式会社 at the end
 * of みほん株式会社 closes the name, and so does Ltd; in front it opens one.
 */
function isClosed(item: Item, side: Side): boolean {
  const { kind: what, text } = item;
  const words = text.split(' ');
  const word = words[side === 'behind' ? words.length - 1 : 0];
  if (what !== 'company') return isJapanese(word) && (isClearWork(word) || isClearName(item));
  if (kind.isLegalForm(word) || kind.isLatinForm(word)) return true;
  const name = kind.nameOfFirm(word);
  return (
    kind.hasLegalForm(word) && (side === 'behind' ? word.startsWith(name) : word.endsWith(name))
  );
}

/** Its first word without a label in front. */
const startOf = ({ first, whole, at: [start] }: Item): number =>
  first + whole.words.findIndex(({ letters: [[from]] }) => from >= start);

type Side = 'before' | 'behind';
/** What says why it is on no card: a greeting, opening hours, a word in front of a number. */
const IS_EXPLAINED: readonly Kind[] = ['label', 'notice', 'addressee', 'former', 'ext'];

interface Around {
  /** The part of the card a piece went to. Without one it stands in the list of what is on no line. */
  partOf: (item: Item) => Part | undefined;
  isExplained: (item: Item) => boolean;
  /** Nobody knows what it is, and that is a question of its own. */
  isUnknown: (item: Item) => boolean;
}

/** Everything that came apart. */
export function tornIn(rows: readonly Row[], { partOf, isExplained, isUnknown }: Around): Torn[] {
  const lineOf = (item: Item): Worded | 'fact' | undefined => {
    const part = partOf(item);
    return part && (LINE_OF[part] ?? 'fact');
  };
  /** How many words of the piece beside it may be a part of the line, counted from there. */
  const reachInto = (item: Item, other: Item, side: Side): number => {
    const [line, place] = [lineOf(item), lineOf(other)];
    const { words } = other.whole;
    if (place === 'fact' || IS_EXPLAINED.includes(other.kind)) return 0;
    if (!place) {
      const isAnswered = isExplained(other) || kind.PRONOUNS.test(other.text);
      return isAnswered || (isClosed(item, side) && isUnknown(other)) ? 0 : words.length;
    }
    if (line === place) return partOf(item) === partOf(other) ? words.length : 0;
    const isOpen =
      line === 'company' ? !isClosed(item, side) : line === 'name' && !isClearName(item);
    if (!isOpen) return 0;
    if (place === 'name') return isClearName(other) ? 0 : words.length;
    if (!isJapanese(other.text)) return isClearWork(other.text) ? 0 : words.length;
    // デザイン 営業部: up to the first word that can be nothing else
    const inOrder = side === 'behind' ? words : [...words].reverse();
    const clear = inOrder.findIndex(({ text }) => isClearWork(text));
    return clear < 0 ? words.length : clear;
  };

  /** 株式会社みほん has a line of its own: 相座 is no second firm beside 長胤, but a family name. */
  const hasFirm = rows.some(({ items }) =>
    items.some((item) => lineOf(item) === 'company' && kind.hasForm(item.text))
  );
  const isHalf = (item: Item, other?: Item) =>
    hasFirm && isShort(item) && !!other && isShort(other) && isUnclearName(other);

  return rows.flatMap(({ line: { words }, items }) => {
    /** Nothing between them, not even a label, and no wider gap than there is inside of one of them. */
    const isBeside = (a: Item, b: Item): boolean =>
      b.first === a.last + 1 &&
      startOf(b) === b.first &&
      words[b.first].gap <=
        Math.max(
          GAP.space,
          a.whole.widest,
          b.whole.widest,
          // 相座　長胤: as many write a name
          isShort(a) && isShort(b) && [a, b].some(isUnclearName) ? GAP.wide : GAP.none
        );
    const taken = new Set<Item>();
    const found: Torn[] = [];
    for (const line of LINES)
      items.forEach((item, i) => {
        if (taken.has(item) || lineOf(item) !== line) return;
        if (line === 'company' && (isHalf(item, items[i + 1]) || isHalf(item, items[i - 1])))
          return;
        let [first, last] = [startOf(item), item.last];
        const all = [item];
        for (const side of ['behind', 'before'] as const) {
          const step = side === 'behind' ? 1 : -1;
          for (let k = i + step; items[k]; k += step) {
            const [other, near] = [items[k], items[k - step]];
            if (!(side === 'behind' ? isBeside(near, other) : isBeside(other, near))) break;
            const count = reachInto(item, other, side);
            if (count) all.push(other);
            if (count && side === 'behind') last = other.first + count - 1;
            if (count && side === 'before') first = other.last - count + 1;
            if (count < other.whole.words.length) break;
          }
        }
        const own = all.filter((one) => partOf(one) === partOf(item));
        if (own.length === all.length || all.some((one) => taken.has(one))) return;
        const said = (from: number, to: number) => clean(new Run(words.slice(from, to + 1)).raw);
        const [from, to] = [Math.min(...own.map(startOf)), Math.max(...own.map((one) => one.last))];
        for (const one of all) taken.add(one);
        found.push({ line, piece: said(from, to), whole: said(first, last), items: all });
      });
    return found;
  });
}

const solid = (text: string): string => text.replace(/\s/g, '');

/**
 * Somebody said how far a line goes: those words are one piece, and what stands
 * around them on their line is read without them.
 */
export function divideAround(
  line: Line,
  answers: Readonly<Record<string, Extent>>,
  divide: (line: Line) => Item[]
): Item[] {
  const { words } = line;
  const raw = (from: number, to: number) => solid(new Run(words.slice(from, to + 1)).raw);
  for (const [whole, { line: where, chosen }] of Object.entries(answers)) {
    if (whole !== chosen) continue;
    for (const [first] of words.entries()) {
      const last = words.findIndex((_, i) => i >= first && raw(first, i) === solid(whole));
      if (last < 0) continue;
      const part = (some: readonly Word[], from: number) =>
        some.length
          ? shifted(divideAround({ ...line, words: [...some] }, answers, divide), from)
          : [];
      const run = new Run(words.slice(first, last + 1));
      const isLatin = where === 'name' && !isJapanese(run.text);
      return [
        ...part(words.slice(0, first), 0),
        {
          ...{ kind: isLatin ? 'latin' : where, line: line.n, first, last, whole: run },
          ...{ raw: run.raw, text: run.text, at: run.at(), cost: 1, placed: 'chosen' },
          ...(where === 'name' && { isLabelled: true, hints: { family: true, given: true } }),
        },
        ...part(words.slice(last + 1), last + 1),
      ];
    }
  }
  return divide(line);
}
/** The things of a part of a line, by their place on all of it. */
export const shifted = (items: readonly Item[], by: number): Item[] =>
  items.map((item) => ({
    ...item,
    ...{ first: item.first + by, last: item.last + by },
    ...(item.apart && { apart: shifted(item.apart, by) }),
  }));
