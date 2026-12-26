/** A Japanese address in English, with the help of Japan Post's list. */
import { fold, isJapanese } from '../text';
import type { PostalSlice } from './slices';

export interface EnglishAddress {
  /** 3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan. Missing when the town isn't clear. */
  text?: string;
  /** Parts of the address that have no English here, most often the building's name. */
  left: string[];
  /** Set when the postal code and the address don't seem to belong together. */
  doubt?: {
    /** What the code stands for, such as 東京都渋谷区神南. Missing when the list doesn't have it. */
    means?: string;
  };
  /** The English address the person has already names another town. */
  isElsewhere?: true;
}

type City = PostalSlice['cities'][number];
type Town = PostalSlice['codes'][string][number];

/** One place, several ways to write it: 霞ヶ関 and 霞が関, 堀ノ内 and 堀之内. */
const SAME: Record<string, string> = Object.fromEntries(
  (
    'ヶが ケが ヵが ガが ノの 之の 乃の 龍竜 澤沢 濱浜 齋斎 斉斎 條条 嶋島 渕淵 曾曽 櫻桜 廣広 國国 ' +
    '榮栄 壽寿 檜桧 薮藪 蘆芦 籠篭 麴麹 祇祗 靱靭 瀧滝 鶯鴬 舘館 埜野 當当 圓円 惠恵'
  )
    .split(' ')
    .map(([from, to]) => [from, to])
);

const NUMERALS = '〇一二三四五六七八九';

/** 三十四 → 34 */
export function numberOf(kanji: string): number {
  const digits = (s: string) => Number([...s].map((c) => NUMERALS.indexOf(c)).join(''));
  if (!kanji.includes('十')) return digits(kanji);
  const [tens, ones] = kanji.split('十');
  return (digits(tens) || 1) * 10 + digits(ones);
}

/** Letters to compare by, and between which of them something of the text stands. */
interface Comparable {
  key: string;
  /** What the text says from one letter of the key up to another one. */
  between: (from: number, to?: number) => string;
}

function comparable(text: string): Comparable {
  const found: [letter: string, from: number, to: number][] = [];
  for (let i = 0; i < text.length; i++) {
    // 北三十四条西 and 北34条西
    const numeral = /^[一二三四五六七八九十]+(?=条|線|丁|番|号|区)/.exec(text.slice(i))?.[0];
    if (numeral) {
      const end = i + numeral.length;
      for (const digit of String(numberOf(numeral))) found.push([digit, i, end]);
      i = end - 1;
      continue;
    }
    // 本庄町大字本庄 is 本庄町　本庄 in the list
    const nothing = /^(?:大?字| )/.exec(text.slice(i))?.[0].length ?? 0;
    if (nothing) i += nothing - 1;
    else found.push([SAME[text[i]] ?? text[i], i, i + 1]);
  }
  const between = (from: number, to?: number) =>
    text.slice(from ? found[from - 1][2] : 0, to === undefined ? undefined : found[to]?.[1]);
  return { key: found.map(([letter]) => letter).join(''), between };
}

/** Two ways to write one place have the same key: 北１条西 and 北一条西. */
export const keyOf = (name: string): string => comparable(fold(name)).key;

/** Where the city's name ends in the address, or -1. The prefecture, a 郡 or 横浜市 may be left out. */
function afterCity(key: string, [prefecture, city]: City): number {
  const start = key.startsWith(prefecture) ? prefecture.length : 0;
  const parts = city.split('　').map(keyOf);
  const name = parts
    .map((_, i) => parts.slice(i).join(''))
    .find((written) => key.startsWith(written, start));
  return name === undefined ? -1 : start + name.length;
}

interface Match {
  town: Town;
  /** Where the town's name begins and ends in the comparable text. */
  from: number;
  to: number;
}

/** The town the address names, of those in `towns`. The longest name wins. */
function match(key: string, towns: Town[], cities: City[], where: 'next' | 'anywhere') {
  let best: Match | undefined;
  for (const town of towns) {
    const name = keyOf(town[1]);
    const city = afterCity(key, cities[town[0]]);
    // an address that doesn't name its city begins with the town
    if (city < 0 && (!name || where === 'anywhere')) continue;
    const start = Math.max(city, 0);
    const from = where === 'anywhere' ? key.indexOf(name, start) : start;
    if (from < 0 || !key.startsWith(name, from)) continue;
    if (!best || name.length > best.to - best.from) best = { town, from, to: from + name.length };
  }
  return best;
}

/** 1丁目2番3号, 1-2-3 or 123番地, at the start of what follows the town. Sakai counts in 丁. */
const BLOCK =
  /^[ ,]*(?:[一二三四五六七八九十]+(?=丁)|\d+)(?: ?(?:丁目?|番地?の?|番町|[-のノ]) ?\d+)*(?: ?(?:丁目?|番地?|号(?![室館])))?/;
