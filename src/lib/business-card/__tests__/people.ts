import type { Field, Person, Side } from '../types';

/** Made-up people. Names, addresses and numbers can't belong to anyone. */
export const PEOPLE = {
  /** The three samples the styles were drawn with. */
  sato: {
    company: '株式会社みほん',
    companyEn: 'Mihon Inc.',
    dept: '営業部',
    title: '課長',
    name: '佐藤 健一',
    roma: 'Kenichi Sato',
    zip: '150-0041',
    addr: '東京都渋谷区神南0-0-0 3F',
    addrEn: '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041',
    tel: '03-0000-0000',
    mobile: '090-0000-0000',
    mail: 'k.sato@example.co.jp',
    url: 'https://example.co.jp',
  },
  hayashi: {
    title: 'イラストレーター',
    name: '林 さくら',
    roma: 'Sakura Hayashi',
    mail: 'sakura@example.com',
    url: 'https://sakura.example.com',
  },
  chen: {
    title: 'エンジニア',
    name: '陳 美玲',
    yomi: 'チェン・メイリン',
    roma: 'Chen Meiling',
    mobile: '080-0000-0000',
    mail: 'mei@example.com',
  },
  /** A typical company signature. */
  yamada: {
    company: '株式会社サンプル商事',
    companyEn: 'Sample Trading Co., Ltd.',
    dept: '第一営業部',
    title: '主任',
    name: '山田 太郎',
    yomi: 'ヤマダ タロウ',
    roma: 'Taro Yamada',
    zip: '100-0001',
    addr: '東京都千代田区千代田0-0-0 サンプルビル5F',
    addrEn: 'Sample Bldg. 5F, 0-0-0 Chiyoda, Chiyoda-ku, Tokyo 100-0001',
    tel: '03-0000-0000',
    fax: '03-0000-0001',
    mobile: '090-0000-0000',
    mail: 'yamada@sample.example.co.jp',
    url: 'https://www.sample.example.co.jp/',
  },
  /** Letters only. */
  dubois: {
    title: 'Photographer',
    name: 'Alexandre Dubois-Lefebvre',
    mobile: '+81 80-0000-0000',
    mail: 'alexandre@example.com',
    url: 'https://dubois.example.com',
  },
  /** A name and a mail address, nothing else. */
  mori: { name: '森', mail: 'mori@example.com' },
  /** Longer than a card can take. */
  hasegawa: {
    company: '株式会社インターナショナル・コミュニケーションズ・ホールディングス',
    companyEn: 'International Communications Holdings Co., Ltd.',
    dept: '経営企画本部 グローバル戦略室',
    title: '室長',
    name: '長谷川 真由美',
    yomi: 'はせがわ まゆみ',
    roma: 'Mayumi Hasegawa',
    zip: '150-0041',
    addr: '東京都渋谷区神南0-0-0 インターナショナルビルディング渋谷 12階',
    addrEn: '12F International Building Shibuya, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041',
    tel: '03-0000-0000',
    fax: '03-0000-0001',
    mobile: '090-0000-0000',
    mail: 'mayumi.hasegawa@international-communications.example.co.jp',
    url: 'https://www.international-communications.example.co.jp',
  },
} satisfies Record<string, Person>;

/** What one side of a card says, line by line, a number with its label. */
export interface Says {
  lines: Partial<Record<Field, string>>;
  texts: string[];
  qr: string;
  /** What the seal of the style 印 shows: the family name, or initials. */
  family?: string;
}
const says = (lines: Says['lines'], qr: string, family?: string): Says => ({
  ...{ lines, qr, family },
  texts: Object.values(lines),
});

