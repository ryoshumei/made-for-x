/** A Japanese name in Latin letters from its reading, spelled as in Japanese passports. */
import { shortVowels } from '../postal/romaji';
import { isJapanese } from '../text';

const ROWS: [consonant: string, kana: string][] = [
  ['', 'あいうえお'],
  ['K', 'かきくけこ'],
  ['S', 'さ_すせそ'],
  ['T', 'た__てと'],
  ['N', 'なにぬねの'],
  ['H', 'はひ_へほ'],
  ['M', 'まみむめも'],
  ['Y', 'や_ゆ_よ'],
  ['R', 'らりるれろ'],
  ['W', 'わ____'],
  ['G', 'がぎぐげご'],
  ['Z', 'ざ_ずぜぞ'],
  ['D', 'だ__でど'],
  ['B', 'ばびぶべぼ'],
  ['P', 'ぱぴぷぺぽ'],
];
const KANA: Record<string, string> = {
  ...{ し: 'SHI', ち: 'CHI', つ: 'TSU', ふ: 'FU', じ: 'JI', ぢ: 'JI', づ: 'ZU' },
  ...{ を: 'O', ゐ: 'I', ゑ: 'E' },
};
for (const [consonant, kana] of ROWS)
  [...kana].forEach((k, i) => k !== '_' && (KANA[k] = consonant + 'AIUEO'[i]));

/** さとう → SATOU, or undefined for sounds Japanese names don't have. */
function capitals(kana: string): string | undefined {
  let out = '';
  for (let i = 0; i < kana.length; i++) {
    const small = /[ゃゅょ]/.exec(kana[i + 1] ?? '')?.[0];
    if (kana[i] === 'っ') continue;
    let sound: string | undefined = kana[i] === 'ん' ? 'N' : KANA[kana[i]];
    if (small && /[きしちにひみりぎじぢびぴ]/.test(kana[i])) {
      sound = `${sound!.slice(0, -1)}${/[しちじぢ]/.test(kana[i]) ? '' : 'Y'}${{ ゃ: 'A', ゅ: 'U', ょ: 'O' }[small]}`;
      if (kana[i - 1] === 'っ') sound = (sound[0] === 'C' ? 'T' : sound[0]) + sound;
      i++;
    } else if (sound && kana[i - 1] === 'っ') {
      sound = (sound[0] === 'C' ? 'T' : sound[0]) + sound;
    }
    if (!sound) return undefined;
    out += sound;
  }
  return out.replace(/N(?=[BMP])/g, 'M');
}

/**
 * 佐藤 健一, さとう けんいち → Kenichi Sato. Undefined when the reading isn't a
 * family name and a given name, or not a Japanese one (チェン・メイリン).
 */
export function nameInEnglish(name: string, reading = name): string | undefined {
  const parts = reading
    .replace(/[ァ-ヶヽヾ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    // いすゞ: the letter before it once more, voiced
    .replace(/([ぁ-ん])ゝ/g, '$1$1')
    .replace(/([ぁ-ん])ゞ/g, (_, c) => `${c}${c.normalize('NFD')[0]}\u3099`.normalize('NFC'))
    .split(' ');
  if (parts.length > 2 || !isJapanese(reading)) return undefined;
  const written = name.split(' ');
  const words = parts.map((part, i) => {
    const letters = capitals(part);
    const kanji = written.length === parts.length ? written[i] : name;
    const short = letters && shortVowels(kanji, letters);
    return short && short[0] + short.slice(1).toLowerCase();
  });
  return words.every(Boolean) ? words.reverse().join(' ') : undefined;
}
