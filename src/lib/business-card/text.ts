/**
 * Kanji copied from a PDF can arrive as the radical that is drawn exactly like
 * them: ⻑ for 長. Unicode's normalisation knows the older half of the radicals;
 * these are the others, from its list EquivalentUnifiedIdeograph. For two of
 * the older ones it answers with the old form: 戶 for 戸, 黑 for 黒.
 */
const RADICALS: Record<string, string> = {
  ...pairs(
    '⺁⺂⺃⺄⺅⺆⺈⺉⺊⺋⺌⺍⺎⺏⺐⺒⺓⺔⺖⺗⺘⺙⺛⺜⺝⺞⺟⺠⺡⺢⺣⺤⺥⺦⺧⺨⺩⺫⺬⺭⺯⺰⺱⺲⺳⺴⺶⺹⺺⺻⺼⺾⺿⻀⻁⻂' +
      '⻃⻄⻅⻆⻈⻉⻋⻌⻍⻎⻏⻐⻑⻒⻓⻔⻖⻗⻘⻙⻚⻛⻜⻝⻟⻠⻢⻣⻤⻥⻦⻧⻨⻩⻪⻫⻬⻭⻮⻯⻰⻱⻲⻳',
    '厂乛乚乙亻冂刀刂卜㔾小小兀尣尢巳幺彑忄心扌攵旡日月歺母民氵氺灬爫爫丬牛犭王目示礻糹纟罓罒㓁冗羊耂肀聿肉艹艹艹虎衤' +
      '覀西见角讠贝车辶辶辶邑钅長镸长门阝雨青韦页风飞食飠饣马骨鬼鱼鸟卤麦黄黾斉齐歯齿竜龙龜亀龟'
  ),
  ...{ '\u2F3E': '戸', '\u2FCA': '黒' },
};
function pairs(from: string, to: string): Record<string, string> {
  return Object.fromEntries([...from].map((c, i) => [c, to[i]]));
}

/** Signs that look like one every typeface has, and that some of ours lack or draw in another way. */
const TWINS: Record<string, string> = {
  '\u2010': '-',
  '\u2011': '-',
  '\u2012': '\u2013',
  '\u2015': '\u2014',
  '\u2044': '/',
  '\u2215': '/',
};

/** か゛ is が, unless there is no such letter: then the mark stays where it was typed. */
function voice(both: string, kana: string, mark: string): string {
  const one = `${kana}${mark === '゛' ? '\u3099' : '\u309A'}`.normalize('NFC');
  return one.length === 1 ? one : both;
}

/**
 * Tidy pasted text without changing what it looks like. Invisible characters
 * go, any run of spaces becomes one, accents and voicing marks join their
 * letter, letters that were pasted as one drawing or have one code (ﬁ, ǆ) come
 * apart again, the narrow kana of old computers (ﾔﾏﾀﾞ) get their usual width,
 * and words squeezed into one square (㈱, ℡), too small to print, are spelled out.
 * So are the bold and slanted letters made for formulas that people use for
 * their names online (𝗟𝗲𝗻𝗮): they are letters, and no typeface here has them.
 * Kanji are left exactly as typed: full normalisation would turn some name
 * characters (神, U+FA19) into their everyday form.
 */
export function clean(text: string): string {
  return text
    .replace(
      /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\uFE0E\uFE0F\u{E0000}-\u{E007F}]/gu,
      ''
    )
    .replace(/[\p{Z}\p{Cc}]+/gu, ' ')
    .replace(/[\u2E80-\u2FD5]/g, (c) => RADICALS[c] ?? c.normalize('NFKC'))
    .replace(
      /[\uFB00-\uFB06\u0132\u0133\u01C4-\u01CC\u01F1-\u01F3\u2121\u213B\u3200-\u321E\u3220-\u3243\u337B-\u337F\u{1D400}-\u{1D7FF}]|[\uFF61-\uFF9F]+/gu,
      (c) => c.normalize('NFKC')
    )
    .replace(/([ぁ-ゖァ-ヺ])([゛゜])/g, voice)
    .replace(/[\u2010-\u2012\u2015\u2044\u2215]/g, (c) => TWINS[c])
    .replace(/[^\p{M}\uF900-\uFAFF\u{2F800}-\u{2FA1F}]\p{M}+/gu, (c) => c.normalize('NFC'))
    .trim();
}

