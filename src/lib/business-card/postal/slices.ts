/**
 * Japan Post's list of postal codes with every place in Japanese and in Latin
 * capitals (KEN_ALL_ROME.CSV), and its list of the offices that have a code of
 * their own (JIGYOSYO.CSV), cut into one small file for each first three
 * digits. Used while building; the page only reads the result.
 */
import { keyOf } from './address';
import { placeName } from './romaji';

/** Prefecture, then city or ward, then both in English. */
type City = [prefecture: string, city: string, english: string];

/** Every place whose postal code begins with the same three digits. */
export interface PostalSlice {
  cities: City[];
  /** The last four digits and what they stand for: which city, the town, the town in English. */
  codes: Record<string, [city: number, town: string, english: string][]>;
}

type Row = [
  code: string,
  prefecture: string,
  city: string,
  town: string,
  prefectureCapitals: string,
  cityCapitals: string,
  townCapitals: string,
];

/** The file cuts names after this many characters. */
const CUT = { kanji: 17, capitals: 35 };

const rowsOf = (csv: string): Row[] =>
  csv
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.replace(/^"|"$/g, '').split('","') as Row);

/** GUMMA KEN is how passports spell it; the prefecture itself says Gunma. */
const prefectureName = (capitals: string) =>
  capitals === 'GUMMA KEN' ? 'Gunma' : placeName('', capitals.replace(/ (?:KEN|TO|FU)$/, ''));

/** 町 and 村 have two readings each. The file cuts some of them off. */
const SUFFIXES: Record<string, string[]> = {
  市: ['shi'],
  区: ['ku'],
  郡: ['gun'],
  町: ['machi', 'cho'],
  村: ['mura', 'son'],
};
const CUT_OFF: Record<string, string> = { 市川三郷町: 'cho' };

/** 足柄下郡　箱根町 → Hakone-machi, Ashigarashimo-gun */
export function cityName(kanji: string, capitals: string): string {
  const words = capitals.split(' ');
  const parts = kanji.split('　').map((part) => {
    const suffixes = SUFFIXES[part.slice(-1)];
    const name = words.shift()!;
    if (!suffixes) return placeName(part, name);
    const written = words.shift()?.toLowerCase().replace('chou', 'cho') ?? '';
    const suffix =
      suffixes.find((s) => written && (s.startsWith(written) || written.startsWith(s))) ??
      CUT_OFF[part];
    if (!suffix) throw new Error(`${kanji}: no reading for ${part.slice(-1)} in ${capitals}`);
    const spelled = name === 'MINOO' ? 'Minoh' : placeName(part.slice(0, -1), name);
    // Yokohama and Kamakura go without their "City", Shibuya-ku needs its ward
    return suffix === 'shi' ? spelled : `${spelled}-${suffix}`;
  });
  return parts.reverse().join(', ');
}

/**
 * A town's name in both scripts. Two empty strings stand for "the rest of this
 * city", an empty second one for a name the file cut off, null for half a row.
 */
