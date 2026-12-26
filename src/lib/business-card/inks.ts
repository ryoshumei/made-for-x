import type { Ink, StyleId } from './types';

export type InkId = 'sumi' | 'ai' | 'shu' | 'matsu' | 'fuji' | 'yama';

/**
 * Chosen as ink first: no part between 1 and 9 % (too light to print evenly),
 * at most 235 % in total, and no more inks than the colour needs, because small
 * type gets a coloured edge where they don't quite line up. The screen value is
 * what those inks come to in the Japan Color 2011 coated profile, relative to
 * the paper's white and with black point compensation.
 */
export const INKS: Record<InkId, Ink> = {
  sumi: { cmyk: [0, 0, 0, 1], rgb: '#211a13' },
  ai: { cmyk: [1, 0.75, 0.1, 0.4], rgb: '#00376f' },
  shu: { cmyk: [0.15, 0.9, 0.95, 0], rgb: '#ce3b25' },
  matsu: { cmyk: [0.8, 0.35, 0.7, 0.5], rgb: '#205646' },
  fuji: { cmyk: [0.7, 0.75, 0.15, 0], rgb: '#675590' },
  yama: { cmyk: [0, 0.35, 1, 0], rgb: '#fab500' },
};

export const BLACK = INKS.sumi;
/** Small labels: TEL, FAX. */
export const GREY: Ink = { cmyk: [0, 0, 0, 0.75], rgb: '#6f6f70' };
export const WHITE: Ink = { cmyk: [0, 0, 0, 0], rgb: '#ffffff' };

/** Too light for type on white, or for white type on it: black does both jobs. */
export const isPale = (ink: Ink): boolean => ink === INKS.yama;

/** The colour each style wears unless the person picks another. */
export const OWN_INK: Record<StyleId, InkId> = {
  yohaku: 'sumi',
  tate: 'ai',
  dai: 'shu',
  men: 'matsu',
  in: 'shu',
  kado: 'fuji',
};
