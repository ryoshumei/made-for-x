/**
 * Single lines of a signature, and what they do to a person who is known
 * already: labels with everything people hang on them, what is said around the
 * facts, two things on one line, and words that look like something else.
 */
import { onlyWhole } from '../proofs/pasted';
import { readSignature } from '../signature';
import type { Part, Person } from '../types';
import { dropped } from './dropped';

const lines = (list: string): string[] => list.trim().split('\n');

const JAPAN: Person = {
  company: '株式会社フジモリ産業',
  dept: '営業部',
  title: '課長',
  name: '藤森 健太',
};
const ABROAD: Person = {
  ...{ company: 'Lindgren Pottery', companyEn: 'Lindgren Pottery', title: 'Head of Partnerships' },
  ...{ name: 'Maya Lindgren', roma: 'Maya Lindgren' },
};
const IN_JAPAN = ['株式会社フジモリ産業', '営業部 課長', '藤森 健太'];
const IN_LATIN = ['Maya Lindgren', 'Head of Partnerships', 'Lindgren Pottery'];
const isJapanese = (line: string) => /[ぁ-んァ-ヶ一-龠]/.test(line);

/** That a list knows the family name is another matter. */
function read(text: string) {
  const reading = readSignature(text);
  delete reading.person.family;
  return { ...reading, dropped: dropped(text, reading) };
}
const said = (text: string): Person => read(text).person;

// ---- labels

const VALUES: [part: Part, value: string, labels: string[]][] = [
  ['tel', '03-0000-0000', ['TEL', '電話', 'お電話', '電話番号']],
  ['mobile', '090-0000-0000', ['携帯', 'Mobile', '携帯番号']],
  ['fax', '03-0000-0001', ['FAX', 'ファックス']],
  ['mail', 'k.fujimori@example.co.jp', ['Mail', 'メール', 'E-mail']],
  ['url', 'https://example.co.jp', ['URL', 'HP', 'ホームページ']],
  ['addr', '東京都千代田区丸の内0-0-0', ['住所', '所在地', 'Address']],
];
const WRITTEN: ((label: string, value: string) => string)[] = [
  ...[
    'L:V',
    'L : V',
    'L：V',
    'L　V',
    'L\tV',
    'L　　　V',
    '【L】V',
    '［L］ V',
    '〔L〕V',
    '＜L＞V',
    '《L》V',
  ],
  ...['■L V', '■L：V', '・L　V', '* L: V', '- L: V', '◎L・・・V', 'L……V', 'L … V', 'L ････ V'],
  ...['L／V', 'L / V', 'L＝V', 'L→V', 'L ▶ V', 'L｜V', 'L ┃ V', 'L; V', 'L. V', 'L〜V', 'L - V'],
  ...[
    'L（会社）：V',
    'L（個人）：V',
    'L(業務用) V',
    '会社L：V',
    '個人L：V',
    'お店のL：V',
    '連絡先L：V',
  ],
].map((shape) => (label, value) => shape.replace('L', label).replace('V', value));

describe.each(VALUES)('the line for %s, %s', (part, value, labels) => {
  test.each(labels)('behind %s, however that is written', (label) => {
    for (const write of WRITTEN) {
      const line = write(label, value);
      const person = said([...IN_JAPAN, line].join('\n'));
      expect({ line, person }).toEqual({ line, person: { ...JAPAN, [part]: value } });
    }
  });
});

