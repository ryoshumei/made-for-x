/**
 * What people type, and what has to come out: on the front, on the back and in
 * the QR code. The ways of writing are not ours. They come from
 *
 *  - the lists of a reviewer who had not seen how the readers work;
 *  - public pages and signature templates; public offices are named at each
 *    group. Only the way of writing is theirs: digits are zeros, names are made up;
 *  - published lists: valid and invalid mail addresses (en.wikipedia.org/wiki/Email_address),
 *    links that have to match or not (mathiasbynens.be/demo/url-regex), Google's
 *    address formats (chromium-i18n.appspot.com/ssl-address/data).
 *
 * The phone library's own example numbers run through in lines.test.ts.
 */
import type { Ask } from '../lines';
import type { Field, Person } from '../types';

/** The line comes out as typed. */
export const SAME = '=';
/** `guess`: the English is marked to be checked. Any other mark is the question that is asked. */
export type Mark = 'guess' | Ask;

// ---- phone numbers: typed, front, back, what the code dials ('' for no number in it)

export type PhoneRow = [typed: string, front: string, back: string, dials: string, mark?: Mark];

const TOKYO = '+81 3-0000-0000';
const DIAL = '+81300000000';

export const PHONES: Record<string, PhoneRow[]> = {
  // the reviewer's list
  'grouped in every way': [
    ['03-0000-0000', SAME, TOKYO, DIAL],
    ['03.0000.0000', SAME, TOKYO, DIAL],
    ['03 0000 0000', SAME, TOKYO, DIAL],
    ['03 - 0000 - 0000', SAME, TOKYO, DIAL],
    ['(03)0000-0000', SAME, TOKYO, DIAL],
    ['(03) 0000-0000', SAME, TOKYO, DIAL],
    ['03(0000)0000', SAME, TOKYO, DIAL],
    ['0300000000', '03-0000-0000', TOKYO, DIAL],
    ['(03-0000-0000)', SAME, TOKYO, DIAL],
    ['０３－００００－００００', '03-0000-0000', TOKYO, DIAL],
    ['０３-００００-００００', '03-0000-0000', TOKYO, DIAL],
    ['（０３）００００－００００', '(03)0000-0000', TOKYO, DIAL],
    ['03ー0000ー0000', '03-0000-0000', TOKYO, DIAL],
    ['03‐0000‐0000', '03-0000-0000', TOKYO, DIAL],
    ['03–0000–0000', '03-0000-0000', TOKYO, DIAL],
    ['03−0000−0000', '03-0000-0000', TOKYO, DIAL],
    ['(090)0000-0000', SAME, '+81 90-0000-0000', '+819000000000'],
    ['０９０ー００００ー００００', '090-0000-0000', '+81 90-0000-0000', '+819000000000'],
    ['09000000000', '090-0000-0000', '+81 90-0000-0000', '+819000000000'],
  ],
  // lengths from www.soumu.go.jp/main_sosiki/joho_tsusin/top/tel_number
  'area codes of every length, and numbers that only work in Japan': [
    ['06-0000-0000', SAME, '+81 6-0000-0000', '+81600000000'],
    ['046-000-0000', SAME, '+81 46-000-0000', '+81460000000'],
    ['0466-00-0000', SAME, '+81 466-00-0000', '+81466000000'],
    ['04992-0-0000', SAME, '+81 4992-0-0000', '+81499200000'],
    ['050-0000-0000', SAME, '+81 50-0000-0000', '+815000000000'],
    ['0120-000-000', SAME, SAME, '0120000000'],
    ['0800-000-0000', SAME, SAME, '08000000000'],
    ['0570-00-0000', SAME, SAME, '0570000000'],
  ],
  // contact pages of firms with customers abroad
  'with the country’s code': [
    ['+81-3-0000-0000', SAME, TOKYO, DIAL],
    ['+81 3 0000 0000', SAME, TOKYO, DIAL],
    ['+81 (0)3-0000-0000', SAME, TOKYO, DIAL],
    ['+81 (0)3 0000 0000', SAME, TOKYO, DIAL],
    ['+81 (3) 0000 0000', SAME, TOKYO, DIAL],
    ['81-(0)3-0000-0000', SAME, TOKYO, DIAL],
    ['＋81.3.0000.0000', '+81.3.0000.0000', TOKYO, DIAL],
    ['+81300000000', TOKYO, TOKYO, DIAL],
    ['+813-0000-0000', SAME, TOKYO, DIAL],
    ['+81 03-0000-0000', SAME, TOKYO, DIAL],
    ['0081-3-0000-0000', SAME, TOKYO, DIAL],
    ['010-81-3-0000-0000', SAME, TOKYO, DIAL],
    ['+81 (0)90 0000 0000', SAME, '+81 90-0000-0000', '+819000000000'],
    ['+81(0)90 0000 0000', SAME, '+81 90-0000-0000', '+819000000000'],
    ['+1 (555) 010-0100', SAME, SAME, '+15550100100'],
    ['+44 (0)20 0000 0000', SAME, '+44 20 0000 0000', '+442000000000'],
    ['0044 20 0000 0000', SAME, '+44 20 0000 0000', '+442000000000'],
    ['+49 (0) 30 000000', SAME, '+49 30 000000', '+4930000000'],
    ['+82 10-0000-0000', SAME, SAME, '+821000000000'],
    ['+86 138 0000 0000', SAME, SAME, '+8613800000000'],
    ['+886-2-0000-0000', SAME, SAME, '+886200000000'],
    ['+852 0000 0000', SAME, SAME, '+85200000000'],
  ],
  // signature templates; www.city.sakai.lg.jp
  'with a label, which the design prints itself': [
    ['TEL 03-0000-0000', '03-0000-0000', TOKYO, DIAL],
    ['TEL：03-0000-0000', '03-0000-0000', TOKYO, DIAL],
    ['Tel. 03-0000-0000', '03-0000-0000', TOKYO, DIAL],
    ['電話：03-0000-0000', '03-0000-0000', TOKYO, DIAL],
    ['電話番号： 03-0000-0000', '03-0000-0000', TOKYO, DIAL],
    ['℡03-0000-0000', '03-0000-0000', TOKYO, DIAL],
    ['☎ 03-0000-0000', '03-0000-0000', TOKYO, DIAL],
    ['tel:+81-3-0000-0000', '+81-3-0000-0000', TOKYO, DIAL],
    ['フリーダイヤル 0120-000-000', '0120-000-000', '0120-000-000', '0120000000'],
  ],
  // the reviewer's list; www.mlit.go.jp/report/press/kanbo11_hh_000006.html
  'with a remark that has an English word of its own': [
    ['03-0000-0000（代表）', SAME, `${TOKYO} (Main)`, DIAL],
    ['03-0000-0000 (代表)', SAME, `${TOKYO} (Main)`, DIAL],
    ['03-0000-0000 (代)', SAME, `${TOKYO} (Main)`, DIAL],
    ['03-0000-0000㈹', '03-0000-0000(代)', `${TOKYO} (Main)`, DIAL],
    ['（代）03-0000-0000', SAME, `${TOKYO} (Main)`, DIAL],
    ['代表 03-0000-0000', SAME, `${TOKYO} (Main)`, DIAL],
    ['TEL（代表）03-0000-0000', '（代表）03-0000-0000', `${TOKYO} (Main)`, DIAL],
    ['03-0000-0000 (直通)', SAME, `${TOKYO} (Direct)`, DIAL],
    ['直通：03-0000-0000', SAME, `${TOKYO} (Direct)`, DIAL],
    ['本社（代表）03-0000-0000', SAME, `${TOKYO} (Head Office, Main)`, DIAL],
    ['03-0000-0000（FAX）', SAME, `${TOKYO} (FAX)`, DIAL],
    ['03-0000-0000（FAX兼用）', SAME, `${TOKYO} (Tel & Fax)`, DIAL],
    ['TEL/FAX 03-0000-0000', SAME, `${TOKYO} (Tel & Fax)`, DIAL],
    ['0120-000-000（フリーダイヤル）', SAME, '0120-000-000 (Toll-Free)', '0120000000'],
    ['+81 3 0000 0000 (Sales & Marketing)', SAME, `${TOKYO} (Sales & Marketing)`, DIAL],
    ['+81 3 0000 0000 (Chemicals/FCM)', SAME, `${TOKYO} (Chemicals/FCM)`, DIAL],
  ],
  'with an extension': [
    ['03-0000-0000（内線1234）', SAME, `${TOKYO} ext. 1234`, `${DIAL},1234`],
    ['03-0000-0000 (内線 123)', SAME, `${TOKYO} ext. 123`, `${DIAL},123`],
    ['03-0000-0000 内線123', SAME, `${TOKYO} ext. 123`, `${DIAL},123`],
    ['03-0000-0000（内線：123・124）', SAME, `${TOKYO} ext. 123, 124`, `${DIAL},123`],
    ['03-0000-0000（代表）内線12', SAME, `${TOKYO} ext. 12 (Main)`, `${DIAL},12`],
    ['03-0000-0000 内線12（直通）', SAME, `${TOKYO} ext. 12 (Direct)`, `${DIAL},12`],
    ['03-0000-0000 ext. 12', SAME, `${TOKYO} ext. 12`, `${DIAL},12`],
    ['03-0000-0000 x12', SAME, `${TOKYO} ext. 12`, `${DIAL},12`],
    ['tel:+81-3-0000-0000;ext=12', '+81-3-0000-0000;ext=12', `${TOKYO} ext. 12`, `${DIAL},12`],
    ['+1 (555) 010-0100 ext. 5', SAME, SAME, '+15550100100,5'],
    ['内線 123', SAME, 'ext. 123', ''],
  ],
  // www.city.okayama.jp/soshiki_list.html, www.city.sakai.lg.jp, www.city.chiyoda.lg.jp
  'with a remark nobody has put into English yet': [
    ['03-0000-0000（夕方受付）', SAME, `${TOKYO} (夕方受付)`, DIAL, 'guess'],
    ['03-0000-0000 平日のみ', SAME, `${TOKYO} (平日のみ)`, DIAL, 'guess'],
    ['03-0000-0000（営業部直通）', SAME, `${TOKYO} (Sales Department, Direct)`, DIAL, 'guess'],
    ['03-0000-0000 (平日10:00-18:00)', SAME, `${TOKYO} (平日10:00-18:00)`, DIAL, 'guess'],
    [
      '（広報担当）03-0000-0000　（広聴担当）03-0000-0001',
      '（広報担当）03-0000-0000 （広聴担当）03-0000-0001',
      `${TOKYO} (Public Relations) / +81 3-0000-0001 (広聴担当)`,
      DIAL,
      'guess',
    ],
    [
      '03-0000-0000、03-0000-0001（相談窓口）',
      SAME,
      `${TOKYO} / +81 3-0000-0001 (相談窓口)`,
      DIAL,
      'guess',
    ],
  ],
  // www.mlit.go.jp, www.city.chiyoda.lg.jp
  'several numbers: the code takes the first': [
    ['03-0000-0000 / 06-0000-0000', SAME, `${TOKYO} / +81 6-0000-0000`, DIAL],
    [
      '03-0000-0000 / 06-0000-0000 / 052-000-0000',
      SAME,
      `${TOKYO} / +81 6-0000-0000 / +81 52-000-0000`,
      DIAL,
    ],
    [
      'TEL : 03-0000-0000 / FAX : 03-0000-0001',
      '03-0000-0000 / FAX : 03-0000-0001',
      `${TOKYO} / +81 3-0000-0001 (FAX)`,
      DIAL,
    ],
    [
      '03-0000-0000（内線00000）　直通 03-0000-0001',
      '03-0000-0000（内線00000） 直通 03-0000-0001',
      `${TOKYO} ext. 00000 / +81 3-0000-0001 (Direct)`,
      `${DIAL},00000`,
    ],
    [
      '03-0000-0000（代表） 　 03-0000-0001（コールセンター）',
      '03-0000-0000（代表） 03-0000-0001（コールセンター）',
      `${TOKYO} (Main) / +81 3-0000-0001 (Call Center)`,
      DIAL,
    ],
  ],
  // without an area code: www.city.maizuru.kyoto.jp, www.city.chigasaki.kanagawa.jp, www.mlit.go.jp
  'not understood: as typed on both sides, in no code, and a question': [
    ['090-0000-000', SAME, SAME, '', 'phone'],
    ['03-0000-00000', SAME, SAME, '', 'phone'],
    ['+1 555 0100', SAME, SAME, '', 'phone'],
    ['110', SAME, SAME, '', 'phone'],
    ['なし', SAME, SAME, '', 'phone'],
    ['03・0000・0000', SAME, SAME, '', 'phone'],
    ['03-0000-0000～0002', SAME, SAME, '', 'phone'],
    ['03-0000-0000/0001', SAME, SAME, '', 'phone'],
    ['03-0000-0000 2026-12-24', SAME, SAME, '', 'phone'],
    ['3-0000-0000', SAME, SAME, '', 'area'],
    ['5000-0000', SAME, SAME, '', 'area'],
    ['60・0000', SAME, SAME, '', 'area'],
    ['（80）0000', SAME, SAME, '', 'area'],
    ['81-3-0000-0000', SAME, SAME, '', 'area'],
    ['138 0000 0000', SAME, SAME, '', 'area'],
    ['010-0000-0000', SAME, SAME, '', 'area'],
  ],
};

