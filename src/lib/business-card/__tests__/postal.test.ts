import { nameInEnglish } from '../english';
import { englishAddress } from '../postal/address';
import { placeName } from '../postal/romaji';
import { cityName, postalSlices } from '../postal/slices';
import { RARE_NAMES } from './people';
import { OFFICES, ROWS, around } from './postal';

const slices = postalSlices(ROWS);
const inEnglish = (address: string, code: string) =>
  englishAddress(address, code, slices.get(code.slice(0, 3)) ?? { cities: [], codes: {} });

describe('place names as signs and maps spell them', () => {
  test.each([
    ['本郷', 'HONGOU', 'Hongo'],
    ['大手町', 'OOTEMACHI', 'Otemachi'],
    ['丸の内', 'MARUNOUCHI', 'Marunouchi'],
    ['井上', 'INOUE', 'Inoue'],
    ['松浦', 'MATSUURA', 'Matsuura'],
    ['豊岡', 'TOYOOKA', 'Toyooka'],
    ['青梅', 'OUME', 'Ome'],
    ['中央', 'CHUUOU', 'Chuo'],
    ['北一条西', 'KITA1-JOUNISHI', 'Kita 1-jo Nishi'],
    ['上賀茂　松本町', 'KAMIGAMO MATSUMOTOCHOU', 'Kamigamo Matsumotocho'],
    ['浦ノ内出見', 'URANOUCHI IZUMI', 'Uranouchi Izumi'],
  ])('%s: %s → %s', (kanji, capitals, name) => expect(placeName(kanji, capitals)).toBe(name));

  test.each([
    ['渋谷区', 'SHIBUYA KU', 'Shibuya-ku'],
    ['横浜市　西区', 'YOKOHAMA SHI NISHI KU', 'Nishi-ku, Yokohama'],
    ['足柄下郡　箱根町', 'ASHIGARASHIMO GUN HAKONE MACHI', 'Hakone-machi, Ashigarashimo-gun'],
    ['箕面市', 'MINOO SHI', 'Minoh'],
    ['九戸郡　洋野町', 'KUNOHE GUN HIRONO CHOU', 'Hirono-cho, Kunohe-gun'],
  ])('%s: %s → %s', (kanji, capitals, name) => expect(cityName(kanji, capitals)).toBe(name));
});

describe('an address in English', () => {
  test.each([
    ['東京都渋谷区神南0-0-0 3F', '150-0041', '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo'],
    ['渋谷区神南０−０−０　３階', '150-0041', '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo'],
    ['神南0-0-0', '150-0041', '0-0-0 Jinnan, Shibuya-ku, Tokyo'],
    ['千代田区丸ノ内0丁目0番0号 地下1階', '100-0005', 'B1F, 0-0-0 Marunouchi, Chiyoda-ku, Tokyo'],
    ['東京都千代田区霞ヶ関0-0-0 5F', '100-6005', '5F, 0-0-0 Kasumigaseki, Chiyoda-ku, Tokyo'],
    ['大阪府大阪市北区梅田0-0-0', '530-0001', '0-0-0 Umeda, Kita-ku, Osaka'],
    [
      '神奈川県横浜市西区みなとみらい二丁目0番0号 1201号室',
      '220-0012',
      '#1201, 2-0-0 Minatomirai, Nishi-ku, Yokohama, Kanagawa',
    ],
    ['箱根町元箱根0', '250-0522', '0 Motohakone, Hakone-machi, Ashigarashimo-gun, Kanagawa'],
    [
      '北海道札幌市中央区北1条西0丁目',
      '060-0001',
      'Kita 1-jo Nishi 0-chome, Chuo-ku, Sapporo, Hokkaido',
    ],
    ['群馬県前橋市大手町0-0', '371-0026', '0-0 Otemachi, Maebashi, Gunma'],
    ['東京都渋谷区神南0-0-0 Mihon Bldg. 3F', '150-0041', undefined],
  ])('%s', (address, code, english) => {
    const said = english ?? 'Mihon Bldg. 3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo';
    expect(inEnglish(address, code)).toEqual({ text: `${said} ${code}, Japan`, left: [] });
  });

  test.each([
    ['東京都渋谷区神南0-0-0 ネッコビル3F', '150-0041', ['ネッコビル']],
    [
      '京都市下京区四条通烏丸東入長刀鉾町0番地 四条みほんビル 201',
      '600-8008',
      ['四条通烏丸東入', '四条みほんビル'],
    ],
    ['岩手県九戸郡洋野町種市第15地割0-0', '028-7915', ['第15地割']],
  ])('%s: names what it left out', (address, code, left) => {
    const said = inEnglish(address, code);
    expect(said).toMatchObject({ left });
    expect(said.text).not.toMatch(/[^ -~]/);
  });

  test.each<[english: string, isElsewhere: boolean]>([
    ['0-0-0 Dogenzaka, Shibuya-ku, Tokyo', false],
    ['0-0-0 DŌGENZAKA, SHIBUYA-KU, TOKYO', false],
    ['Dougen-zaka 0-0-0, Shibuya, Tokyo', false],
    // a short form says less, not something else
    ['Shibuya-ku, Tokyo 150-0043, Japan', false],
    ['0-0-0 Jinnan, Shibuya-ku, Tokyo', true],
    ['Jin-nan 0-0-0, Shibuya-ku, Tokyo', true],
  ])('the person’s own English for 道玄坂: %s', (english, isElsewhere) => {
    const found = englishAddress('東京都渋谷区道玄坂0-0-0', '150-0043', around('150')!, english);
    expect(!!found.isElsewhere).toBe(isElsewhere);
  });

  test('a code for another town is doubted, and the town is still right', () => {
    expect(inEnglish('東京都渋谷区道玄坂0-0-0', '150-0041')).toEqual({
      text: '0-0-0 Dogenzaka, Shibuya-ku, Tokyo 150-0041, Japan',
      left: [],
      doubt: { means: '東京都渋谷区神南' },
    });
    expect(inEnglish('大阪府大阪市北区梅田0-0-0', '150-0041')).toEqual({
      left: [],
      doubt: { means: '東京都渋谷区神南' },
    });
  });

  test('a code that is not in the list: a company may have one of its own', () => {
    expect(inEnglish('東京都渋谷区神南0-0-0', '150-8000')).toEqual({
      text: '0-0-0 Jinnan, Shibuya-ku, Tokyo 150-8000, Japan',
      left: [],
      doubt: {},
    });
    expect(inEnglish('東京都渋谷区神南0-0-0', '999-9999')).toEqual({ left: [], doubt: {} });
  });

  test('a town whose reading the list cuts off gets no invented one', () => {
    const [[, town, english]] = slices.get('601')!.codes['8166'];
    expect([town, english]).toEqual(['上鳥羽塔ノ森　下開ノ内', '']);
    expect(inEnglish('京都市南区上鳥羽塔ノ森下開ノ内0', '601-8166').text).toBeUndefined();
  });
});