test.each<[line: string, parts: Person]>([
  ['TEL1：03-0000-0000', { tel: '03-0000-0000' }],
  ['電話① 03-0000-0000', { tel: '03-0000-0000' }],
  ['TEL1:03-0000-0000 TEL2:03-0000-0002', { tel: '03-0000-0000 / 03-0000-0002' }],
  ['T E L  03-0000-0000　F A X  03-0000-0001', { tel: '03-0000-0000', fax: '03-0000-0001' }],
  ['TEL)03-0000-0000　FAX)03-0000-0001', { tel: '03-0000-0000', fax: '03-0000-0001' }],
  ['TEL/FAX 03-0000-0000', { tel: '03-0000-0000', fax: '03-0000-0000' }],
  ['TEL/FAX: 03-0000-0000 / 03-0000-0001', { tel: '03-0000-0000', fax: '03-0000-0001' }],
  ['TEL 03-0000-0000（内線 12）', { tel: '03-0000-0000（内線 12）' }],
  ['社用携帯 090-0000-0000', { mobile: '090-0000-0000' }],
  [
    '090-0000-0000（携帯） 03-0000-0000（直通）',
    { tel: '03-0000-0000（直通）', mobile: '090-0000-0000' },
  ],
  ['Tel. +49 30 0000000 · Fax +49 30 0000001', { tel: '+49 30 0000000', fax: '+49 30 0000001' }],
  [
    'Büro: +49 30 0000000 | Mobil: +49 170 0000000',
    { tel: '+49 30 0000000', mobile: '+49 170 0000000' },
  ],
  [
    'Tél. +33 1 99 00 00 00 / Port. +33 6 39 98 00 00',
    { tel: '+33 1 99 00 00 00', mobile: '+33 6 39 98 00 00' },
  ],
  [
    'Telefone: +351 210 000 000 Telemóvel: +351 910 000 000',
    { tel: '+351 210 000 000', mobile: '+351 910 000 000' },
  ],
  ['Faks: +47 22 00 00 00', { fax: '+47 22 00 00 00' }],
  ['Факс: +380 44 000 0000', { fax: '+380 44 000 0000' }],
  [
    'O: (212) 555-0100 x12 | C: (917) 555-0101',
    { tel: '(212) 555-0100 x12', mobile: '(917) 555-0101' },
  ],
  [
    '电话：+86 21 0000 0000　传真：+86 21 0000 0001',
    { tel: '+86 21 0000 0000', fax: '+86 21 0000 0001' },
  ],
  ['전화 +82 2 0000 0000 팩스 +82 2 0000 0001', { tel: '+82 2 0000 0000', fax: '+82 2 0000 0001' }],
  ['店舗Instagram：@example.shop', { sns: 'Instagram @example.shop' }],
  ['Instagram - @example.shop', { sns: 'Instagram @example.shop' }],
  ['X（旧Twitter）：@example_shop', { sns: 'X @example_shop' }],
  ['Web/www.example.jp', { url: 'www.example.jp' }],
  ['Address UK: 0 High Street, Leeds LS0 0AA', { addr: '0 High Street, Leeds LS0 0AA' }],
  ['本社所在地：東京都千代田区丸の内0-0-0', { addr: '東京都千代田区丸の内0-0-0' }],
])('%s', (line, parts) => {
  const base = isJapanese(line) ? JAPAN : ABROAD;
  const person = said([...(isJapanese(line) ? IN_JAPAN : IN_LATIN), line].join('\n'));
  delete person.addrEn;
  expect(person).toEqual({ ...base, ...parts });
});

// ---- what is on no card

const NOTICES = lines(`
登録番号 T0000000000000
適格請求書発行事業者登録番号：T0000000000000
宅地建物取引業 東京都知事（0）第00000号
古物商許可証 第000000000000号／東京都公安委員会
有料職業紹介事業 13-ユ-000000
営業時間 10:00〜19:00（水曜定休）
定休日：月曜・第3火曜
受付時間：平日9時〜17時
営業　11:00〜19:00
営業／10時〜18時
受付　平日9:00-20:00　不定休
予約受付　毎日10:00〜18:00
店休日　第2・第4火曜
お休み　毎週月曜
CLOSE　隔週水曜
※土日祝日は休業いたします
渋谷駅から徒歩5分
みほん線「みほん駅」東口より徒歩3分
駐車場あり
完全予約制
お気軽にお問い合わせください！
創業五十年、これからも地域とともに。
ひと針ひと針、ていねいに。
笑顔あふれる毎日のために
変わらない味、変わらない笑顔
誠実・迅速・丁寧
全国対応・即日発送
印刷のことなら何でもご相談ください
★ただいま春のキャンペーン実施中★
11月5日（木）14:00～ オンラインセミナーを開催します
秋の味覚フェア 10/1〜10/31
新製品「ミホンX200」発売のお知らせ
第3回みほん展示会に出展します（ブースNo. A-12）
2号店がオープンしました！
2030年グッドみほん賞 受賞
ISO 9001 認証取得
プライバシーマーク取得済
本メールは送信者の意図した受信者のみを対象としています。
このメールに心当たりのない場合は、お手数ですが削除してください。
地球環境のため、印刷はお控えください。
CONFIDENTIAL: This e-mail is intended only for the person it is addressed to.
Please consider the environment before printing this email.
Follow us on Instagram
Free delivery on all orders over £30
By appointment only
Open Tuesday to Saturday, 10am - 5pm
I work part-time: Monday to Wednesday.
My working hours may not be your working hours.
Member of the Guild of Bookbinders
Trading as Lindgren & Daughters
Two brothers, one workshop
Winner, Best Bakery 2025
Fully insured. Free quotes.
VAT No. GB 000 0000 00
Registered in England and Wales No. 00000000
Languages: English, French
Pronouns: she/her
Sent from my iPhone
Besuchen Sie uns auf der Messe, Halle 5
Handwerk mit Herz seit 1952
Amtsgericht Musterstadt, HRB 000000
Ich arbeite nicht freitags.
Suivez-nous sur Instagram
Fermé le lundi
Fabrication artisanale
Calidad y confianza desde 1970
Síguenos en Instagram
Werkdagen: ma, di, do
Volg ons op LinkedIn
Följ oss på Facebook
欢迎关注我们的公众号
扫码添加微信
품질과 신뢰로 보답하겠습니다
`);