/** An older name for the plot, between the town and the number. */
const PLOT = /^ *(?:字[^\d ]{1,8}|第\d+地割|[甲乙丙丁イロハニホ])(?= ?\d)/;

function numbersIn(block: string): string[] {
  return block.replace(/[一二三四五六七八九十]+/, (n) => String(numberOf(n))).match(/\d+/g) ?? [];
}

/** サンプルビル 3階 → 3F and what is left; B1F, 301号室 */
function insideOf(text: string): { floor: string; name: string } {
  const found: string[] = [];
  const take = (write: (n: string) => string) => (_: string, n: string) => {
    found.push(write(n));
    return ' ';
  };
  const name = text
    .replace(
      /(?:地下 ?|B)(\d+) ?(?:階|F(?![a-z]))/,
      take((n) => `B${n}F`)
    )
    .replace(
      /(\d+) ?(?:階|F(?![a-z]))/i,
      take((n) => `${n}F`)
    )
    .replace(
      /#?(\d+) ?号室/,
      take((n) => `#${n}`)
    )
    .replace(
      /(?<![\d-])#?(\d{3,4}) *$/,
      take((n) => `#${n}`)
    )
    .replace(/ +/g, ' ')
    .replace(/^[ ,()-]+|[ ,(-]+$/g, '');
  return { floor: found.join(' '), name };
}

/** One name in several spellings: Dōgenzaka, Dougenzaka, Dogen-zaka. */
const sound = (name: string): string =>
  name
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/o[ou]/g, 'o')
    .replace(/uu/g, 'u');

/** Whether an address in English names a town of this area that isn't the one it should be. */
function namesAnother(town: string, english: string, { cities, codes }: PostalSlice) {
  const text = sound(english);
  if (text.includes(sound(town))) return false;
  // 渋谷 is a town and a ward: Shibuya-ku says nothing about the town
  const areas = cities.map(([, , area]) => sound(area));
  return Object.values(codes)
    .flat()
    .map(([, , other]) => sound(other))
    .some(
      (other) => other.length > 3 && text.includes(other) && !areas.some((a) => a.includes(other))
    );
}

/** `own` is what the person has written in English themselves, if they have. */
export function englishAddress(
  address: string,
  code: string,
  slice: PostalSlice,
  own?: string
): EnglishAddress {
  const { cities, codes } = slice;
  const text = fold(address);
  const { key, between } = comparable(text);
  const here: Town[] = codes[code.slice(-4)] ?? [];
  const named = here.filter(([, town]) => town);

  const next = match(key, here, cities, 'next');
  // the town may be right and the code wrong, or the code belongs to a company
  const nearby = Object.values(codes)
    .flat()
    .filter(([city, town]) => town && afterCity(key, cities[city]) >= 0);
  const found =
    (next?.town[1] ? next : undefined) ??
    // Kyoto puts the street first: 四条通烏丸東入 長刀鉾町
    match(key, named, cities, 'anywhere') ??
    match(key, nearby, cities, 'next') ??
    match(
      key,
      nearby.filter(([city, town]) => cities[city][1].startsWith('京都市') && town.length > 2),
      cities,
      'anywhere'
    ) ??
    next;

  const result: EnglishAddress = { left: [] };
  const fits = found && (here.includes(found.town) || (next && !named.length));
  if (!fits) {
    const [first] = named.length ? named : here;
    const means = first && cities[first[0]].slice(0, 2).join('').replace(/　/g, '') + first[1];
    result.doubt = means ? { means: means + (named.length > 1 ? 'など' : '') } : {};
  }
  if (!found) return result;

  const [city, townInJapanese, town] = found.town;
  if (town && own && namesAnother(town, own, slice)) result.isElsewhere = true;
  let rest = between(found.to);
  // the list doesn't have this town, or not its reading
  if (townInJapanese ? !town : isJapanese(rest.trim().slice(0, 1))) return result;

  const plot = PLOT.exec(rest)?.[0] ?? '';
  const block = BLOCK.exec(rest.slice(plot.length))?.[0] ?? '';
  rest = rest.slice(plot.length + block.length);
  const { floor, name } = insideOf(rest);
  const street = between(Math.max(afterCity(key, cities[city]), 0), found.from);
  result.left = [street, plot, isJapanese(name) ? name : '']
    .map((part) => part.trim())
    .filter((part) => part && !/^大?字$/.test(part));

  const building = [isJapanese(name) ? '' : name, floor].filter(Boolean).join(' ');
  const numbers = numbersIn(block);
  const chome = numbers.length === 1 && /丁目$/.test(block);
  const plotAndTown = chome ? [town, `${numbers[0]}-chome`] : [numbers.join('-'), town];
  const area = cities[city][2];
  result.text = [
    building,
    ...(town ? [plotAndTown.filter(Boolean).join(' '), area] : [`${plotAndTown[0]} ${area}`]),
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ')
    .concat(` ${code}, Japan`);
  return result;
}