describe('offices with a code of their own', () => {
  const withOffices = postalSlices(ROWS, OFFICES);
  const inEnglishThere = (address: string, code: string) =>
    englishAddress(address, code, withOffices.get(code.slice(0, 3))!);

  test.each([
    ['東京都渋谷区神南0-0-0', '150-8901', '0-0-0 Jinnan, Shibuya-ku, Tokyo'],
    [
      '札幌市中央区北一条西0丁目0番地',
      '060-8999',
      '0-0 Kita 1-jo Nishi, Chuo-ku, Sapporo, Hokkaido',
    ],
    // the list writes the street where the town should be
    ['京都市下京区長刀鉾町0番地', '600-8999', '0 Naginatabokocho, Shimogyo-ku, Kyoto'],
    ['佐賀県佐賀市本庄町大字本庄0番地', '840-8999', '0 Honjomachi Honjo, Saga'],
    ['佐賀市本庄町本庄0', '840-8999', '0 Honjomachi Honjo, Saga'],
  ])('%s（%s）', (address, code, english) => {
    expect(inEnglishThere(address, code)).toEqual({ text: `${english} ${code}, Japan`, left: [] });
  });

  test('another town than the one of the office is still doubted', () => {
    const { doubt } = inEnglishThere('東京都渋谷区道玄坂0-0-0', '150-8901');
    expect(doubt).toEqual({ means: '東京都渋谷区神南' });
  });

  test('a town that only this list has: the code says no more than the city', () => {
    expect(inEnglishThere('岩手県九戸郡洋野町中野第1地割0', '028-7999')).toEqual({ left: [] });
    expect(inEnglishThere('東京都渋谷区道玄坂0-0-0', '150-8902').doubt).toBeUndefined();
    const { doubt } = inEnglishThere('岩手県盛岡市見本町0-0', '028-7999');
    expect(doubt).toEqual({ means: '岩手県九戸郡洋野町' });
  });

  test('a code that is in neither list', () => {
    expect(inEnglishThere('東京都渋谷区神南0-0-0', '150-8000').doubt).toEqual({});
  });

  test('no names, and nothing else of the towns has changed', () => {
    expect(JSON.stringify([...withOffices])).not.toMatch(/見本|みほん|ﾐﾎﾝ/);
    for (const [area, { codes }] of slices)
      expect(withOffices.get(area)!.codes).toMatchObject(codes);
  });
});

test.each([
  // 大字 and 字 may stand in the middle of a name, and the list has them nowhere
  ['佐賀県佐賀市本庄町大字本庄0番地', '840-0027', '0 Honjomachi Honjo, Saga', []],
  ['佐賀市大字本庄町字本庄0番地', '840-0027', '0 Honjomachi Honjo, Saga', []],
  [
    '岩手県九戸郡洋野町種市字中央0番地',
    '028-7915',
    '0 Taneichi, Hirono-cho, Kunohe-gun, Iwate',
    ['字中央'],
  ],
])('%s', (address, code, english, left) => {
  expect(inEnglish(address, code)).toEqual({ text: `${english} ${code}, Japan`, left });
});

describe('a name in English from its reading', () => {
  test.each([
    ['佐藤 健一', 'さとう けんいち', 'Kenichi Sato'],
    ['山田 太郎', 'ヤマダ タロウ', 'Taro Yamada'],
    ['大野 優', 'おおの ゆう', 'Yu Ono'],
    ['井上 香', 'いのうえ かおり', 'Kaori Inoue'],
    ['松浦 京子', 'まつうら きょうこ', 'Kyoko Matsuura'],
    ['難波 新平', 'なんば しんぺい', 'Shimpei Namba'],
    ['服部 八千代', 'はっとり やちよ', 'Yachiyo Hattori'],
    ['八丁 凛', 'はっちょう りん', 'Rin Hatcho'],
    ['佐藤健一', 'サトウ ケンイチ', 'Kenichi Sato'],
    ['さくら', undefined, 'Sakura'],
    ['森', undefined, undefined],
    ['陳 美玲', 'チェン・メイリン', undefined],
    ['John Smith', 'ジョン・スミス', undefined],
    [RARE_NAMES.takahashi[0], 'たかはし のりこ', 'Noriko Takahashi'],
  ])('%s（%s）→ %s', (name, reading, english) => {
    expect(nameInEnglish(name, reading)).toBe(english);
  });
});
