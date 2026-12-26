/**
 * The last comparison. A card counts as ready only when its drawing says what
 * the person typed, all of it and nothing else, and when somebody who holds it
 * can read that; the page asks again right before the download. The finished
 * drawing is held against the typed text itself, and the few differences a
 * card is meant to make are each written down in `./proofs`.
 */
import { FIELDS, wordsOf, type Wording } from './layout/words';
import { understand, type Ask } from './lines';
import type { PostalSlice } from './postal/slices';
import { hasContact, isRightCode, type Contact } from './proofs/code';
import {
  CODE_IN_FRONT,
  even,
  isLed,
  isSame,
  solid,
  togetherOn,
  typeOf,
  type Typed,
} from './proofs/lines';
import { codesFor } from './proofs/numbers';
import { misdrawn } from './proofs/picture';
import { clean, isJapanese, textOf } from './text';
import type { Card, Field, Part, Person } from './types';

export interface Against extends Wording {
  /** The list the address was put into English with. Without it only its numbers are compared. */
  postal?: PostalSlice | null;
  /** Whether a code was asked for. */
  qr?: boolean;
}

/** Where a person's own English of a line is. */
const ENGLISH: Partial<Record<Field, Part>> = {
  ...{ company: 'companyEn', dept: 'deptEn', title: 'titleEn', name: 'roma', addr: 'addrEn' },
};

/** The postcode that was typed on its own, or in front of the Japanese address for its English. */
const codeBeside = ({ zip = '', addr = '' }: Person, isEnglish: boolean): string =>
  (isEnglish && CODE_IN_FRONT.exec(even(addr))?.[0].trim()) || clean(zip);

/** What a side has to say on a line, straight from what was typed. */
function typedOf(person: Person, field: Field, card: Card, edits: Wording['edits']): Typed | null {
  const part = ENGLISH[field];
  const english = part && person[part];
  // English of something else gives way to what a list says about this
  const isPast = !!part && card.guessed.includes(field) && !!person.old?.includes(part);
  const own = card.side === 'back' && !isPast ? english : undefined;
  const other = field === 'company' || field === 'name' ? english : undefined;
  const edit = edits?.[field];
  const text = clean(edit ?? (own || person[field] || other || ''));
  const code = field === 'addr' && edit === undefined ? codeBeside(person, !!own) : '';
  if (!text && !code) return null;
  return {
    text: even(text),
    ...(code && { code: even(code) }),
    isOwn: edit !== undefined || !!own,
  };
}

/** Asked about lines that stay as typed, because nobody could understand them. */
const NO_NUMBER: readonly Ask[] = ['phone', 'area', 'country'];
const NOT_READ: readonly Ask[] = [...NO_NUMBER, 'mail', 'link'];

/**
 * The lines whose print is not what was typed, or that vanished without being
 * named, and `qr` when the code says something else.
 */
export function differences(
  person: Person,
  card: Card,
  { hide = [], edits, postal, qr }: Against = {}
): (Field | 'qr')[] {
  const typed = (field: Field) => typedOf(person, field, card, edits);
  // the same once more, for whatever was put into English here
  const again = wordsOf(understand(person, postal), card.side, { edits });
  const codes = codesFor(person);

  const isRight = (field: Field, line: Typed): boolean => {
    const words = again.words[field];
    return isSame(
      field,
      line,
      {
        shown: even(togetherOn(card, field)),
        isGuess: card.guessed.includes(field),
        isUnclear: card.unclear.some((q) => q.field === field && NO_NUMBER.includes(q.ask)),
        // without the list there is nothing to compare the English of an address with
        ...(words && (field !== 'addr' || postal !== undefined) && { again: textOf(words) }),
        isOld: field === 'addr' && !!person.old?.includes('addrEn'),
        left: card.left ?? [],
        codes,
        isLed: isLed(card),
      },
      card.side
    );
  };

  // lines the card already complains about
  const named = new Set<Field>(card.untranslated);
  for (const problem of card.problems) {
    if (problem.kind === 'missing') named.add(problem.field);
    if (problem.kind === 'overflow') problem.fields.forEach((f) => named.add(f));
  }
  const wrong = new Set<Field | 'qr'>(
    FIELDS.filter((field) => {
      if (field === 'seal') return false;
      const type = typeOf(card, field);
      const line = hide.includes(field) ? null : typed(field);
      if (!line) return type.length > 0;
      if (named.has(field)) return false;
      // the English name is its own reading
      if (!type.length) return !(field === 'yomi' && card.side === 'back');
      const isDrawn = type.every((s) => s.letters?.join('') === s.text?.replace(/ /g, ''));
      return !isDrawn || !isRight(field, line);
    })
  );

  const { name: read } = again.lines;
  const name = (card.side === 'back' ? (read?.back ?? read?.front) : read?.front) ?? '';
  const called = clean(edits?.name ?? (person.name || person.roma || ''));
  // a letter the name can't be printed with is missing on the seal as well
  const own = edits?.seal ?? person.seal ?? '';
  const seal = again.lines.seal?.front ?? '';
  if (!named.has('name') && !named.has('seal') && !isRightSeal(card, own, called, seal))
    wrong.add('seal');
  if (!isCodeRight()) wrong.add('qr');
  if (!card.problems.length) misdrawn(card).forEach((field) => wrong.add(field));
  return [...FIELDS, 'qr' as const].filter((field) => wrong.has(field));

  function isCodeRight(): boolean {
    const contact: Contact = {
      // the website may be in the code only, but nothing else that was left out
      typed: (field) => (field !== 'url' && hide.includes(field) ? null : typed(field)),
      name,
      isUnclear: (field) =>
        again.unclear.some((q) => q.field === field && NOT_READ.includes(q.ask)),
      codes,
    };
    const drawn = card.shapes.filter(({ kind }) => kind === 'qr');
    const isAsked = qr ?? (card.code !== undefined || !!card.noCode);
    if (!isAsked) return !drawn.length || qr === undefined;
    if (!drawn.length)
      return card.noCode ? !hasContact(contact) : card.problems.some(({ kind }) => kind === 'qr');
    return drawn.length === 1 && isRightCode(drawn[0].text ?? '', contact);
  }
}

/**
 * The seal shows what somebody wrote on it, or else how one word of the name
 * begins, or initials. On the English side it is the same one.
 */
function isRightSeal({ style, shapes }: Card, own: string, name: string, again: string): boolean {
  const seal = shapes.filter(({ kind }) => kind === 'seal');
  const letters = seal.flatMap((s) => s.letters ?? []).join('');
  if (style !== 'in' || !shapes.some(({ field }) => field === 'name')) return !seal.length;
  if (own) return solid(letters) === solid(own);
  if (!letters || letters !== again) return false;
  const words = even(name).toUpperCase().split(/[ ・]/);
  return isJapanese(letters)
    ? words.some((word) => word.startsWith(even(letters).toUpperCase()))
    : [...letters].every((letter) => name.toUpperCase().includes(letter));
}