/** What each side must say, and its QR code, written down by hand. */
export const SAYS: Record<keyof typeof PEOPLE, Record<Side, Says>> = {
  sato: {
    front: says(
      {
        company: '株式会社みほん',
        dept: '営業部',
        title: '課長',
        name: '佐藤 健一',
        addr: '〒150-0041 東京都渋谷区神南0-0-0 3F',
        tel: 'TEL 03-0000-0000',
        mobile: '携帯 090-0000-0000',
        mail: 'k.sato@example.co.jp',
        url: 'example.co.jp',
      },
      'https://example.co.jp',
      '佐藤'
    ),
    back: says(
      {
        company: 'Mihon Inc.',
        dept: 'Sales Department',
        title: 'Manager',
        name: 'Kenichi Sato',
        addr: '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041',
        tel: 'Tel +81 3-0000-0000',
        mobile: 'Mobile +81 90-0000-0000',
        mail: 'k.sato@example.co.jp',
        url: 'example.co.jp',
      },
      'https://example.co.jp',
      '佐藤'
    ),
  },
  hayashi: {
    front: says(
      {
        title: 'イラストレーター',
        name: '林 さくら',
        mail: 'sakura@example.com',
        url: 'sakura.example.com',
      },
      'https://sakura.example.com',
      '林'
    ),
    back: says(
      {
        title: 'Illustrator',
        name: 'Sakura Hayashi',
        mail: 'sakura@example.com',
        url: 'sakura.example.com',
      },
      'https://sakura.example.com',
      '林'
    ),
  },
  chen: {
    front: says(
      {
        title: 'エンジニア',
        name: '陳 美玲',
        yomi: 'チェン・メイリン',
        mobile: '携帯 080-0000-0000',
        mail: 'mei@example.com',
      },
      'MECARD:N:陳 美玲;TEL:+818000000000;EMAIL:mei@example.com;;',
      '陳'
    ),
    back: says(
      {
        title: 'Engineer',
        name: 'Chen Meiling',
        mobile: 'Mobile +81 80-0000-0000',
        mail: 'mei@example.com',
      },
      'MECARD:N:Chen Meiling;TEL:+818000000000;EMAIL:mei@example.com;;',
      '陳'
    ),
  },
  yamada: {
    front: says(
      {
        company: '株式会社サンプル商事',
        dept: '第一営業部',
        title: '主任',
        name: '山田 太郎',
        yomi: 'ヤマダ タロウ',
        addr: '〒100-0001 東京都千代田区千代田0-0-0 サンプルビル5F',
        tel: 'TEL 03-0000-0000',
        mobile: '携帯 090-0000-0000',
        fax: 'FAX 03-0000-0001',
        mail: 'yamada@sample.example.co.jp',
        url: 'www.sample.example.co.jp',
      },
      'https://www.sample.example.co.jp/',
      '山田'
    ),
    back: says(
      {
        company: 'Sample Trading Co., Ltd.',
        dept: 'Sales Department 1',
        title: 'Senior Staff',
        name: 'Taro Yamada',
        addr: 'Sample Bldg. 5F, 0-0-0 Chiyoda, Chiyoda-ku, Tokyo 100-0001',
        tel: 'Tel +81 3-0000-0000',
        mobile: 'Mobile +81 90-0000-0000',
        fax: 'Fax +81 3-0000-0001',
        mail: 'yamada@sample.example.co.jp',
        url: 'www.sample.example.co.jp',
      },
      'https://www.sample.example.co.jp/',
      '山田'
    ),
  },
  dubois: {
    front: says(
      {
        title: 'Photographer',
        name: 'Alexandre Dubois-Lefebvre',
        mobile: 'Mobile +81 80-0000-0000',
        mail: 'alexandre@example.com',
        url: 'dubois.example.com',
      },
      'https://dubois.example.com',
      'AD'
    ),
    back: says(
      {
        title: 'Photographer',
        name: 'Alexandre Dubois-Lefebvre',
        mobile: 'Mobile +81 80-0000-0000',
        mail: 'alexandre@example.com',
        url: 'dubois.example.com',
      },
      'https://dubois.example.com',
      'AD'
    ),
  },
  mori: {
    front: says(
      { name: '森', mail: 'mori@example.com' },
      'MECARD:N:森;EMAIL:mori@example.com;;',
      '森'
    ),
    // nobody said how 森 is read
    back: says({ mail: 'mori@example.com' }, 'MECARD:N:森;EMAIL:mori@example.com;;'),
  },
  hasegawa: {
    front: says(
      {
        company: '株式会社インターナショナル・コミュニケーションズ・ホールディングス',
        dept: '経営企画本部 グローバル戦略室',
        title: '室長',
        name: '長谷川 真由美',
        yomi: 'はせがわ まゆみ',
        addr: '〒150-0041 東京都渋谷区神南0-0-0 インターナショナルビルディング渋谷 12階',
        tel: 'TEL 03-0000-0000',
        mobile: '携帯 090-0000-0000',
        fax: 'FAX 03-0000-0001',
        mail: 'mayumi.hasegawa@international-communications.example.co.jp',
        url: 'www.international-communications.example.co.jp',
      },
      'https://www.international-communications.example.co.jp',
      '長谷川'
    ),
    back: says(
      {
        company: 'International Communications Holdings Co., Ltd.',
        title: 'Section Manager',
        name: 'Mayumi Hasegawa',
        addr: '12F International Building Shibuya, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041',
        tel: 'Tel +81 3-0000-0000',
        mobile: 'Mobile +81 90-0000-0000',
        fax: 'Fax +81 3-0000-0001',
        mail: 'mayumi.hasegawa@international-communications.example.co.jp',
        url: 'www.international-communications.example.co.jp',
      },
      'https://www.international-communications.example.co.jp',
      '長谷川'
    ),
  },
};

