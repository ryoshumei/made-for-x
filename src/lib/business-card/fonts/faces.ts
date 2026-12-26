/**
 * The type the cards are set in, all open fonts (SIL OFL 1.1). The first of
 * each chain is the one the style was drawn with; the others only step in when
 * it lacks a character, and then for the whole line.
 */

export type FaceId =
  | 'albert-400'
  | 'albert-500'
  | 'albert-800'
  | 'manrope-400'
  | 'manrope-500'
  | 'manrope-800'
  | 'garamond-500'
  | 'garamond-600'
  | 'zen-400'
  | 'zen-500'
  | 'zen-700'
  | 'zen-900'
  | 'sans-jp-400'
  | 'sans-jp-500'
  | 'sans-jp-700'
  | 'sans-jp-900'
  | 'sans-sc-400'
  | 'sans-sc-500'
  | 'sans-sc-700'
  | 'sans-sc-900'
  | 'shippori-600'
  | 'serif-jp-500'
  | 'serif-sc-500'
  | 'udmincho-700';

export type Role = 'text' | 'medium' | 'bold' | 'black' | 'mincho' | 'roman' | 'seal';

export interface Chain {
  /** Letters, digits and their punctuation. */
  latin: readonly FaceId[];
  /** Kanji, kana, hanzi and full-width punctuation. */
  cjk: readonly FaceId[];
}

const mincho = ['shippori-600', 'serif-jp-500', 'serif-sc-500'] as const;

/**
 * A pair of faces per job. The Japanese fallback is Noto (JP first, because it
 * holds the variant forms of names; then SC for simplified characters), in the
 * weight whose strokes come closest to the face it stands in for.
 */
export const CHAINS: Record<Role, Chain> = {
  text: {
    latin: ['albert-400', 'manrope-400'],
    cjk: ['zen-400', 'sans-jp-400', 'sans-sc-400'],
  },
  medium: {
    latin: ['albert-500', 'manrope-500'],
    cjk: ['zen-500', 'sans-jp-500', 'sans-sc-500'],
  },
  bold: {
    latin: ['albert-800', 'manrope-800'],
    cjk: ['zen-700', 'sans-jp-700', 'sans-sc-700'],
  },
  black: {
    latin: ['albert-800', 'manrope-800'],
    cjk: ['zen-900', 'sans-jp-900', 'sans-sc-900'],
  },
  mincho: { latin: ['garamond-600'], cjk: mincho },
  roman: { latin: ['garamond-500'], cjk: mincho },
  // white on colour: at the size of a seal nearly no stroke of these is too thin (see fine.ts)
  seal: {
    latin: ['garamond-600'],
    cjk: ['udmincho-700', 'sans-jp-700', 'sans-sc-700'],
  },
};

export const FACES = [
  ...new Set(Object.values(CHAINS).flatMap((c) => [...c.latin, ...c.cjk])),
] as FaceId[];

/** Faces that carry upright forms, because a card sets them top to bottom. */
export const VERTICAL = new Set<FaceId>([...CHAINS.text.cjk, ...CHAINS.mincho.cjk]);

export const isLatinFace = (id: FaceId): boolean => /^(albert|manrope|garamond)/.test(id);

/** Font units to the em. The build script checks this against the fonts. */
export const emOf = (id: FaceId): number =>
  id.startsWith('manrope') ? 2000 : id.startsWith('udmincho') ? 2048 : 1000;

/**
 * The square a kanji sits in, in em from the baseline. The same in every
 * Japanese and Chinese face here; also checked by the build.
 */
export const EM_BOX = { top: 0.88, bottom: -0.12 } as const;

/** Family without the weight: what is or isn't in a font does not depend on its weight. */
export const familyOf = (id: FaceId): string => id.replace(/-\d+$/, '');