// ---- mail addresses: typed, both sides, the code

export type MailRow = [typed: string, both: string, code: string, mark?: Mark];

const LOCAL_64 = 'a'.repeat(64);

export const MAILS: Record<string, MailRow[]> = {
  'valid addresses, from the published list': [
    ['simple@example.com', SAME, SAME],
    ['very.common@example.com', SAME, SAME],
    ['FirstName.LastName@example.org', SAME, SAME],
    ['x@example.com', SAME, SAME],
    ['long.email-address-with-hyphens@and.subdomains.example.com', SAME, SAME],
    ['user.name+tag+sorting@example.com', SAME, SAME],
    ['name/surname@example.com', SAME, SAME],
    ['example@s.example', SAME, SAME],
    ['mailhost!username@example.org', SAME, SAME],
    ['user%example.com@example.org', SAME, SAME],
    ['user-@example.org', SAME, SAME],
  ],
  'valid as well, but no phone could use them from a code, or not addresses at all': [
    ['admin@example', SAME, '', 'mail'],
    ['" "@example.org', SAME, '', 'mail'],
    ['"jane..doe"@example.org', SAME, '', 'mail'],
    ['postmaster@[192.0.2.1]', SAME, '', 'mail'],
    ['éléonore@example.com', SAME, '', 'mail'],
    ['二ノ宮@例え.example.jp', SAME, '', 'mail'],
    ['abc.example.com', SAME, '', 'mail'],
    ['a@b@c@example.com', SAME, '', 'mail'],
    ['a"b(c)d,e:f;g<h>i[j\\k]l@example.com', SAME, '', 'mail'],
    ['just"not"right@example.com', SAME, '', 'mail'],
    ['this is"not\\allowed@example.com', SAME, '', 'mail'],
    [`${LOCAL_64}a@example.com`, SAME, '', 'mail'],
    ['i.like.underscores@but_they_are_not_allowed_in_this_part', SAME, '', 'mail'],
  ],
  // the reviewer's list, and the old addresses of Japanese phone companies
  'as they stand in signatures': [
    ['ｔａｒｏ＠ｅｘａｍｐｌｅ．ｃｏｍ', 'taro@example.com', 'taro@example.com'],
    ['oﬃce@example.com', 'office@example.com', 'office@example.com'],
    ['mailto:taro@example.com', 'taro@example.com', 'taro@example.com'],
    ['E-mail: taro@example.com', 'taro@example.com', 'taro@example.com'],
    ['メール：taro@example.com', 'taro@example.com', 'taro@example.com'],
    ['<taro@example.com>', 'taro@example.com', 'taro@example.com'],
    ['taro..x.@example.ne.jp', SAME, SAME],
    [`${LOCAL_64}@example.com`, SAME, SAME],
    ['a@example.com, b@example.com', SAME, 'a@example.com'],
    ['a@example.com / b@example.com', SAME, 'a@example.com'],
    ['taro[at]example.com', SAME, '', 'mail'],
    ['taro@example', SAME, '', 'mail'],
    ['taro @example.com', SAME, '', 'mail'],
    ['Taro <taro@example.com>', SAME, '', 'mail'],
  ],
};

