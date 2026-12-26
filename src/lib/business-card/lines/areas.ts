/**
 * Which part of Japan a landline is in: 045 is Kanagawa, 06 Osaka and a corner
 * of Hyogo. Enough to see which of two numbers belongs to an address.
 */
const CODES = new Map(
  `01 北海道|0120|017 青森|018 秋田|019 岩手|022 宮城|023 山形|024 福島|025 新潟|026 長野|027 群馬|028 栃木,茨城|029 茨城
   03 東京|04 千葉,埼玉|042 東京,神奈川,埼玉|043 千葉|044 神奈川|045 神奈川|046 神奈川|047 千葉|0479 千葉,茨城|048 埼玉|049 埼玉|0499 東京
   052 愛知|053 静岡,愛知|054 静岡|055 山梨,静岡|056 愛知|057 岐阜|0570|058 岐阜|059 三重
   06 大阪,兵庫|072 大阪,兵庫|073 和歌山,三重|074 奈良,滋賀,京都|075 京都|076 石川,富山|077 滋賀,京都,福井|078 兵庫|079 兵庫
   082 広島,山口|083 山口|084 広島|085 島根,鳥取|086 岡山|087 香川|088 徳島,高知|089 愛媛
   092 福岡|0920 長崎|093 福岡|094 福岡|095 長崎,佐賀|096 熊本|097 大分|098 沖縄,宮崎|099 鹿児島|0990`
    .split(/[|\n]/)
    .map((entry): [string, string[]] => {
      const [code, areas = ''] = entry.trim().split(' ');
      return [code, areas.split(',').filter(Boolean)];
    })
);
const CITIES: Record<string, string> = {
  ...{ 札幌: '北海道', 仙台: '宮城', 横浜: '神奈川', 川崎: '神奈川', 名古屋: '愛知', 金沢: '石川' },
  ...{ 神戸: '兵庫', 梅田: '大阪', 難波: '大阪', 心斎橋: '大阪', 天神: '福岡', 博多: '福岡' },
  ...{ 北九州: '福岡', 那覇: '沖縄' },
  ...Object.fromEntries(
    '渋谷 新宿 銀座 池袋 恵比寿 目黒 品川 六本木 青山 表参道 原宿 代官山 浅草 上野 秋葉原 吉祥寺'
      .split(' ')
      .map((town) => [town, '東京'])
  ),
};
const PREFECTURES = [...new Set([...CODES.values()].flat())];

/** The prefectures a text names, with a city or by themselves: 大阪支店, 横浜市中区, 東京都… */
function areasIn(text: string): string[] {
  const inFull = /(?:東京都|北海道|(?:京都|大阪)府|[^\s\d]{2,3}県)/u.exec(text)?.[0];
  if (inFull) return [inFull.replace(/[都府県]$/, '')];
  const cities = Object.keys(CITIES).filter((city) => text.includes(city));
  if (cities.length) return cities.map((city) => CITIES[city]);
  return PREFECTURES.filter((name) => text.includes(name));
}

/** Where a landline is. None for a mobile, for 0120 and for a number from abroad. */
function areasOf(number: string): readonly string[] {
  if (/^\+(?!81)/.test(number)) return [];
  // 092-000-0000 is Fukuoka, 0920-00-0000 an island of Nagasaki
  const [first, ...more] = number
    .replace(/^\+81[ -]?(?:\(0\)[ -]?)?/, '0')
    .replace(/^\(/, '')
    .split(/[^\d]+/);
  const code = more.length ? first : first.slice(0, 4);
  return [4, 3, 2].map((length) => CODES.get(code.slice(0, length))).find((found) => found) ?? [];
}

/** Whether a number is where the text says. Often nobody can tell. */
export function isInArea(number: string, text: string): boolean | undefined {
  const [areas, named] = [areasOf(number), areasIn(text)];
  return areas.length && named.length ? named.some((name) => areas.includes(name)) : undefined;
}

/** 大阪支店 and 大阪府大阪市…: whether an office can be at an address, by its name. */
export function isSameArea(office: string, address: string): boolean | undefined {
  const city = Object.keys(CITIES).find((name) => office.includes(name));
  if (city && address.includes(city)) return true;
  const [one, two] = [office, address].map(areasIn);
  if (!one.length || !two.length) return undefined;
  const isThere = one.some((name) => two.includes(name));
  // 名古屋工場 and 愛知県津島市: perhaps
  return city && isThere ? undefined : isThere;
}