test.each(NOTICES)('on no line of the card, wherever it stands: %s', (line) => {
  const [around, base, fact, part] =
    isJapanese(line) || /\p{Script=Hangul}/u.test(line)
      ? [IN_JAPAN, JAPAN, 'TEL 03-0000-0000', { tel: '03-0000-0000' }]
      : [IN_LATIN, ABROAD, 'Tel. +44 20 7946 0000', { tel: '+44 20 7946 0000' }];
  const places = {
    above: [line, '', ...around, fact],
    between: [...around, line, fact],
    below: [...around, fact, line],
    framed: [...around, fact, '━━━━━━━━', line],
  };
  for (const [where, text] of Object.entries(places)) {
    const { person, asks, dropped } = read(text.join('\n'));
    const right = { where, person: { ...base, ...part }, asks: [], dropped: [] };
    expect({ where, person, asks, dropped }).toEqual(right);
  }
});

test.each<[line: string, part: Part]>([
  ['Teaching assistant', 'title'],
  ['Founding partner', 'title'],
  ['Member of the Board', 'title'],
  ['Mitglied der Geschäftsleitung', 'title'],
  ['Membre du comité de direction', 'title'],
  ['Award-winning photographer', 'title'],
  ['Building manager', 'title'],
  ['Chuyên viên tư vấn', 'title'],
  ['Studio Kern Inc.', 'company'],
  ['Brackenvalle Soc. Coop.', 'company'],
  ['我的书店', 'company'],
  ['北欧家具のソルト', 'company'],
  ['肉のはしもと', 'company'],
  ['オフィス凛', 'company'],
  ['認可保育園 ひだまり', 'company'],
  ['整体院 楽 -RAKU-', 'company'],
  ['弁護士法人あさひ', 'company'],
  ['みほん製作所有限会社', 'company'],
  ['知的財産部', 'dept'],
  ['リフォーム事業部', 'dept'],
  ['カスタマーサポートグループ', 'dept'],
  ['School of Law', 'dept'],
  ['代表取締役CEO', 'title'],
  ['調査役', 'title'],
  ['本部長代行', 'title'],
  ['中小企業診断士', 'title'],
  ['ヨガインストラクター', 'title'],
  ['大学3年', 'title'],
  ['Rue du 8 mai 0, 75008 Paris', 'addr'],
  ['The Pier, Isle of Tiree PA77 0AA', 'addr'],
])('sounds like something said, and is none: %s is the %s', (line, part) => {
  const text = isJapanese(line)
    ? `${line}\n藤森 健太\nTEL 03-0000-0000`
    : `Maya Lindgren\n${line}\nTel. +44 20 7946 0000`;
  expect(said(text)).toMatchObject({ [part]: line });
});

// ---- addresses

