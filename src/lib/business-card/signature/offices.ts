/**
 * Several offices of one company. London: +44 20 …, New York: +1 212 …, and
 * one address in London: the number of the same town belongs to it, and never
 * the one of the other town.
 */
import { isInArea, isSameArea } from '../lines/areas';
import { countryOf } from '../lines/countries';
import { isJapanese } from '../text';
import type { Item } from './divide';
import * as kind from './kinds';

export interface Place {
  /** 本社, 大阪支店: what stands in front of the address. */
  site?: Item;
  /** The parts of the address in Japanese, and in Latin letters. */
  japanese: Item[];
  latin: Item[];
  /** Phone and fax numbers, and a mail address if every place has its own. */
  numbers: Item[];
  /** 登記上の住所：…, Registered office: …: nobody works there. */
  isOnPaper?: true;
}

export const isEmpty = ({ japanese, latin }: Place): boolean => !japanese.length && !latin.length;
/** Nothing but a number, with or without the name of the office. */
export const isBare = (place: Place): boolean => isEmpty(place) && place.numbers.length > 0;

const wordsOf = ({ japanese, latin }: Place): string =>
  [...japanese, ...latin].map(({ text }) => text).join(' ');

export const isPaper = (label: string): boolean =>
  /^登記|\b(?:registered|regd?\.?|legale|fiscale?)\b/i.test(label);
/** An office on paper only counts when there is no other. */
export function toChoose(places: readonly Place[]): readonly Place[] {
  const real = places.filter(({ isOnPaper }) => !isOnPaper);
  return real.length ? real : places;
}

/** Whether a number can be at an address, by its country or its area. */
function isThere({ text, phone }: Item, address: string): boolean | undefined {
  const country = /\+/.test(text) ? phone!.number?.country : undefined;
  if (!country || country === 'JP') return isInArea(text, address);
  const where = countryOf(address);
  return where ? where === country : undefined;
}
/** 本社：045-000-0000 below an address in Tokyo is the number of another office. */
export const isFarFrom = (number: Item, place: Place): boolean =>
  isThere(number, wordsOf(place)) === false;
/** 本社：東京都…　大阪支店：大阪府…, and below them 03-0000-0000: the number of the first one. */
export const isNearTo = (number: Item, place: Place): boolean =>
  !isEmpty(place) && isThere(number, wordsOf(place)) === true;

/** How well an office without an address goes with an address. Below 0: it is somewhere else. */
function fits({ site, numbers }: Place, address: Place): number {
  const where = wordsOf(address);
  const town = site?.text.replace(/\b(?:head|main|office|branch|studio|hq)\b/gi, '').trim() ?? '';
  const isTheSame = isJapanese(town)
    ? isSameArea(town, where)
    : kind.isArea(town) && where.toLowerCase().includes(town.toLowerCase());
  const isNear = isThere(numbers[0], where);
  // Milano: +39 02 …, and Via Mihon 0, Milan: only the names differ
  const isElsewhere = isNear === false || (isTheSame === false && isJapanese(town));
  return isElsewhere ? -1 : (isTheSame ? 3 : 0) + (isNear ? 1 : 0);
}

/** Gives every address without a number the one of its town. What fits nowhere stays a place of its own. */
export function giveNumbers(places: readonly Place[]): Place[] {
  const taken = new Set<Place>();
  for (const place of places) {
    if (isEmpty(place) || place.numbers.length) continue;
    const ranked = places
      .filter((one) => isBare(one) && !taken.has(one))
      .map((one) => ({ one, points: fits(one, place) }))
      .sort((a, b) => b.points - a.points);
    const [best, next] = ranked;
    const isOnly = places.length === 2 && best?.points === 0;
    if (!best || !(isOnly || (best.points > 0 && best.points > (next?.points ?? 0)))) continue;
    place.numbers.push(...best.one.numbers);
    place.site ??= best.one.site;
    taken.add(best.one);
  }
  return places.filter((place) => !taken.has(place));
}
