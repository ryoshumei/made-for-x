/** Finds the signature in a text that is much longer than one. */
import { POSTCODE } from '../lines/address';
import { fold } from '../text';

/** More than any signature needs, and little enough to be read again with every key. */
export const LONGEST_TEXT = 2000;
/** Of a whole archive of mails only the end is looked at. */
const LONGEST_PASTE = 20 * LONGEST_TEXT;

/** What a signature has and an ordinary paragraph doesn't. Here it is only counted, and nothing is read. */
const FACTS = [
  /\S@\S+\.\S/,
  /https?:\/\/|www\./i,
  POSTCODE,
  /(?<!\d)[(+]*0\d*(?:[ ()./-]{0,2}\d){6}/,
];

/**
 * The signature and what stands around it in a longer text: whole lines, as
 * many as are allowed. The signature is where most of what one has stands
 * together; of two equal places the later one, because signatures come last.
 */
export function shorten(text: string): string {
  if (text.length <= LONGEST_TEXT) return text;
  const lines = text
    .slice(-LONGEST_PASTE)
    .split('\n')
    .map((line) => line.slice(0, LONGEST_TEXT));
  const facts = lines.map((line) => {
    const folded = fold(line);
    return FACTS.filter((fact) => fact.test(folded)).length;
  });
  // from the first line with a fact to the last one that still fits
  let [from, to, most] = [lines.length, lines.length, 0];
  for (let first = 0; first < lines.length; first++) {
    if (!facts[first]) continue;
    let [length, sum] = [0, 0];
    for (let end = first; end < lines.length; end++) {
      length += lines[end].length + 1;
      if (length > LONGEST_TEXT + 1) break;
      sum += facts[end];
      if (facts[end] && sum >= most) [from, to, most] = [first, end + 1, sum];
    }
  }
  // the name stands above them, so begin there, and take turns
  let room =
    LONGEST_TEXT + 1 - lines.slice(from, to).reduce((sum, line) => sum + line.length + 1, 0);
  const take = (line?: string): boolean => {
    if (line === undefined || line.length + 1 > room) return false;
    room -= line.length + 1;
    return true;
  };
  for (let [up, down] = [true, true]; up || down; ) {
    if ((up &&= take(lines[from - 1]))) from--;
    if ((down &&= take(lines[to]))) to++;
  }
  return lines.slice(from, to).join('\n');
}
