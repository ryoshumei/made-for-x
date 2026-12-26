import qrcode from 'qrcode-generator';
import { understand, type Lines } from './lines';
import { wordsOf } from './layout/words';
import type { Field, Person, Side } from './types';

/** Side of the printed code in mm. The shop asks for 10, and 12 when it is dense. */
export const QR_SIZE = 13;
/** Blank squares the standard wants around a code. */
export const QUIET = 4;
/**
 * The smallest square to rely on, in mm. Phones read less in good light, but a
 * laser printer spreads its toner; at 13 mm this allows up to 43 squares a side.
 */
export const MIN_MODULE = 0.3;

export interface Qr {
  text: string;
  /** Squares per side. */
  modules: number;
  dark(x: number, y: number): boolean;
}

/**
 * What the code says: the website, or else a contact a phone can save. Nothing
 * when there is neither a website, nor a mail address, nor a whole phone
 * number: a name alone is no use in a code. A number goes in completely, with
 * its extension behind a pause, or not at all.
 *
 * The contact is a MECARD, not a vCard: it says the same in a third fewer
 * letters, so the squares print a fifth larger. iPhones and Android phones
 * read both.
 */
export function codeOf(lines: Lines, side: Side): string | undefined {
  const { url, mail, mobile, tel, name } = lines;
  if (url?.addresses.length) return url.addresses[0];
  const [phone] = [...(mobile?.numbers ?? []), ...(tel?.numbers ?? [])];
  const address = mail?.addresses[0];
  if (!phone && !address) return undefined;
  const called = side === 'back' ? (name?.back ?? name?.front) : name?.front;
  const parts = [
    // Katherine J. Morrow, PE: a comma means something else in there, and one space is enough
    ['N', called?.replace(/[\s,]+/g, ' ').trim()],
    ['TEL', phone && [phone.dial, phone.extension?.split(',')[0]].filter(Boolean).join(',')],
    ['EMAIL', address],
  ].flatMap(([key, value]) => (value ? [`${key}:${value.replace(/[\\;:]/g, '\\$&')};`] : []));
  return `MECARD:${parts.join('')};`;
}

/** The same from what was typed. Lines rewritten on this side count here too. */
export const qrText = (
  person: Person,
  side: Side,
  edits: Partial<Record<Field, string>> = {}
): string | undefined => codeOf(wordsOf(understand(person), side, { edits }).lines, side);

/** The densest code still worth printing, in squares per side. */
export const MAX_MODULES = Math.floor(QR_SIZE / MIN_MODULE);

export function makeQr(text: string): Qr | null {
  // level M survives a scratch or a crease; L only when M would get too fine
  for (const level of ['M', 'L'] as const) {
    try {
      const code = qrcode(0, level);
      // the library takes one character per byte
      code.addData(String.fromCharCode(...new TextEncoder().encode(text)), 'Byte');
      code.make();
      const modules = code.getModuleCount();
      if (modules <= MAX_MODULES) return { text, modules, dark: (x, y) => code.isDark(y, x) };
    } catch (error) {
      // more than the largest code can hold is no fault, but anything else is
      if (!/overflow/.test(String(error))) throw error;
    }
  }
  return null;
}
