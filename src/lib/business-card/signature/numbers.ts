/**
 * Numbers as they are written inside a country, without a + and without a
 * label: 55 00 00 83 below an address in Bergen. The digits alone say nothing;
 * the country of the text says that they are a phone number.
 */
import { countryOf } from '../lines/countries';
import { countryOfHost } from '../lines/home';
import { isInUse, kindsListed, numberIn, type PhoneField } from '../lines/phone';
import { COUNTER } from '../lines/label';
import { isJapanese } from '../text';
import type { Item } from './divide';
import type { Row } from './sections';

/** Every country the text speaks of, and the line that says so. */
function countriesIn(rows: readonly Row[]): { country: string; line: number }[] {
  const found: { country: string; line: number }[] = [];
  const add = (country: string | undefined, line: number) =>
    country && found.push({ country, line });
  // the parts of an address on lines one below the other
  let block: Item[] = [];
  const close = () => {
    if (block.length) add(countryOf(block.map(({ text }) => text).join(', ')), block[0].line);
    block = [];
  };
  for (const { items } of rows) {
    const parts = items.filter(({ kind }) => /^(?:addr|rest|code|area)$/.test(kind));
    const last = block[block.length - 1];
    if (last && (!parts.length || isJapanese(last.text) !== isJapanese(parts[0].text))) close();
    block.push(...parts);
  }
  close();
  for (const { items, line } of rows)
    for (const { kind, text, phone } of items) {
      if (kind === 'phone') add(phone?.number?.country, line.n);
      if (kind === 'mail' || kind === 'url') add(countryOfHost(text), line.n);
    }
  return found;
}

/** Kundennummer 000 000 000, Sími 555 0000: a word that nobody knows says what these digits are. */
function isAfterWord(item: Item, items: readonly Item[]): boolean {
  const before = items[items.indexOf(item) - 1];
  if (!before || before.last !== item.first - 1) return false;
  const { kind, isMaybe, hints } = before;
  return (
    /^(?:unknown|notice|label)$/.test(kind) ||
    !!isMaybe ||
    (kind === 'latin' && !hints?.given && !hints?.family)
  );
}

/** Settles what the divider left open: digits in groups that may be a number. */
export function findNumbers(rows: readonly Row[]) {
  const isOpen = (item: Item) => item.kind === 'phone' && !!item.isMaybe;
  // 555-0100 below Springfield, IL: only in Japan is that a postcode
  const isLocal = ({ kind, text, isLabelled }: Item) =>
    kind === 'code' && !isLabelled && /^\d{3}-\d{4}$/.test(text);
  if (!rows.some(({ items }) => items.some((item) => isOpen(item) || isLocal(item)))) return;
  const countries = countriesIn(rows);
  const isAbroad = countries.length > 0 && countries.every(({ country }) => country !== 'JP');
  for (const item of rows.flatMap(({ items }) => (isAbroad ? items.filter(isLocal) : []))) {
    const digits = { from: 0, to: item.text.length, isLabelled: false, kinds: [] };
    Object.assign(item, { kind: 'phone', phone: digits });
  }
  for (const { items } of rows)
    for (const item of items) {
      if (!isOpen(item)) continue;
      const near = [...countries].sort(
        (a, b) => Math.abs(a.line - item.line) - Math.abs(b.line - item.line)
      );
      const number = near
        .map(({ country }) => numberIn(item.text, country))
        .find((one) => one?.text.length === item.text.length);
      const isGrouped = /\d\D+\d/.test(item.text);
      const isLong = item.text.length > 8 && item.text.length < 12 && items.length === 1;
      if (number) item.phone!.number = number;
      if (number ? isAfterWord(item, items) || !(isGrouped || isInUse(number)) : false) continue;
      item.isMaybe = undefined;
      // no country of this text has such a number: a customer's, or the question is which country
      if (!number && (isAfterWord(item, items) || !(isGrouped || isLong)))
        Object.assign(item, { kind: 'unknown', phone: undefined });
    }
}

// ---- two numbers of one kind

const AT_THE_END = RegExp(`${COUNTER}[^\\p{L}\\p{N}]*$`, 'u');
const frontOf = ({ whole, text }: Item): string =>
  whole.text.slice(0, whole.text.length - text.length);
/** What stands in front of a number, without the digit that counts: TEL for TEL1 and for TEL②. */
const labelOf = (item: Item): string =>
  frontOf(item)
    .replace(AT_THE_END, '')
    .replace(/[^\p{L}]/gu, '')
    .toLowerCase();

/**
 * Two numbers of one kind: TEL1 and TEL2, TEL: 03-… / 03-…. Both are on the card,
 * on one line. And behind TEL/FAX the second of two is the fax.
 */
export function pairsIn(
  phones: readonly Item[],
  isAlike: (a: Item, b: Item) => boolean,
  isInPocket: (item: Item) => boolean
) {
  const pairs = new Map<Item, { kinds: PhoneField[]; isMore?: true; isTooMany?: true }>();
  const isLed = (item: Item, before?: Item) =>
    before?.line === item.line &&
    item.first - before.last < 3 &&
    !item.isLabelled &&
    !item.phone!.kinds.length;
  // TEL/携帯/FAX: 03-… / 090-… / 03-…: as many numbers as words, one for each
  phones.forEach((item, i) => {
    const kinds = kindsListed(frontOf(item));
    const all = phones.slice(i, i + kinds.length);
    const isEach = all.every(
      (one, n) => (!n || isLed(one, all[n - 1])) && isInPocket(one) === (kinds[n] === 'mobile')
    );
    const isWhole =
      all.length === kinds.length && !isLed(phones[i + kinds.length] ?? item, all.at(-1));
    if (kinds.length > 1 && isEach && isWhole)
      all.forEach((one, n) => pairs.set(one, { kinds: [kinds[n]] }));
  });
  phones.forEach((item, i) => {
    if (pairs.has(item)) return;
    const before = phones[i - 1];
    if (isLed(item, before) && before.isLabelled) {
      const { kinds } = before.phone!;
      if (!kinds.length || !isAlike(before, item)) return;
      if (kinds.length > 1) pairs.set(before, { kinds: ['tel'] });
      pairs.set(item, kinds.length > 1 ? { kinds: ['fax'] } : { kinds, isMore: true });
      return;
    }
    const twin = phones
      .slice(0, i)
      .find((one) => item.isLabelled && one.isLabelled && labelOf(one) === labelOf(item));
    const { kinds, note } = item.phone!;
    const isPlain = kinds.length === 1 && !note && !twin?.phone!.note;
    const isThird = [...pairs.values()].some((pair) => pair.isMore && pair.kinds[0] === kinds[0]);
    if (!twin || !isPlain || !isAlike(twin, item)) return;
    // TEL3: a line of the card holds two of them, so somebody has to say
    if (isThird) pairs.set(item, { kinds, isTooMany: true });
    else if (item.line - twin.line < 3) pairs.set(item, { kinds, isMore: true });
  });
  return pairs;
}
