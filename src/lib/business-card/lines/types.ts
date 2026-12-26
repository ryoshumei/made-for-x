import type { Side } from '../types';

/** What to ask the person about a line that could not be understood and stays as typed. */
export type Ask =
  /** Not a phone number, or one with a digit too many or too few. */
  | 'phone'
  /** A phone number that begins with neither 0 nor +: from which area or country? */
  | 'area'
  /** A phone number without a +, and nothing says which country it is in, or two things disagree. */
  | 'country'
  | 'mail'
  | 'link'
  /** Not a postcode of the country the address is in. */
  | 'postcode'
  /** The address brings another postcode than the one typed beside it. */
  | 'postcodes'
  /** The postcode is another place's, or not in Japan Post's list. */
  | 'place'
  /** The person's own English address names other numbers or another town than the Japanese one. */
  | 'addresses'
  /** A name in kanji without a space: where does the family name end? */
  | 'family'
  /** The other side of the card was changed, and this one still says what it did. */
  | 'changed'
  /** The automatic English of the address lacks a part of it, most often the building's name. */
  | 'left'
  /** Somebody wrote this line of the English side in Japanese. */
  | 'japanese';

/** Where the value stands in a piece of a longer text that is a label and its value, or only a value. */
export interface Found {
  from: number;
  to: number;
  isLabelled: boolean;
}

/**
 * One line, understood once at the entrance: what was typed, its parts, and
 * what each side of the card says. Nothing behind the entrance looks at the
 * typed text again, except the last comparison before a card counts as ready.
 */
export interface Understood {
  /** The text as typed, tidied. */
  typed: string;
  /** What the Japanese side says. Empty when only the English side has this line. */
  front: string;
  /** What the English side says. Missing when nobody has said it in English yet. */
  back?: string;
  /** The English was made here: ask the person to check it. */
  guessed?: true;
  /** It stays as typed, and this has to be asked. */
  ask?: Ask;
  /** For `country`: those it can be, as two letters, the likeliest first. */
  choices?: string[];
  /** This side still says what it did before the other one was changed. */
  old?: Side;
}
