/** The seal of the shape 印. It shows the name, as long as nobody writes something else on it. */
import { clusters, isJapanese, slim } from '../text';
import type { Name } from './name';
import type { Understood } from './types';

export interface Seal extends Understood {
  /** It comes from the name, and changes with it. */
  isOfName?: true;
}

/** There is room for six characters. */
export const MOST_ON_A_SEAL = 6;

/** What somebody wrote on it. It is the same on both sides of the card. */
export function readSeal(typed: string): Seal {
  const front = slim(typed).replace(/ /g, '');
  return { typed, front, back: front };
}

const initialOf = (word: string): string =>
  clusters((/\p{L}\p{M}*/u.exec(word)?.[0] ?? word).toUpperCase())[0] ?? '';

/** 佐藤 for 佐藤 健一, MF for María José Fernández. All of a name that has no space, or how it begins. */
export function sealOf({ words }: Name): Seal {
  const [first = '', ...others] = words;
  const isWhole = isJapanese(first) && clusters(first).length <= MOST_ON_A_SEAL;
  const last = isJapanese(words.join('')) ? [] : others.slice(-1);
  const seal = isWhole ? first : [first, ...last].map(initialOf).join('');
  return { ...readSeal(seal), isOfName: true };
}
