/**
 * Which slice of a font holds which character. Shared by the build script,
 * which cuts the slices, and the browser, which asks for them, so the two can
 * never disagree.
 *
 * Kanji and kana: 64 characters to a slice. The ones most likely on a card
 * come first, in the order kept in scripts/card-font-order.txt; the rest
 * follow by code point. Letters: one slice for western European languages, one
 * for Latin with every other accent (Vietnamese, Polish), one for Greek,
 * Cyrillic and the rest.
 *
 * No font has all of these letters. Where it has only a few of a slice, they go
 * into one file with its neighbours: this site's server sees which files are
 * asked for, and no file may tell which letter it was asked for.
 */

export const SLICE_SIZE = 64;
/** No file holds fewer different letters than this. */
export const LEAST = 32;

export interface SliceIndex {
  /** Changes with the fonts or the format; part of every slice's address. */
  version: string;
  /** Characters of the first slices, most common first. */
  order: string;
  /** First and last code point of each later slice, alternating. */
  ranges: number[];
  /**
   * Per font family, one sign for each slice: `0`, it has nothing there; `1`, a
   * file with the slice's number begins here; `<`, it is in the file before.
   */
  has: Record<string, string>;
}

/** The number of the file a family keeps this slice in, or null when it has nothing there. */
export const fileOf = (has: string, slice: number): number | null =>
  (has[slice] ?? '0') === '0' ? null : has.lastIndexOf('1', slice);

/** Which slices share a file, by how many different letters a family has in each. */
export function filesFor(letters: readonly number[]): string {
  const signs: string[] = letters.map((count) => (count ? '1' : '0'));
  let held = LEAST;
  letters.forEach((count, slice) => {
    if (!count) return;
    if (held < LEAST) signs[slice] = '<';
    held = count + (held < LEAST ? held : 0);
  });
  // the last file may still be short of letters: it joins the one before
  const last = signs.lastIndexOf('1');
  if (held < LEAST && signs.indexOf('1') < last) signs[last] = '<';
  return signs.join('');
}

/** What one file holds. */
export interface SliceData {
  /**
   * Outline by character. A variant form is stored under the character plus
   * its selector, an upright form for vertical text under the character plus `|`.
   */
  glyphs: Record<string, string>;
  /** Characters whose variant selector asks for the normal form, each with its selector. */
  same?: string;
  /** Kerning: left letters, each in one row only, then right letters by distance in font units. */
  kern?: [string, Record<string, string>][];
}

export type SliceFinder = (cluster: string) => number | null;

/** Slice number for a kanji, kana or symbol; null when no font of ours can have it. */
export function cjkSliceFinder(index: Pick<SliceIndex, 'order' | 'ranges'>): SliceFinder {
  const order = [...index.order];
  const place = new Map(order.map((c, i) => [c.codePointAt(0)!, Math.floor(i / SLICE_SIZE)]));
  const first = Math.ceil(order.length / SLICE_SIZE);
  const { ranges } = index;
  return (cluster) => {
    const cp = cluster.codePointAt(0)!;
    const early = place.get(cp);
    if (early !== undefined) return early;
    let lo = 0;
    let hi = ranges.length / 2 - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (cp < ranges[mid * 2]) hi = mid - 1;
      else if (cp > ranges[mid * 2 + 1]) lo = mid + 1;
      else return first + mid;
    }
    return null;
  };
}

export const LATIN_SLICES = 3;

export function latinSlice(cluster: string): number {
  const cp = cluster.codePointAt(0)!;
  if (cp < 0x100 || (cp >= 0x2010 && cp <= 0x2044) || cp === 0x20ac || cp === 0x2122) return 0;
  return cp < 0x370 || (cp >= 0x1e00 && cp < 0x1f00) ? 1 : 2;
}