function townOf(row: Row, isTower: boolean): [town: string, english: string] | null {
  let [, , , town, , , capitals] = row;
  if (/^以下に掲載がない場合|の次に.*番地がくる|.一円$/.test(town)) return ['', ''];
  town = town.replace(/　?[（「〔].*$/, '');
  capitals = capitals.replace(/ ?[(<[].*$/, '');
  // a long note runs on over several rows, and those say nothing about the town
  if (/[）」〕]/.test(town) || /^[\d.-]+$/.test(capitals)) return null;
  if (!town) return ['', ''];
  // 種市　第１５地割～第２１地割: the lots belong to the block number
  if (/地割/.test(town)) {
    town = town.replace(/　?第?[０-９].*$/, '');
    capitals = capitals.replace(/ ?(?:DAI)?\d.*$/, '');
  }
  if (isTower) {
    town = town.replace(/　.*$/, '');
    capitals = capitals.replace(/ .*$/, '');
  }
  if (/[、～]/.test(town) || !/^[A-Z0-9 '-]+$/.test(capitals)) return null;
  if (capitals.length === CUT.capitals) {
    // the first letters of MACHI or CHOU are still there, or the name can't be saved
    const end = /町$/.test(town) && /(MA?C?H?|CH?O?)$/.exec(capitals);
    if (!end) return [town, ''];
    capitals = capitals.slice(0, end.index) + (end[0][0] === 'M' ? 'MACHI' : 'CHOU');
  }
  return [town, placeName(town, capitals)];
}

const withoutNote = (row: Row) => row[1] + row[2] + row[3].replace(/（.*$/, '');

/** The place of a town in its slice, once each. */
function add(slices: Map<string, PostalSlice>, code: string, city: City, town?: [string, string]) {
  const [area, rest] = [code.slice(0, 3), code.slice(3)];
  if (!slices.has(area)) slices.set(area, { cities: [], codes: {} });
  const slice = slices.get(area)!;
  const known = slice.cities.findIndex(([p, c]) => p === city[0] && c === city[1]);
  const place = known < 0 ? slice.cities.push(city) - 1 : known;
  const towns = (slice.codes[rest] ??= []);
  if (town && !towns.some(([c, name]) => c === place && name === town[0]))
    towns.push([place, ...town]);
}

/** Only what says where an office is. Its name is in the list as well, and stays there. */
const officesOf = (csv: string) =>
  csv
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const cells = [...line.matchAll(/"([^"]*)"|[^,]+/g)].map(([all, quoted]) => quoted ?? all);
      const [, , , prefecture, city, town, block, code] = cells;
      return { prefecture, city, town, block, code };
    });

/**
 * Whoever gets much mail has a code of their own, and it stands for the town
 * they are in: 163-8001 is in 西新宿. This list has no Latin letters, so the
 * towns are looked up in the big one, however they are written there.
 */
function addOffices(slices: Map<string, PostalSlice>, csv: string): void {
  const nameOf = (city: string) => city.replace(/　/g, '');
  const cities = new Map<string, { city: City; towns: Map<string, [string, string]> }>();
  for (const slice of slices.values())
    for (const [place, town, english] of Object.values(slice.codes).flat()) {
      const city = slice.cities[place];
      const name = city[0] + nameOf(city[1]);
      if (!cities.has(name)) cities.set(name, { city, towns: new Map() });
      if (town) cities.get(name)!.towns.set(keyOf(town), [town, english]);
    }
  for (const { prefecture, city: name, town, block, code } of officesOf(csv)) {
    const found = cities.get(prefecture + name);
    if (!found) continue;
    const { city, towns } = found;
    /** The longest town that this begins with. 栄丘東通 is another one than 栄丘. */
    const townIn = (text: string, least: number) => {
      for (let end = text.length; end > 0; end--)
        if (end >= least || /\d/.test(text[end])) {
          const known = towns.get(text.slice(0, end));
          if (known) return known;
        }
      return undefined;
    };
    // 角館町 and 上野18 are the town 角館町　上野, and in Kyoto the street stands in front
    const inKyoto = name.startsWith('京都市') ? townIn(keyOf(block), 2) : undefined;
    // a town that the big list doesn't have: then the code says no more than the city
    const here = inKyoto ?? townIn(keyOf(town + block), keyOf(town).length) ?? ['', ''];
    add(slices, code, city, here);
  }
}

/** `offices` is the second list. Without it the codes of offices are unknown to the page. */
export function postalSlices(csv: string, offices = ''): Map<string, PostalSlice> {
  const rows = rowsOf(csv);
  // floors of a tower have codes of their own: the same name again and again
  const codes = new Map<string, Set<string>>();
  const towers = new Set<string>();
  for (const row of rows) {
    const name = withoutNote(row);
    codes.set(name, (codes.get(name) ?? new Set()).add(row[0]));
    if (/　.*（.*階/.test(row[3])) towers.add(name);
  }
  const isTower = (row: Row) =>
    towers.has(withoutNote(row)) ||
    (codes.get(withoutNote(row))!.size > 2 &&
      /　/.test(row[3]) &&
      (/　.*[ァ-ヶＡ-Ｚ]/.test(row[3]) || row[3].length === CUT.kanji));

  const slices = new Map<string, PostalSlice>();
  for (const row of rows) {
    const [code, prefecture, city, , prefectureCapitals, cityCapitals] = row;
    const english = cityName(city, cityCapitals).split(', ');
    // Kita-ku, Osaka: when city and prefecture share a name, once is enough
    const around = prefectureName(prefectureCapitals);
    if (english[english.length - 1] !== around) english.push(around);
    add(
      slices,
      code,
      [prefecture, city, english.join(', ')],
      townOf(row, isTower(row)) ?? undefined
    );
  }
  addOffices(slices, offices);
  return slices;
}
