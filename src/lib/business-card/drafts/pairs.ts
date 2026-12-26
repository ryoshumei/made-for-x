/**
 * The two sides of a card say the same in two languages. What somebody pastes
 * goes together; when they then change one of the two, the other may be out of
 * date, and only they can tell. So the last pair that went together is
 * remembered, and a half that stayed behind becomes a question.
 */
import { inEnglish, nameInEnglish } from '../english';
import { heardIn, isSaid } from '../signature/names';
import { clean, fold, isJapanese } from '../text';
import type { Field, Part, Person, Side } from '../types';
import { fieldOf } from './state';

/** Two parts that go together, the first one written first. */
const PAIRS = {
  company: ['company', 'companyEn'],
  dept: ['dept', 'deptEn'],
  title: ['title', 'titleEn'],
  name: ['name', 'roma'],
  /** How the name is read. A better reading is no new name, so only this half can be out of date. */
  reading: ['name', 'yomi'],
  spelling: ['yomi', 'roma'],
  addr: ['addr', 'addrEn'],
} as const satisfies Record<string, readonly [Part, Part]>;
type Pair = keyof typeof PAIRS;
const ALL = Object.keys(PAIRS) as Pair[];
const isEnglish = (part: Part): boolean => /En$|^roma$/.test(part);

export type Agreed = Partial<
  Record<Pair, { said: readonly [string, string]; /** Still being typed. */ typing?: 0 | 1 }>
>;

const halvesOf = (person: Person, pair: Pair): [string, string] | undefined => {
  const [first, second] = PAIRS[pair].map((part) => person[part]);
  return first && second ? [first, second] : undefined;
};

// ---- when is a text another one?

/** The letters and digits: spaces, signs and capitals are no other text. */
const lettersOf = (text: string): string =>
  fold(clean(text))
    .toLowerCase()
    .replace(/\(株\)/g, '株式会社')
    .replace(/\(有\)/g, '有限会社')
    .replace(/\(同\)/g, '合同会社')
    .replace(/[^\p{L}\p{M}\p{N} ]/gu, '')
    .replace(/ /g, '');
const wordsOf = (text: string): string[] =>
  (
    fold(clean(text))
      .toLowerCase()
      .match(/[\p{L}\p{M}]+/gu) ?? []
  ).sort();

/** What an address says before its first number: the place itself. */
const placeOf = (address: string): string =>
  fold(address)
    .replace(/^〒? ?\d{3}-?\d{4}/, '')
    .replace(/(?:\d|[一二三四五六七八九十]+(?=丁目|番|条)).*/, '')
    .replace(/ /g, '');

function isOther(part: Part, before: string, now: string): boolean {
  if (before === now) return false;
  if (part === 'addr' && isJapanese(before + now)) return placeOf(before) !== placeOf(now);
  // a floor or a building more is no other place, but Dogenzaka instead of Jinnan is one
  if (part === 'addr' || part === 'addrEn')
    return wordsOf(before).some((word) => !wordsOf(now).includes(word));
  // Sato Kenichi is Kenichi Sato
  if (!isJapanese(before + now)) return wordsOf(before).join() !== wordsOf(now).join();
  return lettersOf(before) !== lettersOf(now);
}

/** What the two say by themselves, whoever changed what: 志穂 is Shiho, too. */
function goTogether(pair: Pair, first: string, second: string): boolean {
  switch (pair) {
    case 'name':
    case 'reading':
      return isSaid(first, second) ?? heardIn(first, second).points === 2;
    case 'spelling':
      return isSaid(first, second) === true;
    case 'dept':
    case 'title':
      return lettersOf(inEnglish(first) ?? '') === lettersOf(second);
    default:
      return false;
  }
}

/** Somebody else's name written over the English made from the reading: Taro Yamakawa for Shiho Miura. */
function nameBefore({ name = '', yomi }: Person, roma: string): string | undefined {
  const guess = nameInEnglish(name, yomi);
  if (!guess || (yomi && isSaid(yomi, roma))) return undefined;
  return wordsOf(guess).some((word) => wordsOf(roma).includes(word)) ? undefined : guess;
}

// ---- what is out of date

/** The parts that still say what they did before their other half was changed. */
export function outOfDate(person: Person, agreed: Agreed): Part[] {
  const parts = ALL.flatMap((pair): Part[] => {
    const [now, before] = [halvesOf(person, pair), agreed[pair]?.said];
    if (!now || !before) return [];
    const [first, second] = PAIRS[pair];
    // Japanese in the English line: that is asked first, and may be all there is to say
    if (isEnglish(second) && isJapanese(now[1])) return [];
    const [a, b] = [isOther(first, before[0], now[0]), isOther(second, before[1], now[1])];
    if (a === b || goTogether(pair, ...now)) return [];
    if (a) return [second];
    return pair === 'reading' || pair === 'spelling' ? [] : [first];
  });
  return [...new Set(parts)];
}

/**
 * What goes together after a change. Two halves that were both changed do, and
 * so does a half that is being typed for the first time, letter by letter.
 */
export function agree(agreed: Agreed, before: Person, now: Person, isTyped: boolean): Agreed {
  // a space, or a word that is on no line yet
  if (JSON.stringify(before) === JSON.stringify(now)) return agreed;
  const next = { ...agreed };
  for (const pair of ALL) {
    const halves = halvesOf(now, pair);
    if (!halves) continue;
    const [first, second] = PAIRS[pair];
    const [a, b] = [before[first] !== now[first], before[second] !== now[second]];
    const known = agreed[pair];
    const typed = isTyped && a !== b ? { typing: a ? (0 as const) : (1 as const) } : {};
    if (!known) {
      const isAlone = !before[first] && !before[second];
      const other = !isTyped && pair === 'name' && nameBefore(now, halves[1]);
      next[pair] = { said: other ? [halves[0], other] : halves, ...(!isAlone && typed) };
      continue;
    }
    const { said, typing } = known;
    const isNew =
      (typing !== undefined && typing === typed.typing) ||
      (isOther(first, said[0], halves[0]) && isOther(second, said[1], halves[1])) ||
      goTogether(pair, ...halves);
    next[pair] = isNew ? { said: halves, ...typed } : { said };
  }
  return next;
}

/** The person says that this line is right as it is: it goes with the other side again. */
export function agreeOn(agreed: Agreed, person: Person, side: Side, field: Field): Agreed {
  const next = { ...agreed };
  for (const pair of ALL) {
    const [halves, parts] = [halvesOf(person, pair), PAIRS[pair] as readonly Part[]];
    const isHere = side === 'front' ? parts.includes(field) : fieldOf(parts[1]) === field;
    if (halves && isHere) next[pair] = { said: halves };
  }
  return next;
}
