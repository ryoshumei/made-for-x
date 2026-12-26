import type { Person } from '../types';

/**
 * Signatures as people paste them, and what should be read from each, checked by
 * eye. Made-up people, reserved domains, numbers and blocks that don't exist.
 */
export interface Signature {
  kind: string;
  text: string;
  reads: Person;
  /** What the rules can't place. It has to be shown, never dropped. */
  rest?: string[];
  /** What the person is asked, and between what. */
  asks?: [kind: string, ...options: string[]][];
}

export const SIGNATURES: Signature[] = [
  {
    kind: 'a boxed company signature',
    text: `***********************************
株式会社サンプル商事
第一営業部　主任
山田　太郎（ヤマダ　タロウ）
〒100-0001
東京都千代田区千代田0-0-0 サンプルビル5F
TEL：03-0000-0000（代表）　FAX：03-0000-0001
携帯：090-0000-0000
E-mail：yamada@sample.example.co.jp
URL：https://www.sample.example.co.jp/
***********************************`,
    reads: {
      company: '株式会社サンプル商事',
      dept: '第一営業部',
      title: '主任',
      name: '山田 太郎',
      yomi: 'ヤマダ タロウ',
      zip: '100-0001',
      addr: '東京都千代田区千代田0-0-0 サンプルビル5F',
      tel: '03-0000-0000（代表）',
      mobile: '090-0000-0000',
      fax: '03-0000-0001',
      mail: 'yamada@sample.example.co.jp',
      url: 'https://www.sample.example.co.jp',
    },
  },
  {
    kind: 'English only',
    text: `Taro Yamada
Senior Software Engineer | Platform Team
Sample Inc.
0-0-0 Chiyoda, Chiyoda-ku, Tokyo 100-0001, Japan
M: +81 90 0000 0000
taro@example.com | www.example.com`,
    reads: {
      company: 'Sample Inc.',
      companyEn: 'Sample Inc.',
      dept: 'Platform Team',
      title: 'Senior Software Engineer',
      name: 'Taro Yamada',
      roma: 'Taro Yamada',
      addr: '0-0-0 Chiyoda, Chiyoda-ku, Tokyo 100-0001, Japan',
      mobile: '+81 90 0000 0000',
      mail: 'taro@example.com',
      url: 'www.example.com',
    },
  },
  {
    kind: 'Chinese',
    text: `王小明
产品经理
示例科技有限公司
上海市浦东新区世纪大道0号
电话：021-00000000
手机：000 0000 0000
邮箱：wang@example.com`,
    reads: {
      company: '示例科技有限公司',
      title: '产品经理',
      name: '王小明',
      addr: '上海市浦东新区世纪大道0号',
      tel: '021-00000000',
      mobile: '000 0000 0000',
      mail: 'wang@example.com',
    },
  },
  {
    kind: 'a freelancer',
    text: `フリーランスデザイナー
鈴木花子 Hanako Suzuki
Instagram: @mihon.example
hanako@example.com`,
    reads: {
      title: 'フリーランスデザイナー',
      name: '鈴木花子',
      roma: 'Hanako Suzuki',
      mail: 'hanako@example.com',
      sns: 'Instagram @mihon.example',
    },
  },
  {
    kind: 'one line, no contacts',
    text: `株式会社みほん 営業部 課長　佐藤 健一`,
    reads: { company: '株式会社みほん', dept: '営業部', title: '課長', name: '佐藤 健一' },
  },
  {
    kind: 'the name first, with bars',
    text: `佐藤 健一 | 営業部 課長 | 株式会社みほん
03-0000-0000 | sato@example.co.jp`,
    reads: {
      company: '株式会社みほん',
      dept: '営業部',
      title: '課長',
      name: '佐藤 健一',
      tel: '03-0000-0000',
      mail: 'sato@example.co.jp',
    },
  },
  {
    kind: 'a name and a number',
    text: `佐藤健一 090-0000-0000`,
    reads: { name: '佐藤健一', mobile: '090-0000-0000' },
  },
  {
    kind: 'a university',
    text: `==============================
○○大学 工学部 情報工学科
准教授　高橋 健（Takahashi Ken）
〒113-0033 東京都文京区本郷0-0-0
Tel: 03-0000-0000 (内線 1234)
Mail: takahashi@example.ac.jp
Web: http://lab.example.ac.jp/~takahashi/
==============================`,
    reads: {
      company: '○○大学',
      dept: '工学部 情報工学科',
      title: '准教授',
      name: '高橋 健',
      roma: 'Takahashi Ken',
      zip: '113-0033',
      addr: '東京都文京区本郷0-0-0',
      tel: '03-0000-0000 (内線 1234)',
      mail: 'takahashi@example.ac.jp',
      url: 'http://lab.example.ac.jp/~takahashi',
    },
  },
  {
    kind: 'a closing line, simplified kanji and letters',
    text: `Best regards,
陈 伟
Wei Chen
株式会社サンプル・テック　開発部　エンジニア
〒220-0012 神奈川県横浜市西区みなとみらい0-0-0 サンプルタワー20階
Tel 045-000-0000
wei.chen@tech.example.co.jp`,
    reads: {
      company: '株式会社サンプル・テック',
      dept: '開発部',
      title: 'エンジニア',
      name: '陈 伟',
      roma: 'Wei Chen',
      zip: '220-0012',
      addr: '神奈川県横浜市西区みなとみらい0-0-0 サンプルタワー20階',
      tel: '045-000-0000',
      mail: 'wei.chen@tech.example.co.jp',
    },
    rest: ['Best regards'],
  },
  {
    kind: 'a greeting above',
    text: `いつもお世話になっております。

━━━━━━━━━━━━━━━━
有限会社 見本商店
代表取締役　山本 和子
大阪府大阪市北区梅田0-0-0
電話 06-0000-0000　FAX 06-0000-0001
━━━━━━━━━━━━━━━━`,
    reads: {
      company: '有限会社 見本商店',
      title: '代表取締役',
      name: '山本 和子',
      addr: '大阪府大阪市北区梅田0-0-0',
      tel: '06-0000-0000',
      fax: '06-0000-0001',
    },
    rest: ['いつもお世話になっております。'],
  },
  {
    kind: 'an engineer with accounts',
    text: `小林 優 / Yu Kobayashi
フルスタックエンジニア
GitHub: https://github.com/mihon-example
X: @mihon_example
yu@example.dev.example.com`,
    reads: {
      title: 'フルスタックエンジニア',
      name: '小林 優',
      roma: 'Yu Kobayashi',
      mail: 'yu@example.dev.example.com',
      url: 'https://github.com/mihon-example',
      sns: 'X @mihon_example',
    },
  },
  {
    kind: 'a name in katakana',
    text: `ジョン・スミス
John Smith
英会話講師
080 0000 0000
john.smith@example.com`,
    reads: {
      title: '英会話講師',
      name: 'John Smith',
      yomi: 'ジョン・スミス',
      roma: 'John Smith',
      mobile: '080 0000 0000',
      mail: 'john.smith@example.com',
    },
  },
  {
    kind: 'an address without a postal code',
    text: `合同会社サンプル
代表社員 中村 美咲
京都市中京区烏丸通0-0
info@kyoto.example.com
@mihon_kyoto`,
    reads: {
      company: '合同会社サンプル',
      title: '代表社員',
      name: '中村 美咲',
      addr: '京都市中京区烏丸通0-0',
      mail: 'info@kyoto.example.com',
      sns: '@mihon_kyoto',
    },
  },
  {
    kind: 'a sentence',
    text: `テキトー株式会社の田中です。よろしくお願いします！`,
    reads: {},
    rest: ['テキトー株式会社の田中です。よろしくお願いします！'],
  },
  {
    kind: 'a surname that looks like a department',
    text: `阿部 直樹
株式会社 みほん 技術部 部長
小室 健`,
    reads: { company: '株式会社 みほん', dept: '技術部', title: '部長', name: '阿部 直樹' },
    rest: ['小室 健'],
    asks: [['person', '阿部 直樹', '小室 健']],
  },
  {
    kind: 'another one, and a bracketed area code',
    text: `小室 健太
みほん株式会社
TEL (03) 0000-0000`,
    reads: { company: 'みほん株式会社', name: '小室 健太', tel: '(03) 0000-0000' },
  },
  {
    kind: 'a photographer abroad',
    text: `Alexandre Dubois
Photographer, Paris
LINE ID: mihon-example
+33 6 39 98 00 00
alexandre@example.com`,
    reads: {
      title: 'Photographer',
      name: 'Alexandre Dubois',
      roma: 'Alexandre Dubois',
      mobile: '+33 6 39 98 00 00',
      mail: 'alexandre@example.com',
      sns: 'LINE mihon-example',
    },
    rest: ['Paris'],
  },
  {
    kind: 'a Vietnamese name',
    text: `ABC Sample 株式会社 開発本部
シニアエンジニア  Nguyễn Văn An
〒530-0001 大阪府大阪市北区梅田0-0-0
0120-000-000`,
    reads: {
      company: 'ABC Sample 株式会社',
      dept: '開発本部',
      title: 'シニアエンジニア',
      name: 'Nguyễn Văn An',
      roma: 'Nguyễn Văn An',
      zip: '530-0001',
      addr: '大阪府大阪市北区梅田0-0-0',
      tel: '0120-000-000',
    },
  },
  {
    kind: 'a family name and a mail address',
    text: `服部
hattori@example.com`,
    reads: { name: '服部', mail: 'hattori@example.com' },
  },
  {
    kind: 'a law office in a frame',
    text: `■□■□■□■□■□
みほん法律事務所
弁護士　田中 真理子（たなか まりこ）
■□■□■□■□■□`,
    reads: {
      company: 'みほん法律事務所',
      title: '弁護士',
      name: '田中 真理子',
      yomi: 'たなか まりこ',
    },
  },
  // people a card is hard to make for
  {
    kind: 'longer than a card',
    text: `株式会社インターナショナル・コミュニケーションズ・ホールディングス
経営企画本部 グローバル戦略室　室長
長谷川 真由美（はせがわ まゆみ）
〒150-0041 東京都渋谷区神南0-0-0 インターナショナルビルディング渋谷 12階
TEL 03-0000-0000 / FAX 03-0000-0001 / 携帯 090-0000-0000
mayumi.hasegawa@international-communications.example.co.jp
https://www.international-communications.example.co.jp`,
    reads: {
      company: '株式会社インターナショナル・コミュニケーションズ・ホールディングス',
      dept: '経営企画本部 グローバル戦略室',
      title: '室長',
      name: '長谷川 真由美',
      yomi: 'はせがわ まゆみ',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0 インターナショナルビルディング渋谷 12階',
      tel: '03-0000-0000',
      mobile: '090-0000-0000',
      fax: '03-0000-0001',
      mail: 'mayumi.hasegawa@international-communications.example.co.jp',
      url: 'https://www.international-communications.example.co.jp',
    },
  },
  {
    kind: 'Latin letters only',
    text: `Alexandre Dubois-Lefebvre
Photographer
+81 80-0000-0000
alexandre@example.com
https://dubois.example.com`,
    reads: {
      title: 'Photographer',
      name: 'Alexandre Dubois-Lefebvre',
      roma: 'Alexandre Dubois-Lefebvre',
      mobile: '+81 80-0000-0000',
      mail: 'alexandre@example.com',
      url: 'https://dubois.example.com',
    },
  },
  {
    kind: 'one kanji',
    text: `森
mori@example.com`,
    reads: { name: '森', mail: 'mori@example.com' },
  },
  // more ways to write one
  {
    kind: 'full-width everything',
    text: `┏━━━━━━━━━━━━━━━━━━━━━━━
┃株式会社みほん　営業本部　第二営業部
┃課長代理　渡部　真一（わたなべ　しんいち）
┃〒１５０−００４１　東京都渋谷区神南０−０−０　ネッコビル３Ｆ
┃ＴＥＬ：０３−００００−００００　ＦＡＸ：０３−００００−０００１
┃携帯：０９０−００００−００００
┃Ｅ−ｍａｉｌ：ｗａｔａｎａｂｅ＠ｅｘａｍｐｌｅ．ｃｏ．ｊｐ
┃ＵＲＬ：ｈｔｔｐｓ：／／ｅｘａｍｐｌｅ．ｃｏ．ｊｐ／
┗━━━━━━━━━━━━━━━━━━━━━━━`,
    reads: {
      company: '株式会社みほん',
      dept: '営業本部 第二営業部',
      title: '課長代理',
      name: '渡部 真一',
      yomi: 'わたなべ しんいち',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0 ネッコビル3F',
      tel: '03-0000-0000',
      mobile: '090-0000-0000',
      fax: '03-0000-0001',
      mail: 'watanabe@example.co.jp',
      url: 'https://example.co.jp',
    },
  },
  {
    kind: 'a label on every line',
    text: `会社名：株式会社みほん
部署：経営企画室
役職：室長
氏名：高田 美咲
フリガナ：タカダ ミサキ
住所：〒150-0041 東京都渋谷区神南0-0-0
電話番号：03-0000-0000
メールアドレス：m.takada@example.co.jp
ホームページ：https://example.co.jp`,
    reads: {
      company: '株式会社みほん',
      dept: '経営企画室',
      title: '室長',
      name: '高田 美咲',
      yomi: 'タカダ ミサキ',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0',
      tel: '03-0000-0000',
      mail: 'm.takada@example.co.jp',
      url: 'https://example.co.jp',
    },
  },
  {
    kind: 'labels and tabs',
    text: `会社\t株式会社みほん
名前\t佐藤 健一
TEL\t03-0000-0000
Mail\tsato@example.co.jp`,
    reads: {
      company: '株式会社みほん',
      name: '佐藤 健一',
      tel: '03-0000-0000',
      mail: 'sato@example.co.jp',
    },
  },
  {
    kind: 'one number for phone and fax, a street in Kyoto',
    text: `みほん設計事務所
所長　一級建築士　大野 誠
〒600-0000 京都市下京区四条通烏丸東入長刀鉾町0番地 四条みほんビル 201
TEL/FAX 075-000-0000
ono@example.jp`,
    reads: {
      company: 'みほん設計事務所',
      title: '所長 一級建築士',
      name: '大野 誠',
      zip: '600-0000',
      addr: '京都市下京区四条通烏丸東入長刀鉾町0番地 四条みほんビル 201',
      tel: '075-000-0000',
      fax: '075-000-0000',
      mail: 'ono@example.jp',
    },
  },
  {
    kind: 'two offices',
    text: `株式会社みほん
鈴木 一郎
【本社】〒150-0041 東京都渋谷区神南0-0-0 ネッコビル3F
TEL 03-0000-0000
【大阪支店】〒530-0001 大阪府大阪市北区梅田0-0-0 みほんタワー10F
TEL 06-0000-0000
suzuki@example.co.jp`,
    reads: {
      company: '株式会社みほん',
      name: '鈴木 一郎',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0 ネッコビル3F',
      tel: '03-0000-0000',
      mail: 'suzuki@example.co.jp',
    },
    rest: ['【大阪支店】〒530-0001 大阪府大阪市北区梅田0-0-0 みほんタワー10F', 'TEL 06-0000-0000'],
    asks: [
      [
        'place',
        '本社 〒150-0041 東京都渋谷区神南0-0-0 ネッコビル3F',
        '大阪支店 〒530-0001 大阪府大阪市北区梅田0-0-0 みほんタワー10F',
      ],
    ],
  },
  {
    kind: 'two towns, and one of them is also a family',
    text: `有限会社ひばり印刷所
小野寺 志保
【大阪】〒530-0001 大阪府大阪市北区梅田0-0-0
TEL 06-0000-0000
【京都】〒604-8001 京都府京都市中京区三条0-0-0
TEL 075-000-0000`,
    reads: {
      company: '有限会社ひばり印刷所',
      name: '小野寺 志保',
      zip: '530-0001',
      addr: '大阪府大阪市北区梅田0-0-0',
      tel: '06-0000-0000',
    },
    rest: ['大阪', '【京都】〒604-8001 京都府京都市中京区三条0-0-0', 'TEL 075-000-0000'],
    asks: [
      [
        'place',
        '大阪 〒530-0001 大阪府大阪市北区梅田0-0-0',
        '京都 〒604-8001 京都府京都市中京区三条0-0-0',
      ],
    ],
  },
  {
    kind: 'a family that is also a town, in front of an address somewhere else',
    text: `株式会社みほん 営業部 千葉 〒150-0041 東京都渋谷区神南0-0-0 TEL 03-0000-0000`,
    reads: {
      company: '株式会社みほん',
      dept: '営業部',
      name: '千葉',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0',
      tel: '03-0000-0000',
    },
  },
  {
    kind: 'a whole e-mail',
    text: `山田様

いつもお世話になっております。
みほん株式会社の佐藤です。

お打ち合わせの件、来週の水曜日15時からでいかがでしょうか。
場所は弊社の会議室を予定しています。
ご確認のほど、よろしくお願いいたします。

------------------------------
みほん株式会社
営業部　佐藤 健一
〒150-0041 東京都渋谷区神南0-0-0
TEL: 03-0000-0000
sato@example.co.jp
------------------------------`,
    reads: {
      company: 'みほん株式会社',
      dept: '営業部',
      name: '佐藤 健一',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0',
      tel: '03-0000-0000',
      mail: 'sato@example.co.jp',
    },
    rest: [
      '山田様',
      'いつもお世話になっております。',
      'みほん株式会社の佐藤です。',
      'お打ち合わせの件、来週の水曜日15時からでいかがでしょうか。',
      '場所は弊社の会議室を予定しています。',
      'ご確認のほど、よろしくお願いいたします。',
    ],
  },
  {
    kind: 'both languages',
    text: `佐藤 健一 / Kenichi Sato
営業部 課長 / Sales Manager
株式会社みほん / Mihon Inc.
〒150-0041 東京都渋谷区神南0-0-0 3F
3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan
T: 03-0000-0000  M: 090-0000-0000  F: 03-0000-0001
E: sato@example.com  W: www.example.com`,
    reads: {
      company: '株式会社みほん',
      companyEn: 'Mihon Inc.',
      dept: '営業部',
      title: '課長',
      titleEn: 'Sales Manager',
      name: '佐藤 健一',
      roma: 'Kenichi Sato',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0 3F',
      addrEn: '3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
      tel: '03-0000-0000',
      mobile: '090-0000-0000',
      fax: '03-0000-0001',
      mail: 'sato@example.com',
      url: 'www.example.com',
    },
  },
  {
    kind: 'a licence and an invoice number',
    text: `みほん不動産株式会社
宅地建物取引士　小室 健太
東京都知事免許(1)第00000号
登録番号：T0000000000000
渋谷区神南0-0-0
03(0000)0000
komuro@example.co.jp`,
    reads: {
      company: 'みほん不動産株式会社',
      title: '宅地建物取引士',
      name: '小室 健太',
      addr: '渋谷区神南0-0-0',
      tel: '03(0000)0000',
      mail: 'komuro@example.co.jp',
    },
    rest: ['東京都知事免許(1)第00000号', '登録番号：T0000000000000'],
  },
  {
    kind: 'a shop with opening hours',
    text: `みほん美容室
店長 阿部 さくら
東京都渋谷区神南0-0-0 1F
TEL 03-0000-0000（受付 10:00〜19:00）
定休日：火曜日
https://salon.example.com
Instagram @mihon_salon_example`,
    reads: {
      company: 'みほん美容室',
      title: '店長',
      name: '阿部 さくら',
      addr: '東京都渋谷区神南0-0-0 1F',
      tel: '03-0000-0000',
      url: 'https://salon.example.com',
      sns: 'Instagram @mihon_salon_example',
    },
    rest: ['（受付 10:00〜19:00）', '定休日：火曜日'],
  },
  {
    kind: 'letters set apart',
    text: `社会福祉法人　みほん会
理 事 長　　佐 藤　健 一
電話　0000-00-0000`,
    reads: {
      company: '社会福祉法人 みほん会',
      title: '理事長',
      name: '佐藤 健一',
      tel: '0000-00-0000',
    },
  },
  {
    kind: 'several links',
    text: `Hanako Suzuki
Illustrator / Graphic Designer
https://www.instagram.com/mihon.example/
https://hanako.example.com
https://x.com/mihon_example
hello@hanako.example.com`,
    reads: {
      title: 'Illustrator / Graphic Designer',
      name: 'Hanako Suzuki',
      roma: 'Hanako Suzuki',
      mail: 'hello@hanako.example.com',
      url: 'https://hanako.example.com',
      sns: 'Instagram @mihon.example',
    },
    rest: ['https://x.com/mihon_example'],
  },
  {
    kind: 'a motto',
    text: `--
佐藤 健一
株式会社みほん 開発部
sato@example.co.jp
「あなたの暮らしに、ひとつの見本を。」`,
    reads: {
      company: '株式会社みほん',
      dept: '開発部',
      name: '佐藤 健一',
      mail: 'sato@example.co.jp',
    },
    rest: ['「あなたの暮らしに、ひとつの見本を。」'],
  },
  {
    kind: 'Korean',
    text: `김민준 (Kim Minjun)
소프트웨어 엔지니어
minjun@example.com
010-0000-0000`,
    reads: {
      title: '소프트웨어 엔지니어',
      name: '김민준',
      roma: 'Kim Minjun',
      mobile: '010-0000-0000',
      mail: 'minjun@example.com',
    },
  },
  {
    kind: 'traditional Chinese',
    text: `陳美玲
產品設計師
手機：+886 900 000 000
meiling@example.com`,
    reads: {
      title: '產品設計師',
      name: '陳美玲',
      mobile: '+886 900 000 000',
      mail: 'meiling@example.com',
    },
  },
  {
    kind: 'more numbers than a card has lines',
    text: `佐藤 健一
代表：03-0000-0000 / 直通：03-0000-0001
携帯：09000000000
FAX 03.0000.0002
海外 +81 (0)3-0000-0000
フリーダイヤル 0120-000-000`,
    reads: {
      name: '佐藤 健一',
      tel: '03-0000-0000（代表） / 03-0000-0001（直通）',
      mobile: '09000000000',
      fax: '03.0000.0002',
    },
    rest: ['海外 +81 (0)3-0000-0000', 'フリーダイヤル 0120-000-000'],
  },
  {
    kind: 'a student',
    text: `東京みほん大学大学院 情報理工学研究科 修士課程1年
林 大輔 (Hayashi Daisuke)
hayashi@example.ac.jp`,
    reads: {
      company: '東京みほん大学大学院',
      dept: '情報理工学研究科',
      title: '修士課程1年',
      name: '林 大輔',
      roma: 'Hayashi Daisuke',
      mail: 'hayashi@example.ac.jp',
    },
  },
  {
    kind: 'everything in one line',
    text: `株式会社みほん 営業部 服部 哲平 TEL03-0000-0000 hattori@example.co.jp`,
    reads: {
      company: '株式会社みほん',
      dept: '営業部',
      name: '服部 哲平',
      tel: '03-0000-0000',
      mail: 'hattori@example.co.jp',
    },
  },
  {
    kind: 'a department and a family name like one',
    text: `株式会社みほん
総務部 服部
soumu@example.co.jp`,
    reads: { company: '株式会社みほん', dept: '総務部', name: '服部', mail: 'soumu@example.co.jp' },
  },
  {
    kind: 'wide bars',
    text: `佐藤健一｜デザイナー｜みほんデザイン
150-0041 東京都渋谷区神南0-0-0
090-0000-0000｜sato@example.com`,
    reads: {
      company: 'みほんデザイン',
      title: 'デザイナー',
      name: '佐藤健一',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0',
      mobile: '090-0000-0000',
      mail: 'sato@example.com',
    },
  },
  {
    kind: 'an address over three lines',
    text: `氏名　佐藤 健一
住所　〒150-0041
　　　東京都渋谷区神南
　　　0-0-0 ネッコビル 3階
電話　03-0000-0000`,
    reads: {
      name: '佐藤 健一',
      zip: '150-0041',
      addr: '東京都渋谷区神南0-0-0 ネッコビル 3階',
      tel: '03-0000-0000',
    },
  },
  {
    kind: 'a contact and an office mailbox',
    text: `担当：佐藤（さとう）
sato@example.co.jp
info@example.co.jp`,
    reads: { name: '佐藤', yomi: 'さとう', mail: 'sato@example.co.jp' },
    rest: ['info@example.co.jp'],
  },
  {
    kind: 'an English address over three lines',
    text: `Kenichi SATO
Vice President, Global Sales
Mihon Corporation
3F Neko Building, 0-0-0 Jinnan,
Shibuya-ku, Tokyo 150-0041
Japan
Tel. +81-3-0000-0000 ext. 12
kenichi.sato@example.com`,
    reads: {
      company: 'Mihon Corporation',
      companyEn: 'Mihon Corporation',
      title: 'Vice President, Global Sales',
      name: 'Kenichi SATO',
      roma: 'Kenichi SATO',
      addr: '3F Neko Building, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
      tel: '+81-3-0000-0000 ext. 12',
      mail: 'kenichi.sato@example.com',
    },
  },
  {
    kind: 'a name in capitals and its reading',
    text: `みほん株式会社 プロダクト開発グループ
プロダクトマネージャー
MARIA GARCIA LOPEZ
マリア・ガルシア・ロペス
maria@example.co.jp`,
    reads: {
      company: 'みほん株式会社',
      dept: 'プロダクト開発グループ',
      title: 'プロダクトマネージャー',
      name: 'MARIA GARCIA LOPEZ',
      yomi: 'マリア・ガルシア・ロペス',
      roma: 'MARIA GARCIA LOPEZ',
      mail: 'maria@example.co.jp',
    },
  },
  {
    kind: 'a lawyer with a registration',
    text: `みほん法律事務所
弁護士 長谷部 透 (みほん弁護士会 登録番号00000)
東京都千代田区千代田0-0-0
tel 03-0000-0000 fax 03-0000-0001`,
    reads: {
      company: 'みほん法律事務所',
      title: '弁護士',
      name: '長谷部 透',
      addr: '東京都千代田区千代田0-0-0',
      tel: '03-0000-0000',
      fax: '03-0000-0001',
    },
    rest: ['みほん弁護士会 登録番号00000'],
  },
  {
    kind: 'department and title in one word',
    text: `株式会社みほん
営業部課長 髙橋 德子
takahashi@example.co.jp`,
    reads: {
      company: '株式会社みほん',
      title: '営業部課長',
      name: '髙橋 德子',
      mail: 'takahashi@example.co.jp',
    },
  },
  {
    kind: 'hiragana only',
    text: `はなこ
hanako@example.com`,
    reads: { name: 'はなこ', mail: 'hanako@example.com' },
  },
  {
    kind: 'a shop name above the owner',
    text: `珈琲みほん
店主　森
東京都渋谷区神南0-0-0
https://coffee.example.com`,
    reads: {
      company: '珈琲みほん',
      title: '店主',
      name: '森',
      addr: '東京都渋谷区神南0-0-0',
      url: 'https://coffee.example.com',
    },
  },
  {
    kind: 'contacts first',
    text: `sato@example.co.jp
03-0000-0000
佐藤 健一
取締役 兼 CTO
サンプルテクノロジーズ株式会社`,
    reads: {
      company: 'サンプルテクノロジーズ株式会社',
      title: '取締役 兼 CTO',
      name: '佐藤 健一',
      tel: '03-0000-0000',
      mail: 'sato@example.co.jp',
    },
  },
  {
    kind: 'an address in Hokkaido',
    text: `みほん農園
北海道札幌市中央区北1条西0丁目0-0
代表 山﨑 彅
011-000-0000`,
    reads: {
      company: 'みほん農園',
      title: '代表',
      name: '山﨑 彅',
      addr: '北海道札幌市中央区北1条西0丁目0-0',
      tel: '011-000-0000',
    },
  },
  {
    kind: 'a name in Russian and in Latin letters, and what stands below it',
    text: `Сергей Волков / Sergey Volkov
Инженер
Hibari Studio
volkov@example.com`,
    reads: {
      company: 'Hibari Studio',
      companyEn: 'Hibari Studio',
      title: 'Инженер',
      name: 'Сергей Волков',
      roma: 'Sergey Volkov',
      mail: 'volkov@example.com',
    },
  },
  {
    kind: 'a word nobody here can read, below a name in Latin letters: a question, never a guess',
    text: `Sergey Volkov
Инженер
Hibari Studio
volkov@example.com`,
    reads: {
      company: 'Hibari Studio',
      companyEn: 'Hibari Studio',
      name: 'Sergey Volkov',
      roma: 'Sergey Volkov',
      mail: 'volkov@example.com',
    },
    rest: ['Инженер'],
    asks: [['what', 'company', 'title', 'dept', 'none']],
  },
  {
    kind: 'a name in Thai, with its spelling below it',
    text: `สมชาย ใจดี
Somchai Jaidee
Designer
Hibari Studio
03-0000-0000`,
    reads: {
      company: 'Hibari Studio',
      companyEn: 'Hibari Studio',
      title: 'Designer',
      name: 'สมชาย ใจดี',
      roma: 'Somchai Jaidee',
      tel: '03-0000-0000',
    },
  },
  {
    kind: 'a name in Thai, and nothing that says so',
    text: `สมชาย ใจดี
Hibari Studio
03-0000-0000`,
    reads: { company: 'Hibari Studio', companyEn: 'Hibari Studio', tel: '03-0000-0000' },
    rest: ['สมชาย ใจดี'],
    asks: [['name', 'สมชาย ใจดี']],
  },
  {
    kind: 'given names that are also short for a faculty',
    text: `Phil Harper
Designer
Hibari Studio
03-0000-0000`,
    reads: {
      company: 'Hibari Studio',
      companyEn: 'Hibari Studio',
      title: 'Designer',
      name: 'Phil Harper',
      roma: 'Phil Harper',
      tel: '03-0000-0000',
    },
  },
  {
    kind: 'two words in kana, and either can be the name: one question at a time',
    text: `こもれび
あかり
080-0000-0000`,
    reads: { name: 'こもれび', mobile: '080-0000-0000' },
    rest: ['あかり'],
    asks: [['name', 'こもれび', 'あかり']],
  },
  {
    kind: 'a room with a name of its own, and no company around it',
    text: `小春日和制作室
三枝 莉子
riko@example.jp`,
    reads: { company: '小春日和制作室', name: '三枝 莉子', mail: 'riko@example.jp' },
  },
  {
    kind: 'the same word where there is a company',
    text: `株式会社かもめ
小春日和制作室
三枝 莉子
riko@example.jp`,
    reads: {
      company: '株式会社かもめ',
      dept: '小春日和制作室',
      name: '三枝 莉子',
      mail: 'riko@example.jp',
    },
  },
  {
    kind: 'a department alone, because the company is somewhere else',
    text: `映像制作室
三枝 莉子
riko@example.jp`,
    reads: { dept: '映像制作室', name: '三枝 莉子', mail: 'riko@example.jp' },
  },
  {
    kind: 'legal small print',
    text: `Kenichi Sato
Mihon Inc.
sato@example.com

CONFIDENTIAL: This message is intended only for the person named above.`,
    reads: {
      company: 'Mihon Inc.',
      companyEn: 'Mihon Inc.',
      name: 'Kenichi Sato',
      roma: 'Kenichi Sato',
      mail: 'sato@example.com',
    },
    rest: ['CONFIDENTIAL: This message is intended only for the person named above.'],
  },
  {
    kind: 'the reading above the name',
    text: `さとう けんいち
佐藤 健一
デザイナー
sato@example.com`,
    reads: {
      title: 'デザイナー',
      name: '佐藤 健一',
      yomi: 'さとう けんいち',
      mail: 'sato@example.com',
    },
  },
];
