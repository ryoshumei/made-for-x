/** What the QR code says against what was typed: the website, or else a whole contact. */
import type { Field } from '../types';
import { even, type Typed } from './lines';
import { hasNumber, isFirstNumber } from './numbers';

export interface Contact {
  /** What was typed for this side, unless it is left out on it. */
  typed(field: Field): Typed | null;
  /** The name as this side says it. */
  name: string;
  /** Lines nobody could understand: they are in no code. */
  isUnclear(field: Field): boolean;
  codes: readonly string[];
}

const address = (one: string): string | undefined => {
  try {
    return new URL(/^https?:\/\//i.test(one) ? one : `https://${one}`).href;
  } catch {
    return undefined;
  }
};

function isLink(text: string, typed: string): boolean {
  const held = address(text);
  const first = even(typed)
    .replace(/^[^.:/]{1,10}: *(?!\/\/)/, '')
    .split(/[\s,、;|]+/)[0];
  return !!held && /^https?:\/\//.test(text) && address(first.replace(/[.。]$/, '')) === held;
}

const PARTS = /^MECARD:(?:N:((?:\\.|[^;\\])*);)?(?:TEL:([+\d,]+);)?(?:EMAIL:((?:\\.|[^;\\])*);)?;$/;
const plain = (text = ''): string => text.replace(/\\(.)/g, '$1');

/** The line whose number is in the code: the mobile phone before the other one. */
function phoneOf({ typed, isUnclear }: Contact): string | undefined {
  const lines = (['mobile', 'tel'] as const).filter((field) => typed(field) && !isUnclear(field));
  return lines.map((field) => even(typed(field)!.text)).find(hasNumber);
}
const mailOf = ({ typed, isUnclear }: Contact): string | undefined =>
  isUnclear('mail') ? undefined : typed('mail')?.text;

/** Whether there is anything to put into a code. */
export const hasContact = (contact: Contact): boolean =>
  !!((contact.typed('url') && !contact.isUnclear('url')) || phoneOf(contact) || mailOf(contact));

export function isRightCode(text: string, contact: Contact): boolean {
  const link = contact.isUnclear('url') ? undefined : contact.typed('url')?.text;
  if (link) return isLink(text, link);
  const parts = PARTS.exec(text);
  if (!parts) return false;
  const [name, tel, mail] = [plain(parts[1]), parts[2], plain(parts[3])];
  // Kenichi Sato, MBA: a comma means something else in there
  const words = (text: string) => even(text.replace(/,/g, ' '));
  if (words(name) !== words(contact.name)) return false;

  const [phone, typedMail] = [phoneOf(contact), mailOf(contact)];
  if (!tel !== !phone || !mail !== !typedMail) return false;
  if (tel) {
    const [dial, extension, more] = tel.split(',');
    if (more || !isFirstNumber(phone!, dial, extension, contact.codes)) return false;
  }
  // the first address of the line, all of it
  const mails = even(typedMail ?? '')
    .replace(/^(?:mailto:|[^@\s]{1,12}?(?: ?: ?| (?=\S+@)))/i, '')
    .split(/[\s,、;|<>]+/)
    .filter(Boolean);
  return !mail || mails[0]?.replace(/\.$/, '') === mail;
}
