/**
 * Names in letters of other countries: Иван Петров, Γιώργος Παππάς, ณัฐ วงศ์. The
 * reader knows no words in them. Beside a Latin spelling it can tell all the
 * same whether both are one person.
 */

const OURS =
  /[\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\d]/u;

/** Letters, and none that are Latin, Japanese, Chinese or Korean. */
export const isInOtherLetters = (text: string): boolean =>
  (text.match(/\p{L}/gu)?.length ?? 0) > 1 && !OURS.test(text);

/** Cyrillic and Greek letters as most people spell them. */
const SOUNDS: Record<string, string> = Object.fromEntries(
  (
    'а:a б:b в:v г:g д:d е:e ж:zh з:z и:i к:k л:l м:m н:n о:o п:p р:r с:s т:t у:u ф:f х:kh ц:ts ч:ch ш:sh щ:shch ъ: ы:y ь: э:e ю:yu я:ya і:i є:ye ґ:g ј:y љ:ly њ:ny ћ:ch ђ:zh џ:zh ' +
    'α:a β:v γ:g δ:d ε:e ζ:z η:i θ:th ι:i κ:k λ:l μ:m ν:n ξ:x ο:o π:p ρ:r σ:s ς:s τ:t υ:y φ:f χ:ch ψ:ps ω:o'
  )
    .split(' ')
    .map((pair) => pair.split(':'))
);
const plain = (word: string): string => word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
/** What every way of spelling a name has in common: dmtr for Дмитрий, Dmitry and Dimitri. */
const bones = (word: string): string =>
  [...word.replace(/μπ/g, 'b').replace(/ντ/g, 'd').replace(/γκ/g, 'g')]
    .map((letter) => SOUNDS[letter] ?? letter)
    .join('')
    .replace(/shch|sch|ch|kh|sh|zh|ts|tz|th|j/g, '')
    .replace(/ph|w|f/g, 'v')
    .replace(/x/g, 'ks')
    .replace(/[cq]/g, 'k')
    .replace(/[^bdgklmnprstvz]/g, '')
    .replace(/(.)\1+/g, '$1');
const wordsOf = (name: string): string[] =>
  plain(name)
    .split(/[^\p{L}]+/u)
    .filter(Boolean);

/** Whether the Latin words can be this name. Undefined for letters nobody here can read. */
export function isSpelledAlike(name: string, latin: string): boolean | undefined {
  const words = wordsOf(name);
  if (words.some((word) => [...word].some((letter) => !(letter in SOUNDS)))) return undefined;
  const others = wordsOf(latin).map(bones);
  return words.map(bones).some((word) => !!word && others.includes(word));
}