// ---- web addresses: typed, both sides, the code

export type LinkRow = MailRow;

export const LINKS: Record<string, LinkRow[]> = {
  'links that have to match, from the published list': [
    ['http://example.com/blah_blah', 'example.com/blah_blah', SAME],
    ['http://example.com/blah_blah/', 'example.com/blah_blah', SAME],
    ['http://example.com/blah_blah_(wikipedia)', 'example.com/blah_blah_(wikipedia)', SAME],
    [
      'http://example.com/blah_blah_(wikipedia)_(again)',
      'example.com/blah_blah_(wikipedia)_(again)',
      SAME,
    ],
    ['http://www.example.com/wpstyle/?p=364', 'www.example.com/wpstyle/?p=364', SAME],
    [
      'https://www.example.com/foo/?bar=baz&inga=42&quux',
      'www.example.com/foo/?bar=baz&inga=42&quux',
      SAME,
    ],
    ['http://example.com/blah_(wikipedia)#cite-1', 'example.com/blah_(wikipedia)#cite-1', SAME],
    ['http://example.com/(something)?after=parens', 'example.com/(something)?after=parens', SAME],
    [
      'http://code.example.com/events/#&product=browser',
      'code.example.com/events/#&product=browser',
      SAME,
    ],
    ['http://j.example', 'j.example', SAME],
    [
      'http://example.com/?q=Test%20URL-encoded%20stuff',
      'example.com/?q=Test%20URL-encoded%20stuff',
      SAME,
    ],
    ['http://1337.example', '1337.example', SAME],
    ['http://a.b-c.example', 'a.b-c.example', SAME],
    ['http://a.b--c.example/', 'a.b--c.example', SAME],
    ['example.com', SAME, 'https://example.com'],
  ],
  'links that must not match, and some a card should not have': [
    ['http://', SAME, '', 'link'],
    ['http://.', SAME, '', 'link'],
    ['http://..', SAME, '', 'link'],
    ['http://../', SAME, '', 'link'],
    ['http://?', SAME, '', 'link'],
    ['http://??/', SAME, '', 'link'],
    ['http://#', SAME, '', 'link'],
    ['http://##/', SAME, '', 'link'],
    ['http://example.com?q=Spaces should be encoded', SAME, '', 'link'],
    ['//', SAME, '', 'link'],
    ['//a', SAME, '', 'link'],
    ['///a', SAME, '', 'link'],
    ['http:///a', SAME, '', 'link'],
    ['rdar://1234', SAME, '', 'link'],
    ['h://test', SAME, '', 'link'],
    ['http:// example.com', SAME, '', 'link'],
    [':// should fail', SAME, '', 'link'],
    ['http://example.com/foo(bar)baz quux', SAME, '', 'link'],
    ['ftp://example.com/baz', SAME, '', 'link'],
    ['http://-error-.invalid/', SAME, '', 'link'],
    ['http://-a.b.example', SAME, '', 'link'],
    ['http://a.b-.example', SAME, '', 'link'],
    ['http://192.0.2.1', SAME, '', 'link'],
    ['http://0.0.0.0', SAME, '', 'link'],
    ['http://1.1.1.1.1', SAME, '', 'link'],
    ['http://123.123.123', SAME, '', 'link'],
    ['http://3628126748', SAME, '', 'link'],
    ['http://.www.example.com/', SAME, '', 'link'],
    ['http://userid:password@example.com:8080', SAME, '', 'link'],
    ['http://userid@example.com', SAME, '', 'link'],
  ],
  // the reviewer's list; signature templates
  'as they stand in signatures': [
    ['https://example.co.jp', 'example.co.jp', SAME],
    ['Https://example.com/', 'example.com', 'https://example.com/'],
    ['HTTPS://Example.com', 'Example.com', 'https://example.com'],
    ['www.example.com/~sato', SAME, 'https://www.example.com/~sato'],
    ['ｈｔｔｐｓ：／／ｅｘａｍｐｌｅ．ｃｏｍ', 'example.com', 'https://example.com'],
    [
      'https://example.com/very/long/path/to/a/page?query=1&b=2#hash',
      'example.com/very/long/path/to/a/page?query=1&b=2#hash',
      SAME,
    ],
    ['URL：https://example.com/', 'example.com', 'https://example.com/'],
    ['HP: example.com', 'example.com', 'https://example.com'],
    ['ホームページ：https://example.com', 'example.com', 'https://example.com'],
    ['example.com / example.jp', SAME, 'https://example.com'],
    ['https://example.com、https://example.jp', 'example.com / example.jp', 'https://example.com'],
    [
      'https://例え.example.jp/パス',
      '例え.example.jp/パス',
      'https://xn--r8jz45g.example.jp/%E3%83%91%E3%82%B9',
    ],
    ['https://example.com/a b', SAME, '', 'link'],
    ['準備中', SAME, '', 'link'],
  ],
};

