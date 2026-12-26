/**
 * Japan Post writes place names in capitals with every long vowel spelled out
 * (HONGOU, OOSAKA). Signs, maps and passports don't: Hongo, Osaka. The two
 * differ by one rule, a second O or a U after an O or U is dropped, and one
 * exception: a U or O that begins the next word stays, as in Inoue (井 + 上).
 */

/** Kanji that can begin with a U or an O of their own, with those readings. */
const OWN_VOWEL: Record<string, string> = Object.fromEntries(
  (
    '内UCHI 上UE,UWA 植UE 浦URA 裏URA 梅UME 埋UME 海UMI 牛USHI 丑USHI 後USHIRO 氏UJI 打UCHI ' +
    '歌UTA 唄UTA 魚UO 薄USU 臼USU 碓USU 瓜URI 売URI 漆URUSHI 兎USAGI 鶯UGUISU 畝UNE 渦UZU ' +
    '浮UKI,UKE 受UKE 請UKE 姥UBA 潤URU 閏URU 嬉URE 雲UN 運UN 宇U 鵜U 卯U ' +
    '岡OKA 丘OKA 沖OKI 置OKI 起OKI,OKO 奥OKU 折ORI 織ORI 鬼ONI 落OCHI 越OCHI 音OTO 乙OTO,OTSU ' +
    '女ONNA,ONA 帯OBI 表OMOTE 面OMO 桶OKE 荻OGI 扇OUGI 長OSA 納OSA 親OYA 及OYO 押OSHI 忍OSHI ' +
    '追OI 老OI 笈OI 恩ON 温ON 御ON,O 斧ONO 大OO 王OU 尾O 緒O 小O 雄O 男O'
  )
    .split(' ')
    .map((entry) => [entry[0], entry.slice(1)])
);

/** Read as one word today, whatever they were once made of. */
const ONE_WORD = /青梅|青海|淡海|河内|錦織/g;

/** Kanji that hold a long O themselves: an O O in the name is most likely theirs. */
const LONG_O = /[大多遠通郡氷十鴻狼]/;

/** Whether the vowel at `i` begins the reading of a kanji inside the name. */
function beginsWord(kanji: string, capitals: string, i: number, isWhole: boolean): boolean {
  return [...kanji].some((k, at) => {
    // every kanji before and after this one needs a letter at least
    if (!at || at > i) return false;
    const room = capitals.length - i - (isWhole ? kanji.length - at - 1 : 0);
    return (OWN_VOWEL[k] ?? '')
      .split(',')
      .some(
        (reading) =>
          reading &&
          reading.length <= room &&
          capitals.startsWith(reading, i) &&
          (reading !== 'O' || !LONG_O.test(kanji))
      );
  });
}

/** HONGOU → HONGO. `isWhole`: the capitals spell all of the kanji, not only the first few. */
export function shortVowels(kanji: string, capitals: string, isWhole = true): string {
  const name = kanji.replace(ONE_WORD, (word) => '＿'.repeat(word.length));
  let out = '';
  for (let i = 0; i < capitals.length; i++) {
    const long = /O[OU]|UU/.test(capitals.slice(i - 1, i + 1)) && i > 0;
    // a vowel dropped just before can't lengthen the next one
    if (long && !beginsWord(name, capitals, i, isWhole)) continue;
    out += capitals[i];
  }
  return out;
}

const capital = (word: string) => word[0] + word.slice(1).toLowerCase();

/** 北一条西, KITA1-JOUNISHI → Kita 1-jo Nishi */
export function placeName(kanji: string, capitals: string): string {
  const names = kanji.split('　');
  return capitals
    .split(' ')
    .map((word, i, words) =>
      // 浦ノ内出見, URANOUCHI IZUMI: which kanji belong to which word is not said
      (names.length === words.length
        ? shortVowels(names[i], word)
        : shortVowels(kanji, word, false)
      )
        .replace(/(?<=[A-Z])(?=\d)/g, ' ')
        .replace(/(?<=\d-(?:JO|SEN|KU|GO|CHOME))(?=(?:NISHI|HIGASHI|MINAMI|KITA)\b)/g, ' ')
        .split(' ')
        .map((part) => (/^\d/.test(part) ? part.toLowerCase() : capital(part)))
        .join(' ')
    )
    .join(' ');
}
