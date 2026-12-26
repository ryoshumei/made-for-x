/** What stands around a name and is no part of it: Dr., Prof., PhD, MBA. */

/** Mr., Dr., PhD: they belong to a name. */
export const HONORIFIC =
  /^(?:mr|mrs|ms|mx|dr|prof|dipl(?:\.?-?[a-z]{3,8})?|ing|mag|sir|rev|herr|frau|mme|mlle|sr|sra|dott(?:\.?ssa)?|avv|arch|ir|med|rer|jur|iur|oec|habil|h\.?c|univ|priv\.?-?doz)\.?$/i;
/** Dr. rer. nat. and Dr. phil., but not Phil Harper and Nat Wong. */
export const FACULTY = /^(?:nat|phil)\.?$|^(?:Nat|Phil)\.$/;
/** John Smith Jr., Carlos Mendoza III: a part of the name. */
export const SUFFIX = /^(?:jr|sr|ii|iii|iv)\.?$/i;
/** Behind a name: PhD, CPA. */
export const DEGREE =
  /^(?:ph\.? ?d|d\.? ?phil|m\.?phil|m\.?d|mba|m\.?sc?|b\.?sc?|m\.?a|b\.?a|ll\.?[mbd]|j\.?d|c\.?p\.?a|cfa|cfp|p\.?e|p\.?eng|c\.?eng|pmp|esq|d\.?d\.?s|d\.?m\.?d|d\.?v\.?m|r\.?n|b\.?s\.?n|m\.?s\.?n|m\.?p\.?h|m\.?f\.?a|b\.?f\.?a|m\.?s\.?w|l\.?c\.?s\.?w|lmft|psy\.?d|ed\.?d|aia|faia|riba|leed|ap|frcs|mrcp|fca|acca|cissp|m\.?eng|b\.?eng|obe|mbe|cbe|kc|qc|m?frics|mrics|assocrics|arb|mciob|mice|miet|mimeche|[mf]cipd|cima|acma|aca|ieng|frsa|sphr|dpt|slp|ccc-slp|csm|cspo)\.?$/i;

// ---- the initials of somebody

/** More of them, from other countries: Atty. Carlo Reyes, Arq. Lucía Fuentes, Mgr. Jan Novák. */
const MORE_TITLES =
  /^(?:doctor|professor|dame|dra|profa|atty|engr?|lic|arq|abog|mtr[oa]|capt|hon|fr|mgr|bc|[jmpr][uhn]?dr|doc|drs|dhr|mevr|geom|rag|doç|öğr|gör|uzm|av|inż|hab|lek)\.?$/iu;
/** Titles without their dot, too. Ing and Mag may be how somebody is called. */
const WITHOUT_DOT =
  /^(?:mr|mrs|ms|mx|dr|prof|sir|herr|frau|mme|mlle|sra|dott|avv|dipl|doctor|professor|dame|atty|engr)$/i;
const OFTEN_WITHOUT_DOT = /^(?:ing|mag|arq|lic|mgr|dra|eng)$/i;

const isKnown = (word: string): boolean =>
  [HONORIFIC, FACULTY, MORE_TITLES].some((known) => known.test(word));
/** `count`: how many words there are with this one. */
function isTitle(word: string, count: number): boolean {
  // Dr.-Ing., Univ.-Prof., Prof.Dr.
  const parts = word.split(/-|(?<=\.)(?=\p{L})/u).filter(Boolean);
  if (!isKnown(word) && !parts.every(isKnown)) return false;
  return (
    word.endsWith('.') || WITHOUT_DOT.test(word) || (count > 2 && OFTEN_WITHOUT_DOT.test(word))
  );
}

const isInCapitals = (word: string): boolean => word === word.toUpperCase();
function isEarned(typed: string, before: string, count: number): boolean {
  const word = typed.replace(/,$/, '');
  if (/^[([（]/.test(word) || SUFFIX.test(word)) return true;
  const capitals = word.match(/\p{Lu}/gu)?.length ?? 0;
  // Nora Lindqvist, SHRM-CP
  if (before.endsWith(',')) return DEGREE.test(word) || (count > 2 && capitals > 1);
  // Nora Lindqvist PhD, but Lily Ma, and WEI JIE MA
  if (count < 3 || !DEGREE.test(word)) return false;
  return word.includes('.') || (capitals > 1 && (word.length > 2 || !isInCapitals(before)));
}

/** The words of a name by which somebody is called: Nora Lindqvist for Dr. med. Nora Lindqvist, MBA. */
export function calledBy(words: readonly string[]): string[] {
  const left = [...words];
  while (left.length > 1 && isTitle(left[0], left.length)) left.shift();
  while (left.length > 1 && isEarned(left.at(-1)!, left.at(-2)!, left.length)) left.pop();
  return left.map((word) => word.replace(/,$/, ''));
}