// ---- addresses: the postcode's line, the address, front, back ('' while there is no English)

export type AddressRow = [
  code: string,
  address: string,
  front: string,
  back: string,
  mark?: Mark | 'both',
];

const JINNAN = '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan';
const SHIBUYA = '東京都渋谷区神南0-0-0 3F';

export const ADDRESSES: Record<string, AddressRow[]> = {
  // the reviewer's list
  'one 〒, whatever was typed': [
    ['150-0041', SHIBUYA, `〒150-0041 ${SHIBUYA}`, JINNAN, 'guess'],
    ['1500041', SHIBUYA, `〒150-0041 ${SHIBUYA}`, JINNAN, 'guess'],
    ['〒150-0041', SHIBUYA, `〒150-0041 ${SHIBUYA}`, JINNAN, 'guess'],
    ['１５０－００４１', SHIBUYA, `〒150-0041 ${SHIBUYA}`, JINNAN, 'guess'],
    ['150-0041', `〒150-0041 ${SHIBUYA}`, `〒150-0041 ${SHIBUYA}`, JINNAN, 'guess'],
    ['', `〒150-0041 ${SHIBUYA}`, SAME, JINNAN, 'guess'],
    ['', `〒1500041${SHIBUYA}`, `〒150-0041 ${SHIBUYA}`, JINNAN, 'guess'],
    ['', `150-0041 ${SHIBUYA}`, `〒150-0041 ${SHIBUYA}`, JINNAN, 'guess'],
    ['', SHIBUYA, SAME, ''],
    ['150-0041', '', '〒150-0041', '150-0041, Japan'],
    ['', '150-0041', '〒150-0041', '150-0041, Japan'],
  ],
  'blocks and floors in every kind of digits and dashes': [
    [
      '150-0041',
      '東京都渋谷区神南１－２－３　みほんビル５Ｆ',
      '〒150-0041 東京都渋谷区神南1-2-3 みほんビル5F',
      '5F, 1-2-3 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
      'guess',
    ],
    ...['−', '‐', 'ー'].map(
      (dash): AddressRow => [
        '150-0041',
        `東京都渋谷区神南1${dash}2${dash}3 みほんビル5F`,
        '〒150-0041 東京都渋谷区神南1-2-3 みほんビル5F',
        '5F, 1-2-3 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
        'guess',
      ]
    ),
  ],
  // www.city.sakai.lg.jp (丁 without 目), www.city.osaka.lg.jp, www.jetro.go.jp
  'as public offices write them': [
    [
      '',
      '〒150-0041　東京都渋谷区神南一丁目0番0号',
      '〒150-0041 東京都渋谷区神南一丁目0番0号',
      '1-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
      'guess',
    ],
    [
      '',
      '〒590-0078 堺市堺区南瓦町0番0号　みほん会館0階',
      '〒590-0078 堺市堺区南瓦町0番0号 みほん会館0階',
      '0F, 0-0 Minamikawaramachi, Sakai-ku, Sakai, Osaka 590-0078, Japan',
      'guess',
    ],
    [
      '',
      '〒593-8324　堺市西区鳳東町0丁000',
      '〒593-8324 堺市西区鳳東町0丁000',
      '0-000 Otorihigashimachi, Nishi-ku, Sakai, Osaka 593-8324, Japan',
      'guess',
    ],
    [
      '',
      '〒590-0141　堺市南区桃山台0丁0-0',
      '〒590-0141 堺市南区桃山台0丁0-0',
      '0-0-0 Momoyamadai, Minami-ku, Sakai, Osaka 590-0141, Japan',
      'guess',
    ],
    [
      '',
      '〒530-0005　大阪市北区中之島0丁目0番00号',
      '〒530-0005 大阪市北区中之島0丁目0番00号',
      '0-0-00 Nakanoshima, Kita-ku, Osaka 530-0005, Japan',
      'guess',
    ],
  ],
  // www.jetro.go.jp/en/jetro/worldwide/japan.html, guides to addresses in English
  'Japanese addresses in English keep their own order': [
    ['', 'Mihon Building, 6F 00-00, Akasaka 0-chome, Minato-ku, Tokyo 107-0052', SAME, SAME],
    ['', 'Wakaba 0-0-0, Mihamaku, Chiba, Chiba Prefecture, 261-0014, Japan', SAME, SAME],
    [
      '',
      '#0000, 00F, Mihon Bldg., 0-0-0 Nishi-Shinjuku, Shinjuku-ku, Tokyo 160-0023, JAPAN',
      SAME,
      SAME,
    ],
    ['', '0-0-0 Kyobashi Chuo-ku,Tokyo,Japan,104-0031', SAME, SAME],
    ['', '0th Floor, Mihon Plaza, 0-0-0 Marunouchi, Chiyoda-ku, Tokyo 100-0005, Japan', SAME, SAME],
    [
      '150-0041',
      '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo',
      '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041',
      '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041',
    ],
    ['150-0041', JINNAN, JINNAN, JINNAN],
  ],
  // the reviewer's list, and Google's address formats
  'addresses abroad: no 〒, and the code where the country puts it': [
    ['10118', '1 Main Street, New York, NY', '1 Main Street, New York, NY 10118', SAME],
    [
      '94043',
      '1 Main Street, Springfield, CA, USA',
      '1 Main Street, Springfield, CA 94043, USA',
      SAME,
    ],
    ['', '1 Main Street, Springfield, CA 94043, USA', SAME, SAME],
    ['EC1Y 8SY', '1 High Street, London, UK', '1 High Street, London EC1Y 8SY, UK', SAME],
    [
      'H3Z 2Y7',
      '1 Main Street, Montreal, QC, Canada',
      '1 Main Street, Montreal, QC H3Z 2Y7, Canada',
      SAME,
    ],
    [
      '2060',
      '1 Main Street, Sydney NSW, Australia',
      '1 Main Street, Sydney NSW 2060, Australia',
      SAME,
    ],
    ['238859', '1 Orchard Road, Singapore', '1 Orchard Road, Singapore 238859', SAME],
    ['50667', 'Große Straße 1, Köln, Deutschland', 'Große Straße 1, 50667 Köln, Deutschland', SAME],
    ['33380', '1 Grande Rue, Bordeaux, France', '1 Grande Rue, 33380 Bordeaux, France', SAME],
    [
      '1234 AB',
      'Dorpsstraat 1, Utrecht, Netherlands',
      'Dorpsstraat 1, 1234 AB Utrecht, Netherlands',
      SAME,
    ],
    [
      '50670',
      '1 Jalan Besar, Kuala Lumpur, Malaysia',
      '1 Jalan Besar, 50670 Kuala Lumpur, Malaysia',
      SAME,
    ],
    ['8340457', 'Calle Uno 1, Santiago, Chile', 'Calle Uno 1, 8340457 Santiago, Chile', SAME],
    ['9614303', '1 Main Street, Haifa, Israel', '1 Main Street, Haifa 9614303, Israel', SAME],
    ['', 'Số 1 Đường Lớn, Quận 1, TP. Hồ Chí Minh', SAME, SAME],
    ['200120', '上海市浦东新区世纪大道0号 88楼', '200120 上海市浦东新区世纪大道0号 88楼', ''],
    ['11000', '台北市信義區市府路0號', '11000 台北市信義區市府路0號', ''],
  ],
  'codes that can’t be right are a question': [
    ['100-1', '東京都千代田区千代田0-0', '100-1 東京都千代田区千代田0-0', '', 'postcode'],
    ['abc', '東京都千代田区千代田0-0', 'abc 東京都千代田区千代田0-0', '', 'postcode'],
    ['150-0042', `〒150-0041 ${SHIBUYA}`, `〒150-0041 ${SHIBUYA}`, JINNAN, 'both'],
    ['100-0001', '150-0041', '〒150-0041', '150-0041, Japan', 'postcodes'],
    [
      '150-0041',
      '0-0-0 Akasaka, Minato-ku, Tokyo 107-0052',
      '0-0-0 Akasaka, Minato-ku, Tokyo 107-0052',
      SAME,
      'postcodes',
    ],
  ],
};