/** The same for a set of lines. The ones that aren't there stay that way, and so does what is no text. */
export const tidy = <T extends object>(lines: T): T =>
  Object.fromEntries(
    Object.entries(lines).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, typeof value === 'string' ? clean(value) : value]]
    )
  ) as T;

const toAscii = (c: string) => String.fromCharCode(c.charCodeAt(0) - 0xfee0);
/** Any dash inside a number or a word is a hyphen, the long mark of kana included. */
const DASH = /(?<=\d)[\u30FC\uFF70](?=\d)|(?<=[\da-z])[\u2010-\u2015\u2212](?=[\da-z])/gi;

/**
 * Full-width letters, digits and signs as ordinary ones. One for one, so every
 * character keeps its place: what is read here can be marked in the text.
 */
export const fold = (text: string): string =>
  text
    .replace(/[！-～]/g, toAscii)
    .replace(/[¦‖│┃┆┇┊┋]/g, '|')
    .replace(/[\t\u00A0\u3000]/g, ' ')
    .replace(DASH, '-');

/** Letters and digits only: the marks of Japanese text stay as they are, and so do dashes. */
export const slim = (text: string): string =>
  text
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, toAscii)
    .replace(/(?<=[\da-z])[－．／＆＋](?=[\da-z])/gi, toAscii);

/** The same for numbers and addresses, where every dash is a hyphen. */
export const narrow = (text: string): string => slim(text).replace(DASH, '-');

/** One character as people count them: with its variant selector or accent. */
export const clusters = (text: string): string[] => text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? [];

/** Kanji, kana or hangul: the text is not in Latin letters only. */
export const isJapanese = (text: string): boolean =>
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text);

export type Script = 'latin' | 'cjk' | 'space';

/** Signs every face has, Latin or Japanese. They go with the text they belong to. */
const SHARED =
  /^[\u00A1-\u00AA\u00AC-\u00BA\u00BC-\u00BF\u00D7\u00F7\u2013\u2014\u2018-\u201A\u201C-\u201E\u2022\u2026\u20AC\u2212]/;
/** Of these, the ones that belong to what follows them. */
const OPENING = /^[\u00A1\u00BF\u2018\u201A\u201C\u201E]/;
/** Between Japanese and Latin words these go with the Latin ones: the others are drawn thin. */
const DASHES = /^[\u2013\u2014]/;
/**
 * Above U+2000 and still set in the Latin faces: † ‡ ‰ ™ are only sure to be there, and ‹ ›,
 * like « », point along the line, so in a column they have to lie down with the Latin words.
 */
const LETTERLIKE = /^[\u2020\u2021\u2030\u2039\u203A\u2122]/;

/** Which kind of face sets each character. Asked once for a whole text, never for a part of it. */
export function scripts(list: readonly string[]): Script[] {
  const strong = list.map((c): Script | null => {
    if (c === ' ') return 'space';
    if (SHARED.test(c)) return null;
    return c.codePointAt(0)! < 0x2000 || LETTERLIKE.test(c) ? 'latin' : 'cjk';
  });
  const isText = (s: Script | null) => s === 'latin' || s === 'cjk';
  return strong.map((s, i) => {
    if (s) return s;
    const before = strong.slice(0, i).findLast(isText);
    const after = strong.slice(i + 1).find(isText);
    if (DASHES.test(list[i]) && (before === 'latin' || after === 'latin')) return 'latin';
    // みほん’s: an apostrophe belongs to the letter behind it
    const isForward =
      OPENING.test(list[i]) || (/^\u2019/.test(list[i]) && strong[i + 1] === 'latin');
    return (isForward ? (after ?? before) : (before ?? after)) ?? 'latin';
  });
}

/** One character of a line, and what was decided about it for the whole line. */
export interface Char {
  text: string;
  /** The kind of typeface that sets it. */
  script: Script;
  /** How much it hurts to begin a new row of type here. Infinity: never. */
  pause: number;
}

export const textOf = (chars: readonly Char[]): string => chars.map((c) => c.text).join('');

/** Whether any of these needs a Japanese typeface for more than a sign. */
export const hasJapanese = (chars: readonly Char[]): boolean =>
  chars.some((c) => c.script === 'cjk' && isJapanese(c.text));
