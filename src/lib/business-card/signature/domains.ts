/**
 * What a mail address or a link says about a name: badaworks of
 * soyeon@badaworks.example is a company, and it stands in the text as well.
 */
import { isJapanese } from '../text';
import type { Item } from './divide';
import * as kind from './kinds';
import * as names from './names';

/** The names in mail addresses, links and accounts: badaworks of soyeon@badaworks.example. */
export function domainsIn(items: readonly Item[], isHost = false): string[][] {
  const FREE =
    /^(?:gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|mac|proton|protonmail|gmx|web|aol|mail|qq|163|126|naver|daum|hanmail|docomo|ezweb|au|softbank|nifty|biglobe|ocn|excite)$/;
  const ENDING =
    /^(?:www|com|net|org|co|or|ne|ac|go|gr|ed|lg|jp|io|dev|info|biz|example|[a-z]{2})$/;
  return items.flatMap(({ kind: what, text }) => {
    if (what === 'sns' && isHost) return [];
    if (what === 'sns')
      return [
        text
          .replace(/^.*@/, '')
          .toLowerCase()
          .split(/[._-]+/),
      ];
    // hinageshi@example.com: a shop writes under its own name
    const account =
      what === 'mail' && !isHost
        ? [
            text
              .toLowerCase()
              .split('@')[0]
              .split(/[._-]+/),
          ]
        : [];
    if (what !== 'mail' && what !== 'url') return [];
    const host = text
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^[^@/]*@/, '')
      .split('/')[0];
    const labels = host.split('.').filter((label) => !ENDING.test(label) && !FREE.test(label));
    return [...labels.map((label) => label.split('-')), ...account];
  });
}

/** The consonants of ブルーウェーブ: what is left of a word from abroad, however it is written. */
const KANA_BONES: [RegExp, string][] = [
  [/フ[ァィェォュ]?/g, 'f'],
  [/[カキクケコヵヶ]/g, 'k'],
  [/[ガギグゲゴ]/g, 'g'],
  [/[サシスセソザジズゼゾヂヅ]/g, 's'],
  [/[タチツテト]/g, 't'],
  [/[ダデド]/g, 'd'],
  [/[ナニヌネノン]/g, 'n'],
  [/[マミムメモ]/g, 'm'],
  [/[ハヒヘホ]/g, 'h'],
  [/[バビブベボヴ]/g, 'b'],
  [/[パピプペポ]/g, 'p'],
  [/[ラリルレロ]/g, 'r'],
];
const LATIN_BONES: [RegExp, string][] = [
  [/ph/g, 'f'],
  [/ght|ts/g, 't'],
  [/th|sh|dg|[jz]|c(?=[eiy])/g, 's'],
  [/ch/g, 't'],
  [/ck|q|c/g, 'k'],
  [/x/g, 'ks'],
  [/v/g, 'b'],
  [/l/g, 'r'],
];
/** Curve is カーブ, and Nordic ノルディック: some hear this r, and some don't. */
const SILENT = /r(?=[^aeiouy]|$)/g;
const bonesOf = (word: string, signs: readonly [RegExp, string][]): string =>
  signs
    .reduce((text, [sign, bone]) => text.replace(sign, bone), word)
    .replace(/[^a-z]|[aeiouyw]/g, '')
    .replace(/m(?=[pb])/g, 'n')
    .replace(/(.)\1+/g, '$1');
/** ブルーウェーブ and blue-wave, フィールドノート and fieldnote. */
const isSaidAbroad = (kana: string, latin: string): boolean => {
  const bones = /^[ァ-ヶー]{4,}$/.test(kana) ? bonesOf(kana, KANA_BONES) : '';
  const plain = latin.toLowerCase();
  return (
    bones.length > 2 &&
    [plain, plain.replace(SILENT, '')].some((one) => bones === bonesOf(one, LATIN_BONES))
  );
};

/** Whether a mail address or a link says this name as well: chaiandcode is Chai & Code. */
export function isInDomain(text: string, domains: readonly string[][]): boolean {
  if (isJapanese(text)) {
    const words = [text.replace(/[ ・]/g, ''), ...text.split(/[ ・]/)];
    return domains.some((parts) => {
      const all = parts.join('');
      const isSaid = (word: string) =>
        names.canSound(word, all) === true || isSaidAbroad(word, all);
      return all.length > 3 && words.some(isSaid);
    });
  }
  const words: string[] = kind.plainWord(text.replace(/&/g, ' and ')).match(/[a-z\d]+/g) ?? [];
  const isIn = (all: string, some: string) => some.length > 3 && all.startsWith(some);
  const whole = words.join('');
  const short = words.filter((word) => word !== 'and' && word !== 'the').join('');
  return domains.some((parts) => {
    const all = parts.join('');
    return (
      [whole, short].some((one) => isIn(one, all) || isIn(all, one)) ||
      (parts.length > 1 && parts.every((part) => part.length > 2 && words.includes(part)))
    );
  });
}
