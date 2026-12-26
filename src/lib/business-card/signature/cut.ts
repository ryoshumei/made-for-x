/**
 * Cuts a pasted text at the things that separate: line ends, spaces, bars,
 * brackets, bullets, frames, commas, slashes, a colon. What stands between them
 * is a word, and a word is never cut again: whoever reads it takes all of it or
 * nothing. Every word knows where it stands in the text.
 */
import { clean, fold, isJapanese } from '../text';

/** From and up to, as positions in the text. */
export type Span = readonly [start: number, end: number];

/** How far a word stands from the one before it. */
export const GAP = {
  none: 0,
  /** One space, as inside a name. */
  space: 1,
  /** One full-width space: between two words, or two things. */
  wide: 2,
  /** A tab, or several spaces: two things. */
  far: 3,
} as const;
export type Gap = (typeof GAP)[keyof typeof GAP];

export interface Word {
  /** Tidied, as it goes on the card. */
  raw: string;
  /** The same with ordinary letters, digits and signs: this is what is read. */
  text: string;
  /** Where each of its letters stands in the text. */
  letters: readonly Span[];
  gap: Gap;
  /** It has letters or digits. The others are signs between words. */
  isWord: boolean;
}

export interface Line {
  n: number;
  words: Word[];
  /** In front of all of it: > of a quoted mail. */
  isQuoted: boolean;
  /** Nothing but a frame, or nothing at all. */
  isBreak: boolean;
  /** A frame: ─────, ｡.｡:+* ﾟ. */
  isFrame: boolean;
}

/** Signs that stand between two things, whatever is around them. */
const SIGNS =
  '|¦‖│┃┆┇┊┋―─━' + // bars and frames
  '■□◆◇◎●◉▲△▼▽▶▷◀◁►◄★☆※✦✧✩✪✫✬✭✮❖•·∙‣⁃▪▫◾◽◼◻♦♣♠♥♪♫✓✔➤➔→⇒←↑↓' + // bullets
  '()\\[\\]{}<>⟨⟩≪≫⟪⟫‹›【】〔〕〈〉《》「」『』“”„"«»' + // brackets and quotes
  ',;:、；/・*＊…‥';
const SIGN = new RegExp(`[${SIGNS}\\u2500-\\u259F]`, 'u');
export const isSign = (letter: string): boolean => SIGN.test(letter) || SIGN.test(fold(letter));
/** Telephones, envelopes, flags and other little pictures. */
const PICTURE =
  /(?![©®™])[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u20E3]/u;
export const isPicture = (letter: string): boolean => PICTURE.test(letter);

