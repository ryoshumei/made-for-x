/** Names: which part is the family name, and what they are in English. */
import { nameInEnglish } from '../english';
import { isJapanese, slim } from '../text';
import { calledBy } from './titles';
import type { Understood } from './types';

export interface Name extends Understood {
  /** Its words, without Dr. and PhD. A family name that ends without a space is one of them. */
  words: string[];
}

/** `known`: the family name in a name without a space, if a list has it. */
export function readName(typed: string, inLatin?: string, reading?: string, known?: string): Name {
  const front = slim(typed);
  const isOne = !!known && front.startsWith(known) && !/[ ・]/.test(front);
  const words = isOne ? [known, front.slice(known.length)] : front.split(/[ ・]/);
  return {
    ...{ typed, front, ...inEnglish(front, inLatin, reading) },
    words: calledBy(words.filter(Boolean)),
    // without a space nothing says where the family name ends
    ...(!isOne && /^(?:\p{Script=Han}\p{M}*){3,}$/u.test(front) && { ask: 'family' as const }),
  };
}

function inEnglish(name: string, inLatin?: string, reading?: string) {
  if (inLatin) return { back: inLatin };
  if (!isJapanese(name)) return { back: name };
  const guess = nameInEnglish(name, reading || undefined);
  return guess ? { back: guess, guessed: true as const } : {};
}