// ---- names: typed, its Latin letters and its reading if given, the back, the seal

export type NameRow = [
  name: string,
  given: Pick<Person, 'roma' | 'yomi'>,
  back: string,
  seal: string,
  mark?: Mark,
];

export const NAMES: Record<string, NameRow[]> = {
  // the reviewer's list
  'names in Japanese': [
    ['佐藤 健一', { yomi: 'さとう けんいち' }, 'Kenichi Sato', '佐藤', 'guess'],
    ['佐藤 健一', { yomi: 'ｻﾄｳ ｹﾝｲﾁ' }, 'Kenichi Sato', '佐藤', 'guess'],
    ['佐藤 健一', { roma: 'Kenichi Sato' }, 'Kenichi Sato', '佐藤'],
    ['佐藤 健一', {}, '', '佐藤'],
    ['乙 一', {}, '', '乙'],
    ['森', {}, '', '森'],
    ['久保田千景', {}, '', '久保田千景', 'family'],
    ['五百旗頭 小太郎左衛門', {}, '', '五百旗頭'],
    ['佐々木 々', {}, '', '佐々木'],
    ['いすゞ みすゞ', {}, 'Misuzu Isuzu', 'いすゞ', 'guess'],
    ['さくら', {}, 'Sakura', 'さくら', 'guess'],
    ['葛󠄁城 誠', {}, '', '葛󠄁城'],
    ['𡈽屋 𣘺子', {}, '', '𡈽屋'],
  ],
  'names in both scripts': [
    ['田中 マリア Smith', { roma: 'Maria Tanaka Smith' }, 'Maria Tanaka Smith', '田中'],
    ['ジョン・F・ケラー', { roma: 'John F. Keller' }, 'John F. Keller', 'ジョン'],
    ['Kim 太郎', { roma: 'Taro Kim' }, 'Taro Kim', 'K'],
    ['林 Анна さくら', { roma: 'Anna Hayashi' }, 'Anna Hayashi', '林'],
  ],
  // the reviewer's list; www.w3.org/International/questions/qa-personal-names
  'names in other letters are their own English': [
    ['Alexandre Dubois', {}, SAME, 'AD'],
    ['de la Cruz', {}, SAME, 'DC'],
    ['J. R. R. Tolliver', {}, SAME, 'JT'],
    ["D'Angelo O'Neal", {}, SAME, 'DO'],
    ['Zoë Łukasiewicz-O’Connor', {}, SAME, 'ZŁ'],
    ['İbrahim Şahin', {}, SAME, 'İŞ'],
    ['Đặng Hữu Phước', {}, SAME, 'ĐP'],
    ['Ștefan Țepeș', {}, SAME, 'ȘȚ'],
    ['Иван Петров', {}, SAME, 'ИП'],
    ['Γιώργος Παπαδόπουλος', {}, SAME, 'ΓΠ'],
    ['Ng', {}, SAME, 'N'],
    ['Mary-Jane Watson-Parker-Osborn Jr.', {}, SAME, 'MW'],
  ],
};