const [OPENING, CLOSING] = ['（(「『【［[〔《〈', '）)」』】］]〕》〉'];
/** みなも（美容室）: the bracket that was opened last in a piece is closed in it. */
export function closed(text: string, [from, to]: Span): Span {
  const piece = text.slice(from, to);
  const open = [...piece].findLast((letter) => OPENING.includes(letter));
  const close = open && CLOSING[OPENING.indexOf(open)];
  const isOpen = !!close && piece.split(open).length > piece.split(close).length;
  return [from, isOpen && text[to] === close ? to + 1 : to];
}
/** A row of one sign is a frame, whatever the sign is: ----, ====, ＿＿＿, ーーーー. */
const ROW = /^(?:([^\p{L}\p{N}])\1+|[ー〜～~=_*#+.-]{3,}|[-–—=~_#+.]+)$/u;

/** One letter with everything that hangs on it: accents, the voicing marks of old narrow kana. */
const UNITS = /[\uFF61-\uFF9Fぁ-ゖァ-ヺ][ﾞﾟ゛゜\u3099\u309A]?|\P{M}\p{M}*|\p{M}+/gu;

interface Letter {
  raw: string;
  text: string;
  at: Span;
}

/** The line letter by letter, tidied, each with its place in the text. */
function lettersOf(line: string, start: number): Letter[] {
  const letters: Letter[] = [];
  let at = start;
  for (const [unit] of line.matchAll(UNITS)) {
    const from = at;
    at += unit.length;
    if (/^\s/.test(unit)) letters.push({ raw: unit[0], text: ' ', at: [from, at] });
    // squeezed words such as ㈱ and ℡ come apart, and invisible signs go
    else for (const raw of clean(unit)) letters.push({ raw, text: raw, at: [from, at] });
  }
  // a dash is read by what stands around it, so all of them at once
  const texts = [...fold(letters.map(({ text }) => text).join(''))];
  return letters.map((letter, i) => ({ ...letter, text: texts[i] }));
}

const widthOf = (space: readonly Letter[]): Gap => {
  if (!space.length) return GAP.none;
  if (space.length > 1 || space[0].raw === '\t') return GAP.far;
  return space[0].raw === '\u3000' ? GAP.wide : GAP.space;
};

const hasLetters = (text: string): boolean =>
  /[\p{L}\p{N}]/u.test(text) && !/^[ー〇○]+$/.test(text);

/** Letters that decorate: ｡o○☆ﾟ･:, */
const TRIMMINGS = /^(?=.*[○◯〇。｡ﾟ゜･・*☆★~〜])[oO○◯〇。｡ﾟ゜･・.:;,*☆★+~〜_=\-ー ]{4,}$/;
/** These belong to a word only when they stand inside it: ~Cafe Mihon~ */
const EDGE = /[~〜～–—―=-]/;

/** 19:00, and not TEL1:03-0000-0000: here a colon doesn't separate. */
const TIME = /(?<![\p{L}\d:])\d{1,2}:[0-5]\d(?!\d|-\d{3})/gu;

/** Whether this letter is a word of its own, whatever stands around it. */
function isAlone(letters: readonly Letter[], i: number): boolean {
  const { raw, text } = letters[i];
  const [before = ' ', after = ' '] = [letters[i - 1]?.text, letters[i + 1]?.text];
  // EN>DE: from one language into another
  if (/[>→]/.test(text) && /[A-Z]/.test(before) && /[A-Z]/.test(after)) return false;
  // Mail......sato@example.jp
  const isDot = (n: number) => /^[.･]$/.test(letters[n]?.text ?? '');
  if (isDot(i) && [i - 2, i - 1, i].some((n) => isDot(n) && isDot(n + 1) && isDot(n + 2)))
    return true;
  // pictures are words of their own, because some are labels
  if (SIGN.test(text) || isPicture(text) || /[℡〒]/.test(text)) return true;
  // 佐藤 健一@みほん is no mail address
  if (text === '@' && (isJapanese(before) || isJapanese(after))) return true;
  if (/\d/.test(before + after) || !EDGE.test(raw)) return false;
  // Kenichi Sato—Designer
  return before === ' ' || after === ' ' || /[—―]/.test(raw);
}

function wordsOf(letters: readonly Letter[]): Word[] {
  const words: Word[] = [];
  let space: Letter[] = [];
  let word: Letter[] = [];
  let isSign = false;
  const close = () => {
    if (!word.length) return;
    const join = (key: 'raw' | 'text') => word.map((letter) => letter[key]).join('');
    const [raw, text] = [join('raw'), join('text')];
    words.push({
      ...{ raw, text, gap: widthOf(space) },
      letters: word.flatMap((letter) => Array<Span>(letter.text.length).fill(letter.at)),
      isWord: hasLetters(text) && !ROW.test(text),
    });
    [word, space] = [[], []];
  };
  const times = [
    ...letters
      .map(({ text }) => text)
      .join('')
      .matchAll(TIME),
  ];
  const isInTime = (i: number) =>
    times.some(({ index, 0: time }) => index < i && i < index + time.length);
  letters.forEach((letter, i) => {
    if (letter.text === ' ') {
      close();
      space.push(letter);
      return;
    }
    const alone = isAlone(letters, i) && !(letter.text === ':' && isInTime(i));
    // the same sign again and again is one frame
    const goesOn = alone && isSign && word[0]?.text === letter.text;
    // よろしくお願いします。佐藤
    const isNext = word[word.length - 1]?.text === '。' && isJapanese(letter.text);
    if (word.length && !goesOn && (alone || isSign || isNext)) close();
    isSign = alone;
    word.push(letter);
  });
  close();
  return words;
}

/** Some letters of a word, as a word of their own. */
export const partOfWord = (word: Word, from: number, to: number, isWord = true): Word => ({
  raw: word.raw.slice(from, to),
  text: word.text.slice(from, to),
  letters: word.letters.slice(from, to),
  ...{ gap: from ? GAP.none : word.gap, isWord },
});

/** TEL_03-0000-0000, 住所＝東京都…: behind a label these signs separate as well. */
function splitLabel(word: Word, isLabel: (word: string) => boolean): Word[] {
  const [, label = '', sign = ''] =
    /^([\p{L}-]{2,12})([=~〜_]+)(?=[\d+(〒]|[\p{Script=Han}ぁ-んァ-ヶ])/u.exec(word.text) ?? [];
  if (!label || !isLabel(label)) return [word];
  const [a, b] = [label.length, label.length + sign.length];
  return [
    partOfWord(word, 0, a),
    partOfWord(word, a, b, false),
    partOfWord(word, b, word.text.length),
  ];
}

const isLetter = ({ raw, isWord }: Word): boolean =>
  isWord && [...raw].length === 1 && isJapanese(raw);
const isLatin = ({ text }: Word): boolean => /^[A-Za-z]$|^-$/.test(text);

/** Two neighbours become one word. */
const glue = (words: readonly Word[]): Word => ({
  ...words[0],
  raw: words.map(({ raw }) => raw).join(''),
  text: words.map(({ text }) => text).join(''),
  letters: words.flatMap(({ letters }) => letters),
});

/**
 * 佐 藤　健 一, 理 事 長, 氏　名, T E L: letters set apart are one word. Where
 * the gaps are wider than the others, the next word begins. Two letters alone
 * may as well be a name (林　薫), so they have to be a word somebody knows.
 */
function joinLetters(words: readonly Word[], isKnown: (word: string) => boolean): Word[] {
  const joined: Word[] = [];
  for (let i = 0; i < words.length; ) {
    let end = i;
    const isOne = isLetter(words[i]) ? isLetter : isLatin;
    while (end < words.length && isOne(words[end]) && (end === i || words[end].gap)) end++;
    const row = words.slice(i, end);
    if (row.length < 2) {
      joined.push(words[i++]);
      continue;
    }
    i = end;
    const narrow = Math.min(...row.slice(1).map(({ gap }) => gap));
    const parts: Word[][] = [[]];
    row.forEach((word, n) => {
      if (n && word.gap > narrow) parts.push([]);
      parts[parts.length - 1].push(word);
    });
    for (const part of parts) {
      // 氏　名　佐　藤　健　一: what somebody knows comes first
      const lengths = part.map((_, n) => part.length - n).filter((n) => n > 1 && n < 9);
      const known = lengths.find((n) => isKnown(glue(part.slice(0, n)).text)) ?? 0;
      if (known) joined.push(glue(part.splice(0, known)));
      const isName = isOne === isLetter && part.length > (parts.length > 1 && !known ? 1 : 2);
      joined.push(...(isName ? [glue(part)] : part));
    }
  }
  return joined;
}

/**
 * The text line by line and word by word. `isKnown` says which spaced letters
 * are a word, `isLabel` which words only announce what follows.
 */
export function cut(
  text: string,
  isKnown: (word: string) => boolean,
  isLabel: (word: string) => boolean = () => false
): Line[] {
  let start = 0;
  return text.split('\n').map((line, n) => {
    const letters = lettersOf(line, start);
    start += line.length + 1;
    const plain = letters.map((letter) => letter.text).join('');
    const quote = /^ ?(?:> ?)+/.exec(plain)?.[0].length ?? 0;
    const isTrimming = TRIMMINGS.test(plain.trim());
    const words = isTrimming
      ? []
      : joinLetters(wordsOf(letters.slice(quote)), isKnown).flatMap((word) =>
          splitLabel(word, isLabel)
        );
    const isBreak = !words.some(({ isWord }) => isWord);
    const isFrame = isTrimming || (isBreak && plain.replace(/\s/g, '').length > 3);
    return { n, words, isQuoted: quote > 0, isBreak, isFrame };
  });
}

/** Some neighbouring words of a line. */
export class Run {
  /** In ordinary letters, digits and signs, with one space where there was any. */
  readonly text: string;
  /** The widest gap between two of its words. */
  readonly widest: Gap;

  constructor(readonly words: readonly Word[]) {
    let [text, widest]: [string, Gap] = ['', GAP.none];
    words.forEach((word, i) => {
      if (i && word.gap) text += ' ';
      if (i && word.gap > widest) widest = word.gap;
      text += word.text;
    });
    [this.text, this.widest] = [text, widest];
  }

  /** The same as typed, tidied. */
  get raw(): string {
    return this.words.map((word, i) => (i && word.gap ? ' ' : '') + word.raw).join('');
  }

  /** Where a part of `text` stands in the pasted text. */
  at(from = 0, to = this.text.length): Span {
    const places = this.words
      .flatMap(({ letters, gap }, i) => [...(i && gap ? [undefined] : []), ...letters])
      .slice(from, to)
      .filter((place) => place !== undefined);
    return [places[0][0], places[places.length - 1][1]];
  }
}
