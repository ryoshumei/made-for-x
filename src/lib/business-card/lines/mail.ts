/** Mail addresses. */
import { fold, narrow } from '../text';
import { BETWEEN, CLOSE, COUNTER, OPEN, withAsides } from './label';
import type { Found, Understood } from './types';

export interface Mail extends Understood {
  /** Every address on the line, in order. */
  addresses: string[];
}

const HOST =
  '[a-z\\d](?:[a-z\\d-]*[a-z\\d])?(?:\\.[a-z\\d](?:[a-z\\d-]*[a-z\\d])?)*\\.[a-z][a-z\\d-]*[a-z\\d]';
/** An address by itself: everything the standard allows without quotes. */
const WHOLE = RegExp(`^[\\w.!#$%&'*+/=?^\`{|}~-]+@${HOST}$`, 'i');
/** What the standard allows in front of the @. */
const LONGEST = 64;
const LABEL = RegExp(
  `^(?:mailto:|(?:e-?mail|メール(?:アドレス)?|eメール)${COUNTER}?(?: ?[:.] ?| )(?=\\S+@))`,
  'iu'
);

// what stands in front of an address in a longer text. After Latin letters something has to
// separate the two: Eiko@… is no E and iko@…, and mail.sato@… is one address
const JAPANESE =
  '(?:eメール|電子メール|メール)(?:アドレス)?|(?:电子)?邮[箱件]|電子郵件|電郵|이메일|메일|\\p{Extended_Pictographic}|@';
const LATIN =
  'e-?mail(?: ?ad(?:d)?ress(?:e)?)?|mail|e|courriel|m[ée]l|correo(?: electr[óo]nico)?|posta(?: elettronica)?';
const SIGNS = `(?:[ .]|${BETWEEN})*`;
const IN_FRONT = RegExp(
  `^(?:mailto: ?|${OPEN}?${withAsides(JAPANESE)}${CLOSE}?${SIGNS}|` +
    `${OPEN}?${withAsides(LATIN)}(?:${CLOSE}${SIGNS}|\\.?(?: ?${BETWEEN})+ ?|\\.? (?=\\S+@)))`,
  'iu'
);

/** Whether all of this is one mail address, with a label or without one. */
export function mailIn(piece: string): Found | undefined {
  const label = IN_FRONT.exec(piece)?.[0].length ?? 0;
  const [, open, address] = /^(<?)(.*?)[.]?>?$/.exec(piece.slice(label))!;
  // letters a mail address can't have are asked about, but a sentence around one is no address,
  // and Instagram→@mihon.shop is an account
  const isOne =
    /^[^\s@,;:()<>[\]"「」]*[^\s@,;:()<>[\]"「」|/=→⇒▶►▸・…]@[^\s@,;:/()<>[\]"「」]+\.(?:[a-z][a-z\d-]*|みんな|コム)$/iu.test(
      address
    );
  if (!isOne || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}].*@/u.test(address))
    return undefined;
  const from = label + open.length;
  return { from, to: from + address.length, isLabelled: label > 0 };
}

export function readMail(typed: string): Mail {
  const label = LABEL.exec(fold(typed))?.[0].length ?? 0;
  const text = fold(typed).slice(label);
  const whole = (one: string) => {
    const address = WHOLE.exec(one.replace(/^<(.*)>$/, '$1').replace(/[.,;]$/, ''))?.[0];
    return address && address.indexOf('@') <= LONGEST ? address : undefined;
  };
  const one = whole(text);
  const parts = one ? [one] : text.split(/ ?[,;、|/] ?| /).map(whole);
  const addresses = parts.filter((part) => part !== undefined);
  if (addresses.length === parts.length) {
    const front = addresses.length > 1 ? text : addresses[0];
    return { typed, front, back: front, addresses };
  }
  // what isn't an address must not be read out as one, by the code least of all
  const front = narrow(typed);
  return { typed, front, back: front, addresses: [], ask: 'mail' };
}