// ---- accounts: typed, front, back ('' while there is no English)

export type HandleRow = [typed: string, front: string, back: string];

export const HANDLES: HandleRow[] = [
  // the reviewer's list
  ['X: @abc / IG: @abc', SAME, SAME],
  ['Instagram @mihon_design_studio_tokyo', SAME, SAME],
  ['LINE ID：mihon', SAME, 'LINE ID: mihon'],
  ['@mihon', SAME, SAME],
  ['@みほん', SAME, ''],
  ['※完全予約制', SAME, ''],
  ['インスタ @mihon', SAME, 'Instagram @mihon'],
  ['X（旧Twitter）@mihon', SAME, 'X @mihon'],
  ['公式LINE：@mihon', SAME, 'Official LINE @mihon'],
];

// ---- words: typed, back ('' while there is no English)

export type WordRow = [
  field: Extract<Field, 'company' | 'dept' | 'title'>,
  typed: string,
  back: string,
  mark?: Mark,
];

export const WORDS: WordRow[] = [
  // a company's English name is never made up
  ['company', '株式会社みほん', ''],
  ['company', '(株)みほん', ''],
  ['company', 'みほん’s Café', ''],
  ['company', 'R&D “みほん” センター', ''],
  ['company', 'Mihon Design Laboratory', SAME],
  ['dept', '営業部', 'Sales Department', 'guess'],
  ['dept', '第2営業部', 'Sales Department 2', 'guess'],
  ['dept', '第２営業部', 'Sales Department 2', 'guess'],
  ['dept', 'R&D センター 第1グループ', ''],
  ['title', '課長', 'Manager', 'guess'],
  ['title', '代表', 'Representative', 'guess'],
  ['title', '代表取締役社長', 'President & CEO', 'guess'],
  ['title', '代表取締役 / CEO', 'Representative Director / CEO', 'guess'],
  ['title', '取締役副社長 兼 COO', 'Vice President & COO', 'guess'],
  ['title', '一級建築士 / 宅地建物取引士', ''],
  ['title', 'constructor', SAME],
  ['title', 'Managing Director, Asia–Pacific', SAME],
  ['title', 'Oﬃce Manager', 'Office Manager'],
];

