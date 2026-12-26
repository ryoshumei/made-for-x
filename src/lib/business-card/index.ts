/**
 * Business cards that a print shop accepts.
 *
 *   const fonts = await Fonts.open();
 *   const card = await makeCard(person, { style: 'yohaku', side: 'front' }, fonts);
 *   cardSvg(card);              // for the screen
 *   await cardPdf([card, back]) // for the shop, drawn from the same outlines
 *
 * `./draft` holds what a person pasted and corrected, and turns it into a person.
 * It brings the reader of signatures with its long lists, so a page can load it
 * by itself; what can be said without reading is in `./drafts/state`.
 */
export { facesOf, lettersFor, makeCard, stylesFor, type CardOptions } from './layout';
export { SAFE } from './layout/sheet';
export { FIELDS, wordsOf, type Question, type Wording } from './layout/words';
export { differences } from './proof';
export { textOn } from './proofs/lines';
export { understand, type Ask, type Lines } from './lines';
export { callingCode, countriesWithPhones } from './lines/phone';
export { MOST_ON_A_SEAL } from './lines/seal';
export { textOf } from './text';
export { LONGEST_TEXT, shorten } from './signature/shorten';
export type { Choice, Piece, What } from './signature';
export { QR_SIZE, qrText } from './qr';
export { Fonts, fromSite, type FontSource } from './fonts/store';
export type { FaceId } from './fonts/faces';
export { PostalCodes, postalFromSite, type PostalSource } from './postal/store';
export type { PostalSlice } from './postal/slices';
export { LoadError } from './load';
export { cardSvg, type SvgOptions } from './svg';
export { BLEED, cardPdf } from './pdf';
export { INKS, OWN_INK, type InkId } from './inks';
export type * from './types';