const ADDRESSES = lines(`
0000 Main Street, Suite 000 / Butler, PA 16001
00 Elm Street / Elko, NV 89801
0 King Street West, Toronto, ON M5H 0A0
P.O. Box 000, Station A, Fredericton, NB E3B 0A0
00 High Street, Leeds LS0 0AA
The Old Dairy, Church Lane, Ludlow SY8 0AA
0 George Street, Sydney NSW 2000
PO Box 000, Whanganui 4540
Industriestraße 0, 70565 Stuttgart
Hauptstrasse 00, 6004 Luzern
Mariahilfer Straße 0/12, 1060 Wien
00 rue de Bretagne, 75003 Paris
Château d'Estrées, 33000 Bordeaux
Avenue Louise 0, 1050 Bruxelles
Kerkstraat 0, 1017 GA Amsterdam
Pza. Ejemplo 0, bajo dcha., 48005 Bilbao (Bizkaia)
Via Roma 0, 10121 Torino (TO)
Travessa das Flores 0 r/c, 3000-000 Coimbra
Rua Augusta, 000 - Consolação, São Paulo - SP, 01304-000
Calle 00 No. 00-00, Bogotá
Calle Morelos 000, Col. Centro, 64000 Monterrey, N.L.
Vestergade 0, 8000 Aarhus C
Storgatan 0, 411 01 Göteborg
Karl Johans gate 0, 0154 Oslo
Mannerheimintie 0, 00100 Helsinki
ul. Długa 0/0, 80-831 Gdańsk
Dlouhá 0, 110 00 Praha 1
Fő utca 0, 1011 Budapest
Halıcılar Sk. No:00, Fatih/İstanbul
P.O. Box 000, P.C. 000, Muscat, Sultanate of Oman
Office 1204, Marina Tower, Dubai, United Arab Emirates
00 Independence Avenue, Ridge, Accra
0th Floor, Lotus Chambers, MG Road, Bengaluru 560001
00 Tampines Avenue 0, #00-00, Singapore 529000
Jl. Contoh No. 0, Jakarta 10110
Số 0, đường Trần Phú, Đà Nẵng
0/F, 00 Queen's Road Central, Hong Kong
0-0-0 Nakanoshima, Kita-ku, Osaka 530-0005, Japan
00 Insadong-gil, Jongno-gu, Seoul 03162
`);
test.each(ADDRESSES)('an address stays whole: %s', (typed) => {
  const address = typed.replace(' / ', ', ');
  const person = { name: 'Robin Falk', company: 'Fernway Systems Ltd', title: 'Project Manager' };
  const { name, company, title } = person;
  for (const written of new Set([typed.replace(' / ', '\n'), address])) {
    const first = [name, title, company, written, 'robin@fernway.example.com'];
    const last = [company, name, title, 'robin@fernway.example.com', written];
    for (const text of [first.join('\n'), last.join('\n')]) {
      const reading = readSignature(text);
      expect({ text, ...reading.person }).toMatchObject({ text, ...person, addr: address });
      expect(reading.asks).toEqual([]);
    }
  }
});

// ---- two things on one line

// ---- several numbers on one line

/** A and D are phones on a desk, B is a fax and C a phone in a pocket. */
const NUMBERS: Record<string, string> = {
  ...{ A: '03-0000-0001', B: '03-0000-0002', C: '090-0000-0003', D: '03-0000-0004' },
};
const inFull = (short: string) => short.replace(/[A-D](?![A-Za-z])/g, (one) => NUMBERS[one]);