/** Names with the characters that go wrong on real cards. */
export const RARE_NAMES = {
  takahashi: ['髙橋 德子', 'Noriko Takahashi'],
  yamazaki: ['山﨑 彅', 'Nagi Yamazaki'],
  yoshida: ['𠮷田 濵', 'Hama Yoshida'],
  watanabe: ['渡邉 健', 'Ken Watanabe'],
  watanabe2: ['渡邊 健', 'Ken Watanabe'],
  tsuji: ['辻󠄀 葵', 'Aoi Tsuji'],
  katsuragi: ['葛󠄀城 誠', 'Makoto Katsuragi'],
  chenwei: ['陈 伟', 'Chen Wei'],
  liu: ['刘 洋', 'Liu Yang'],
  zhang: ['张 伟', 'Zhang Wei'],
  nguyen: ['Nguyễn Văn An', 'Nguyễn Văn An'],
} satisfies Record<string, [name: string, roma: string]>;

/** Other variants, another alphabet, and a mark without its kana. From a reviewer's list. */
export const MORE_NAMES = {
  watanabe3: ['渡邉\u{E0102} 健', 'Ken Watanabe'],
  kanda: ['神\uFE00田 太郎', 'Taro Kanda'],
  katsuragi2: ['葛\u{E0101}城 誠', 'Makoto Katsuragi'],
  sakaki: ['榊\u{E0101} 祇\u{E0100}園', 'Gion Sakaki'],
  mendeleev: ['Дмитрий Иванович Менделеев', 'Дмитрий Иванович Менделеев'],
  gagami: ['がが゛み ひろじ', 'Hiroji Gagami'],
} satisfies Record<string, [name: string, roma: string]>;

/** Latin names whose accents and tails reach into the lines around them. From a reviewer's list. */
export const ACCENTS = {
  capitals: ['NGUYỄN VĂN ẤN', 'NGUYỄN VĂN ẤN'],
  ring: ['Ångström', 'Ångström'],
  titled: ['Dr. Ấn NGUYỄN', 'Dr. Ấn NGUYỄN'],
  icelandic: ['Þórður Guðmundsson', 'Þórður Guðmundsson'],
  mixed: ['Müller 花子', 'Hanako Müller'],
} satisfies Record<string, [name: string, roma: string]>;

/** What the seal of these names shows. For a Japanese name it is the family name. */
const INITIALS: Record<string, string> = {
  'Nguyễn Văn An': 'NA',
  'NGUYỄN VĂN ẤN': 'NẤ',
  Ångström: 'Å',
  'Dr. Ấn NGUYỄN': 'ẤN',
  'Þórður Guðmundsson': 'ÞG',
  'Müller 花子': 'M',
  'Дмитрий Иванович Менделеев': 'ДМ',
  'Džemal Ljubić': 'DL',
};

/** Someone with this name and an ordinary signature. */
export const named = ([name, roma]: readonly [string, string]): Person => ({
  ...PEOPLE.sato,
  name,
  roma,
  mail: 'mail@example.co.jp',
});

/** What a card of `named()` says: the employee's lines with another name. */
export const saysNamed = ({ name, roma, mail }: Person): Record<Side, Says> => {
  const { front, back } = SAYS.sato;
  const family = INITIALS[name!] ?? name!.split(' ')[0];
  return {
    front: says({ ...front.lines, name, mail }, front.qr, family),
    back: says({ ...back.lines, name: roma, mail }, back.qr, family),
  };
};