// ---- characters: typed, drawn

export const LETTERS: [field: Field, typed: string, drawn: string][] = [
  // the reviewer's list: ligatures, radicals copied from a PDF, narrow kana, combining marks
  ['name', 'Griﬃth Oﬃcer', 'Griffith Officer'],
  ['name', 'Soﬁa Raﬀin', 'Sofia Raffin'],
  ['name', '⼾田 ⾧⾕川', '戸田 長谷川'],
  ['name', '神⼾ ⿊⽥', '神戸 黒田'],
  ['name', '⻤塚 ⻝', '鬼塚 食'],
  ['name', '⻘⽊ ⻑', '青木 長'],
  ['name', 'ｻﾄｳ ｹﾝｲﾁ', 'サトウ ケンイチ'],
  ['name', 'ﾊﾟｳﾛ ﾀﾞ･ｼﾙﾊﾞ', 'パウロ ダ・シルバ'],
  ['name', 'Jose\u0301 Nun\u0303ez', 'José Nuñez'],
  ['name', '佐藤\u180e健一', '佐藤健一'],
  ['name', '佐藤\u2028健一\u2029', '佐藤 健一'],
  ['name', '\u202e佐藤\u202c 太郎', '佐藤 太郎'],
  // and what must stay as it is: these are different letters to the person who has them
  ['name', '𡈽屋 𣘺子', '𡈽屋 𣘺子'],
  ['name', '㐂寿 廣瀨', '㐂寿 廣瀨'],
  ['name', '隆田 神', '隆田 神'],
  ['name', '𩸽 𠮟', '𩸽 𠮟'],
  // words squeezed into one square print far too small
  ['company', '㈱みほん', '(株)みほん'],
  ['company', 'みほん商店㍿', 'みほん商店株式会社'],
  ['company', '株式会社\r\nみほん\t東京', '株式会社 みほん 東京'],
  ['company', '株式会社辻󠄀商店', '株式会社辻󠄀商店'],
];

/** Lines no typeface of ours can set: which characters the card has to name. */
export const UNPRINTABLE: [person: Person, field: Field, chars: string[]][] = [
  [{ name: 'محمد علي' }, 'name', [...new Set('محمدعلي')]],
  [{ name: 'דוד כהן', roma: 'David Cohen' }, 'name', [...new Set('דודכהן')]],
  [{ name: '森', addr: '서울특별시 강남구 0' }, 'addr', [...new Set('서울특별시강남구')]],
  [{ name: '山田 😀' }, 'name', ['😀']],
  [{ name: '森', company: '\uE000みほん' }, 'company', ['\uE000']],
  [{ name: '森', url: 'http://✪df.example/123' }, 'url', ['✪']],
  [{ name: '森', title: '代表👨\u200D👩\u200D👧' }, 'title', ['👨', '👩', '👧']],
  // an accent or a voicing mark without a letter to sit on, even where a typeface could draw it
  [{ name: '\u0301Anna Mori' }, 'name', ['\u0301']],
  [{ name: '森 \u3099はな' }, 'name', [' \u3099']],
];