describe('each number of a line keeps what was written to it, and nothing else', () => {
  test.each<[line: string, parts: Person]>([
    // the remark stands behind its number
    ['TEL A(代) C', { tel: 'A(代)', mobile: 'C' }],
    ['A(代) C', { tel: 'A(代)', mobile: 'C' }],
    ['TEL A（代表） FAX B', { tel: 'A（代表）', fax: 'B' }],
    ['TEL A（代表）/ D（直通）', { tel: 'A（代表） / D（直通）' }],
    ['TEL A（代表）、D（直通） FAX B', { tel: 'A（代表） / D（直通）', fax: 'B' }],
    ['TEL A 代表 / FAX B', { tel: 'A 代表', fax: 'B' }],
    ['TEL A 代表　FAX B', { tel: 'A 代表', fax: 'B' }],
    ['TEL A 直通 FAX B', { tel: 'A 直通', fax: 'B' }],
    ['TEL：A 代表　携帯：C', { tel: 'A 代表', mobile: 'C' }],
    ['電話 A 直通 / C', { tel: 'A 直通', mobile: 'C' }],
    ['電話 A 代表; C', { tel: 'A 代表', mobile: 'C' }],
    ['TEL A 代表 / D 直通', { tel: 'A 代表 / D 直通' }],
    ['TEL A（FAX兼） C', { tel: 'A（FAX兼）', mobile: 'C' }],
    // or in front of it
    ['代表 A 直通 D', { tel: 'A（代表） / D（直通）' }],
    ['代表：A　直通：D', { tel: 'A（代表） / D（直通）' }],
    ['（代）A（直）D', { tel: 'A（代表） / D（直通）' }],
    ['（代表）A （FAX）B', { tel: 'A（代表）', fax: 'B' }],
    ['携帯 C 直通 TEL A', { tel: 'A（直通）', mobile: 'C' }],
    ['FAX B 代表 TEL A', { tel: 'A（代表）', fax: 'B' }],
    // words in brackets, on either side
    ['(TEL) A (FAX) B', { tel: 'A', fax: 'B' }],
    ['（電話）A（FAX）B（携帯）C', { tel: 'A', mobile: 'C', fax: 'B' }],
    ['(T) A (F) B (M) C', { tel: 'A', mobile: 'C', fax: 'B' }],
    ['TEL)A FAX)B', { tel: 'A', fax: 'B' }],
    ['【TEL】A【FAX】B', { tel: 'A', fax: 'B' }],
    ['A（TEL） B（FAX）', { tel: 'A', fax: 'B' }],
    ['A (tel) B (fax) C (mobile)', { tel: 'A', mobile: 'C', fax: 'B' }],
    ['C（携帯）/A（代表）', { tel: 'A（代表）', mobile: 'C' }],
    ['A tel, B fax, C mobile', { tel: 'A', mobile: 'C', fax: 'B' }],
    ['B fax / A tel', { tel: 'A', fax: 'B' }],
    ['TEL A (FAX) B', { tel: 'A', fax: 'B' }],
    ['TEL A（携帯）C', { tel: 'A', mobile: 'C' }],
    ['TEL A（FAX B）', { tel: 'A', fax: 'B' }],
    ['TEL（03）0000-0001 FAX（03）0000-0002', { tel: '（03）0000-0001', fax: '（03）0000-0002' }],
    // one label for all of them
    ['TEL/FAX A / B', { tel: 'A', fax: 'B' }],
    ['TEL・FAX：A・B　携帯：C', { tel: 'A', mobile: 'C', fax: 'B' }],
    ['TEL/FAX：A（代）／B', { tel: 'A（代）', fax: 'B' }],
    ['FAX/TEL B / A', { tel: 'A', fax: 'B' }],
    ['TEL / 携帯 A / C', { tel: 'A', mobile: 'C' }],
    ['TEL/FAX A 携帯 C', { tel: 'A', mobile: 'C', fax: 'A' }],
    // a mobile phone called TEL makes room for the one on the desk
    ['TEL C / TEL A', { tel: 'A', mobile: 'C' }],
    ['TEL C / FAX B', { tel: 'C', fax: 'B' }],
    ['Office: A | Direct: D | Mobile: C', { tel: 'A / D (Direct)', mobile: 'C' }],
  ])('%s', (line, parts) => {
    const numbers = Object.entries(parts).map(([part, short]) => [part, inFull(short)]);
    for (const front of ['', '東京都千代田区丸の内0-0-0　']) {
      const text = [...IN_JAPAN, front + inFull(line)].join('\n');
      const reading = readSignature(text);
      const { person, rest } = onlyWhole(text, reading);
      expect(person).toEqual(reading.person);
      expect(person).toMatchObject(Object.fromEntries(numbers));
      expect(
        Object.keys(person)
          .filter((part) => /^(?:tel|mobile|fax)$/.test(part))
          .sort()
      ).toEqual(Object.keys(parts).sort());
      // what is on the card is not in the list as well
      expect(rest).toEqual([]);
    }
  });
});

test.each<[line: string, parts: Person]>([
  ['藤森 健太 株式会社フジモリ産業', { name: '藤森 健太', company: '株式会社フジモリ産業' }],
  ['藤森 健太 イラストレーター', { name: '藤森 健太', title: 'イラストレーター' }],
  ['藤森 健太 03-0000-0000', { name: '藤森 健太', tel: '03-0000-0000' }],
  ['藤森 健太 k.fujimori@example.co.jp', { name: '藤森 健太', mail: 'k.fujimori@example.co.jp' }],
  [
    '株式会社フジモリ産業 東京都千代田区丸の内0-0-0',
    { company: '株式会社フジモリ産業', addr: '東京都千代田区丸の内0-0-0' },
  ],
  [
    '株式会社フジモリ産業 Fujimori Industries Inc.',
    { company: '株式会社フジモリ産業', companyEn: 'Fujimori Industries Inc.' },
  ],
  ['イラストレーター https://example.jp', { title: 'イラストレーター', url: 'https://example.jp' }],
  ['TEL 03-0000-0000 営業時間 10:00〜19:00', { tel: '03-0000-0000' }],
  ['LINE ID：example-nail 完全予約制', { sns: 'LINE example-nail' }],
  ['部署：営業部 氏名：藤森 健太', { dept: '営業部', name: '藤森 健太' }],
  ['よろしくお願いします。 藤森 健太', { name: '藤森 健太' }],
  ['Anna Müller | Fernway Ltd', { name: 'Anna Müller', company: 'Fernway Ltd' }],
  ['Bäckerei Kern seit 1952', { company: 'Bäckerei Kern' }],
  ['Anna Müller, Architektin', { name: 'Anna Müller', title: 'Architektin' }],
  [
    'Anna Müller – Architektin – Kern & Partner GmbH',
    { name: 'Anna Müller', title: 'Architektin', company: 'Kern & Partner GmbH' },
  ],
  [
    'Holt Surveying Ltd • 00 King Street, Bristol BS1 0AA • 0117 496 0000',
    {
      company: 'Holt Surveying Ltd',
      addr: '00 King Street, Bristol BS1 0AA',
      tel: '0117 496 0000',
    },
  ],
  [
    'Fernway Ltd, 0 King Street, Bristol BS1 0AA',
    { company: 'Fernway Ltd', addr: '0 King Street, Bristol BS1 0AA' },
  ],
  [
    '0 Main Street, Denver, CO 80202 (303) 555-0101',
    { addr: '0 Main Street, Denver, CO 80202', tel: '(303) 555-0101' },
  ],
  ['8000 Aarhus C - +45 00 00 00 00', { addr: '8000 Aarhus C', tel: '+45 00 00 00 00' }],
  ['75012 Paris - Tél. +33 1 99 00 00 00', { addr: '75012 Paris', tel: '+33 1 99 00 00 00' }],
  ['Regards, Anna Müller', { name: 'Anna Müller' }],
  ['Thanks & Regards, Anna Müller', { name: 'Anna Müller' }],
  ['Mit freundlichen Grüßen Anna Müller', { name: 'Anna Müller' }],
  ['Kind regards Anna Müller', { name: 'Anna Müller' }],
  ['Med vennlig hilsen Kari Hansen', { name: 'Kari Hansen' }],
  ['CHAN Tai Man, Raymond', { name: 'Raymond CHAN Tai Man' }],
  ['Joost van den Berg', { name: 'Joost van den Berg' }],
  ['Rémi de la Fontenelle', { name: 'Rémi de la Fontenelle' }],
])('%s', (line, parts) => {
  const { person, dropped } = read(line);
  if (person.roma === person.name) delete person.roma;
  if (person.companyEn === person.company) delete person.companyEn;
  expect({ person, dropped }).toEqual({ person: parts, dropped: [] });
});

// ---- what nobody can know is asked

test.each<[what: string, text: string, asks: [kind: string, about?: string][]]>([
  ['a word nobody knows', '藤森 健太\nソラナミ\nTEL 03-0000-0000', [['what', 'ソラナミ']]],
  ['and one abroad', 'Maya Lindgren\nQuellwind\nTel. +44 20 7946 0000', [['what', 'Quellwind']]],
  [
    'a line below the address, which may be a house or a shop',
    '藤森 健太\n東京都千代田区丸の内0-0-0\nみなも\nTEL 03-0000-0000',
    [['what', 'みなも']],
  ],
  [
    'a second number that nothing explains',
    '藤森 健太\n03-0000-0000\n03-0000-0002',
    [['what', '03-0000-0002']],
  ],
  ['two people', '藤森 健太\n営業部 課長\n\n小室 美咲\n営業部 主任', [['person']]],
  [
    'two offices',
    '藤森 健太\n東京オフィス 東京都千代田区丸の内0-0-0 TEL 03-0000-0000\n大阪オフィス 大阪府大阪市北区梅田0-0-0 TEL 06-0000-0000',
    [['place']],
  ],
  ['two names in one line of a couple of words', 'カエデ\nモミジ', [['name']]],
])('asks about %s', (_, text, asks) => {
  const reading = readSignature(text);
  const asked = reading.asks.map(({ kind, about }) => (kind === 'what' ? [kind, about] : [kind]));
  expect(asked).toEqual(asks);
});
