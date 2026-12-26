import type { Part, Person } from '../types';

/**
 * Whole signatures, and what has to be read from each marked in the text
 * itself: {name:山田 花子}. A line with => says what stands on several lines, or
 * is written differently on the card; => listed: is a label that says something
 * the card does not. Behind the question mark in the first line stands what the
 * page has to ask. Checked by eye; made-up people, reserved domains, and numbers
 * that ring nowhere.
 */
const TEXTS = `
== a colleague's mail quoted below, with everything about them ? person
{name:Sarah Lindgren}
{title:Volunteer Coordinator}
{company:Harbor Food Bank}
{tel:(207) 555-0171}

From: Dale Whitcomb <dale@whitcomb.example.com>
Sent: Tuesday, December 8, 2026 4:02 PM
To: Sarah Lindgren
Subject: Saturday shift

Dale Whitcomb
Whitcomb Produce
(207) 555-0172

== a district, and a postcode in front of a town in Mexico
{name:Alejandra Montemayor Garza}
{title:Directora Creativa}
{company:Estudio Nopal}
{addr:Calle Morelos 000, Col. Centro, 64000 Monterrey, N.L.}
{tel:81 0000 0746}
{mail:ale@estudionopal.example.com}

== two titles, and the line of an assistant
{company:株式会社ミモザ・ホールディングス}
{title:執行役員 CFO}
{name:東海林 真琴}
{roma:Makoto Shoji}
Executive Assistant: 佐野 恵
{mail:makoto.shoji@mimosa-hd.example.co.jp}

== a road counted in kilometres, and one number for phone and fax
{company:Officina Grafica Lunardi s.n.c.}
{name:Ettore Lunardi}
{title:Titolare}
{addr:Strada Statale 00, km 0 - 37121 Verona (VR)}
Tel. e Fax {fax:045 0000706}
{mail:ettore@graficalunardi.example.com}
P.IVA 00000000000

== a family name of one letter, and the link of a product behind a notice
□■━━━━━━━━━━━━━━━━━━■□
{company:株式会社ウィステリア}
{dept:人材開発グループ}
{name:藤 さやか}　({yomi:ふじ さやか})

〒460-0008 {addr:名古屋市中区栄0-0-0 栄みほんビル10F}
{tel:052-000-5059}
{mail:fuji@wisteria.example.co.jp}
□■━━━━━━━━━━━━━━━━━━■□
★新サービス「ウィズ」受付中！ https://wiz.example.co.jp
=> zip: 460-0008

== a title at a company, and dots between the facts
{name:Devon Price}
{title:Product Designer} at {company:Fernway}
{mail:devon@fernway.example.com} • {tel:(646) 555-0102}

== London and New York, a number each ? place
{name:Penelope Ashcroft}
{title:Global Account Director}
{company:Bluefin Communications}
London: {addr:00 Shoreditch High Street, London E1 0AA} {tel:+44 20 7946 0070}
New York: 000 Lafayette Street, New York, NY 10012 +1 212 555 0171
{mail:penelope.ashcroft@bluefin.example.com}

== a page on somebody else's site
{name:葛城 蒼}
{title:映像作家 / VJ}
{url:https://video.example.com/katsuragi}
{mail:aoi.katsuragi@example.com}

== two people of one family ? person what
{name:Declan Moriarty}
{dept:Sales}
{mobile:+353 87 000 0759}
Aisling Moriarty
Accounts
+353 87 000 0760
Moriarty Fuels

== who runs the company, and its register
{name:Tobias Rehberg}
{title:Abteilungsleiter Einkauf}
{company:Rehberg & Söhne Maschinenbau GmbH}
{addr:Industriestraße 00, 74072 Heilbronn}
Tel. {tel:+49 7131 0000-402}
Fax {fax:+49 7131 0000-403}
{mail:t.rehberg@rehberg-soehne.example.com}
Geschäftsführer: Karl Rehberg
Amtsgericht Stuttgart HRB 000000

== a number behind WhatsApp
{name:Kwabena Ofori-Atta}
{title:Country Director}
{company:WaterBridge Ghana}
{addr:00 Independence Ave, Ridge, Accra}
{tel:+233 30 000 0713}
WhatsApp: {mobile:+233 24 000 0000}
=> listed: WhatsApp
{mail:kofori@waterbridge.example.com}

== a Japanese mail quoted below a line with its date ? person
{company:テルミナ株式会社}
{name:馬場 礼子}
{tel:03-0000-0650}
{mail:baba@example.co.jp}

2026年12月10日(木) 14:05 三原 剛 <mihara@example.com>:
> 馬場様
> ご連絡ありがとうございます。
> 三原 剛
> 携帯 090-0000-0651

== when a museum is open
{company:（一財）海辺の文学館}
{title:学芸員}
{name:久我 ともみ}
〒799-3113 {addr:愛媛県伊予市米湊000}
電話 {tel:089-000-3042}
開館時間 9:00～17:00（月曜休館）
{url:https://umibe-bungaku.example.jp}
=> zip: 799-3113

== a company and its hall
{company:大和葬祭株式会社 セレモニーホールやまと}
{title:一級葬祭ディレクター}
{name:荒巻 静男}
24時間受付 {tel:0120-000-000}
{mobile:090-0000-3037}
=> tel: 0120-000-000（24時間受付）

== the family name in capitals in front, and a notice about secrecy
{name:石動 将真} {roma:ISURUGI Shoma}
{title:アソシエイト}
{company:株式会社トライデント・アドバイザリー}
{addr:東京都千代田区大手町0丁目0番0号　大手町みほんスクエア　西館 00階}
{mail:shoma.isurugi@trident-adv.example.com}
この電子メールには機密情報が含まれている場合があります。

== a house number behind No: in Istanbul ? what
{name:Mustafa Yıldırım}
{company:Yıldırım Halı}
{addr:Halıcılar Sk. No:00, Fatih/İstanbul}
{tel:0212 000 07 57}

== a degree behind the name, a suite, a state and its code
{name:Mary-Kate O'Donnell, CPA}
{title:Managing Director}
{company:O'Donnell Tax Advisors, P.C.}
{addr:0 State St., Ste. 400, Albany, NY 12207}
T: {tel:518.555.0103} F: {fax:518.555.0104}

== labels in Chinese
{name:赵敏}
{title:采购经理}
{company:杭州西湖示例茶业有限公司}
{addr:浙江省杭州市西湖区龙井路0号}
{zip:310013}
手机：{mobile:13900000000}
{mail:zhaomin@xihu.example.com}

== a hotel with dots in its name
{company:ベルモント・ホテル・みほん}
{dept:宴会予約課}
{name:安座間 リサ}
〒900-0000 {addr:沖縄県那覇市前島0-00-0}
TEL {tel:098-000-6030}
Fax {fax:098-000-6031}
{url:https://belmont-mihon.example.com}
=> zip: 900-0000

== a line behind ※
{company:TSUBASA HR Partners株式会社}
{title:キャリアコンサルタント}
{name:神林 ひより}
直通：050-0000-4013
{mail:kanbayashi@tsubasa-hr.example.jp}
※土日祝はお休みをいただいております。
=> tel: 050-0000-4013（直通）

== a street and a town on lines of their own
{name:Dr. med. Ulrike Baumann}
{title:Fachärztin für Kinderheilkunde}
{company:Kinderarztpraxis am Park}
Parkallee 0
28209 Bremen
Telefon {tel:0421 000017}
=> addr: Parkallee 0, 28209 Bremen

== pronouns
{name:Kim Anderson} (they/them)
{title:Grant Writer}
{company:Prairie Arts Council}
{mail:kim.anderson@prairiearts.example.com}
{url:https://prairiearts.example.com}

== a note between two waves
{name:松野 梓}
{company:株式会社ツムギ}
{title:Webディレクター}
{mail:matsuno@example.co.jp}
{mobile:080-0000-1026}
~ 在宅勤務中のため、携帯電話にご連絡ください ~

== what kind of number it is, in brackets behind the second one
{company:ふたば行政書士事務所}
{title:行政書士} {name:二葉 あきら}
〒252-0000 {addr:神奈川県相模原市緑区橋本0-0-0-000号}
{tel:042-000-6035}／{fax:042-000-6036}（FAX）
登録番号 第00000000号
=> zip: 252-0000

== links as Outlook pastes them
{company:株式会社フォレスト・ワン}
{dept:経営企画室}　{title:室長}　{name:野々村 理恵}
E-mail: nonomura@forest-one.example.co.jp<mailto:nonomura@forest-one.example.co.jp>
Web: https://forest-one.example.co.jp/<https://forest-one.example.co.jp/>
TEL: {tel:075-000-2023}
=> mail: nonomura@forest-one.example.co.jp
=> url: https://forest-one.example.co.jp

== two workshops ? place
{name:入江 晶}
{title:代表}
{company:アトリエ・イリエ}
東京アトリエ：{addr:東京都世田谷区代沢0-0-0}
葉山アトリエ：神奈川県三浦郡葉山町堀内000
{mail:info@atelier-irie.example.jp}

== a new book
{company:株式会社たまゆら出版}
{dept:第一編集部} {title:副編集長}
{name:有馬 遼太郎}
〒113-0033 {addr:東京都文京区本郷0-0-0}
直通 03-0000-2049
{mail:arima@tamayura.example.co.jp}
新刊『石のことば』発売中！
=> zip: 113-0033
=> tel: 03-0000-2049（直通）

== a reading beside the name
{company:株式会社ノーザンライト}　{dept:制作部}
{title:アートディレクター}
{name:宮沢 航平}　{yomi:みやざわ こうへい}
{mobile:070-0000-2014}
{mail:miyazawa@northernlight.example.jp}

== a quoted mail with somebody else's number ? person
{name:Theo Marchetti}
{title:Sound Technician}
{tel:07700 900763}

On Fri, 18 Dec 2026 at 14:20, Lucy Okonkwo <lucy@bandstand.example.com> wrote:
> Hi Theo,
> Lucy Okonkwo
> Bandstand Events | 020 0000 0764

== a floor in Shanghai, and WeChat
{company:上海示例文化传播有限公司}
{name:王 思远}
{title:项目总监}
{addr:上海市徐汇区衡山路000号 5楼}
手机 {mobile:+86 138 0000 0000}
微信 wsy_example
{mail:wangsiyuan@shili.example.com}
=> sns: WeChat wsy_example

== a former name inside the name
{name:白石（旧姓：黒石）美奈}
{company:株式会社コントラスト}
{mail:shiraishi@contrast.example.co.jp}

== every line in two languages, the English in brackets
{company:株式会社ハルカゼシステムズ}（{companyEn:Harukaze Systems, Inc.}）
{dept:ソリューション事業部}（{deptEn:Solutions Division}）
{title:部長}（{titleEn:General Manager}）
{name:館林 佑介}（{roma:Yusuke Tatebayashi}）
〒105-0001 {addr:東京都港区虎ノ門0-0-0}
TEL:{tel:03-0000-3040}
{mail:tatebayashi@harukaze-sys.example.co.jp}
=> zip: 105-0001

== a nickname, and what stands on a builder's sign
{name:Ernesto "Neto" Villalobos}
{title:General Contractor}
{company:Villalobos & Sons}
{tel:(915) 555-0165}
Licensed & Insured • TX Lic. #0000000
Se habla español

== semicolons behind the labels, and a rank in capitals
{company:ユキノシタ製薬株式会社}
{dept:メディカルアフェアーズ部}
{title:MSL}
{name:弓削田 綾}
E-mail; {mail:yugeta.aya@yukinoshita.example.co.jp}
Mobile; {mobile:+81 80 0000 6028}

== a frame of stars, and a home that belongs to somebody
☆…★…☆…★…☆…★
{company:めぐみ福祉会 特別養護老人ホーム さくら苑}
{title:生活相談員}　{name:丸尾 祐樹}
{tel:0859-00-4028}
☆…★…☆…★…☆…★

== the number of an office in front of its building
{name:Layla Haddad}
{title:Interior Architect}
{company:Studio Noor FZE}
{addr:Office 1204, Marina Tower, Dubai, United Arab Emirates}
{tel:+971 4 000 0165}

== a street above its town
Sincerely,

{name:Caroline Hayes}
{title:Director, Human Resources}
{company:Summit Ridge Medical Center}
0 Hospital Drive
Asheville, NC 28801
Phone: {tel:828-555-0101}
{mail:chayes@summitridge.example.com}
=> addr: 0 Hospital Drive, Asheville, NC 28801

== a signature in Vietnamese
{name:Nguyễn Thị Hồng Nhung}
{title:Trưởng phòng Nhân sự}
{company:Công ty TNHH Mẫu Việt}
{addr:00 Lê Lợi, Quận 1, TP. Hồ Chí Minh}
ĐT: {tel:+84 28 0000 0029}
{mail:nhung.nguyen@mauviet.example.com}

== which subject somebody teaches
{company:学校法人つばさ学園　つばさ高等学校}
{title:教諭（数学科）}　{name:尾形 直人}
〒920-0853 {addr:石川県金沢市本町0-0-0}
電話 {tel:076-000-0390}
{mail:ogata@example.com}
=> zip: 920-0853

== two people with a title each ? person
{company:株式会社ゼロイチ}
{title:代表取締役CEO} {name:一ノ瀬 零}
CTO 二階堂 壱
{mail:info@zeroichi.example.co.jp}
{tel:03-0000-1066}

== a long notice about confidentiality
{name:Diane Prescott}
{title:Partner}
{company:Prescott & Vale LLP}
{tel:617-555-0182}
{mail:dprescott@prescottvale.example.com}

CONFIDENTIALITY NOTICE: This e-mail and any attachments are for the sole use of the intended recipient and may contain confidential information. If you are not the intended recipient, please delete it.

== a trade and a family name in kana
{company:大工 やまもと}
{name:山本 源太}
{mobile:090-0000-1050}
見積もり無料！お気軽にどうぞ

== by appointment only
{name:Harriet Blythe-Moss}
{company:The Willow Pattern}
{title:Upholstery & Soft Furnishings}
{tel:01904 000748}
{mail:harriet@willowpattern.example.co.uk}
By appointment only

== a company that is called like the person
{name:Akosua Mensah}
{title:Fashion Designer}
{company:Akosua Prints}
{tel:+233 20 000 0000}

== from which language into which
{name:Viktor Papadakis}
{title:Translator EN>EL}
{mail:viktor@papadakis-translations.example.com}

== a mail address and an extension on one line
{company:株式会社デルタ}　{dept:情報システム部}
{name:山根 聖}
{mail:yamane@example.co.jp} / 内線：5521
Teams / Zoom 対応可

== a given name alone, and a shop in small letters
{name:Mika}
{title:ネイリスト}
{company:nail room mika}
ご予約はLINEから
LINE ID：example-nail
=> sns: LINE example-nail

== a signature in Korean
{name:이지은}
{title:대리}
{dept:해외영업팀}
{company:(주)한빛전자}
{addr:서울특별시 영등포구 여의대로 00}
{mobile:010-0000-0059}
{mail:jieun.lee@hanbit.example.com}

== a family name from abroad in katakana
{company:株式会社 トネリコ}
{title:チーフプロデューサー}
{name:ウィリアムズ 怜}
{mail:rei@toneriko.example.jp}
{addr:東京都目黒区中目黒0-00-00-000}

== a colleague below ? person
{name:Nora Castillo}
{title:Lead Producer}
{company:Bright Window Films}
{mail:nora@brightwindow.example.com}

Felix Ott
Sound Mixer
felix@brightwindow.example.com

== a couple
{company:まるやま農園}
{name:丸山 耕平・由紀}
〒385-0001 {addr:長野県佐久市平賀0000}
{mobile:090-0000-2113}
Facebook: example.farm
=> zip: 385-0001
=> sns: Facebook example.farm

== two greetings with a stroke between, and workdays
Met vriendelijke groet / Kind regards,

{name:Joris van Ommeren}
{title:Projectleider Infra}
{company:Waterbouw Voorbeeld B.V.}
{addr:Havenweg 0, 4382 NM Vlissingen}
T: {tel:+31 118 000 707}
M: {mobile:+31 6 00000708}
{url:www.waterbouwvoorbeeld.example.com}
Werkdagen: ma, di, do

== the postcode below the address
{company:株式会社ブルーム}
{dept:EC事業部}
{name:谷口 萌}
{addr:東京都台東区浅草橋0-0-0 第3みほんビル2階}
{zip:111-0053}
{tel:03-0000-1021}
{mail:taniguchi@example.co.jp}

== a name in Latin letters, and in Chinese ones behind it
{roma:Lin Yi-Chun} ({name:林怡君})
{title:Product Marketing Manager}
{company:Formosa Optics Co., Ltd.}
{tel:+886 2 0000 0408}
{mail:yichun.lin@formosa-optics.example.com}

== a label in front of every line
所属：{company:株式会社ツバメ工業} {dept:製造部}
氏名：{name:平山 健司}
フリガナ：{yomi:ヒラヤマ ケンジ}
電話：{tel:0256-00-0170}
携帯：{mobile:090-0000-0171}
メール：{mail:hirayama@example.co.jp}

== a heading in brackets above the address
━━━━━━━━━━━━━━━━
{company:株式会社 三ツ星製作所}
{title:取締役 製造本部長}
{name:諸星 龍之介}

〔本社工場〕
〒577-0001 {addr:大阪府東大阪市吉原0-0-0}
TEL : {tel:06-0000-3012 （代）}
FAX : {fax:06-0000-3013}
携帯 : {mobile:090-0000-3014}
━━━━━━━━━━━━━━━━
=> zip: 577-0001

== a road with a number, and a province in brackets
{name:Isabella Romano}
{title:Export Manager}
{company:Oleificio Romano S.r.l.}
{addr:S.S. 00 km 0, 70032 Bitonto (BA) - Italy}
Ph. {tel:+39 080 000 0080}
Mob. {mobile:+39 080 000 0081}
skype: example.export
=> sns: Skype example.export

== Ms. behind the name, and an address in Japan in English
{name:Yuki TANAKA} (Ms.)
{dept:Overseas Sales Division}
{company:Mihon Seiki Co., Ltd.}
{addr:0-0-0 Nakanoshima, Kita-ku, Osaka 530-0005, Japan}
TEL: {tel:+81-6-0000-0079}
FAX: {fax:+81-6-0000-0080}
{mail:y-tanaka@example.co.jp}

== a mobile number written the Australian way
{name:Liam O'Connor}
{title:Site Foreman}
{company:Red Gum Constructions Pty Ltd}
{addr:0 George Street, Sydney NSW 2000}
{mobile:0491 570 156}

== a house with a name, and a degree without a comma
{name:Imogen Whitlock MRICS}
{title:Associate Partner}
{dept:Rural Surveying}
{company:Hartley & Moss LLP}
{addr:The Old Dairy, Church Lane, Ludlow SY8 0AA}
DDI {tel:01632 960 032} | M {mobile:07700 900 033}
{mail:imogen.whitlock@hartleymoss.example.co.uk}

== the name in brackets
【{name:都築 仁}】
{title:カメラマン}
Tel. {tel:090-0000-5039}
Mail. {mail:jin@tsuzuki-photo.example.com}
Site. {url:https://tsuzuki-photo.example.com}
対応エリア：東海・関西

== a number inside a sentence
{company:ツバメヤ運輸(株)} {dept:配車センター} {title:センター長}
　{name:四方田 剛}
☆お急ぎの方は {mobile:070-0000-6019} まで
{mail:haisha@tsubameya.example.jp}

== a name and a title, each in two languages
{name:多田羅 康生} | {roma:Kosei Tatara}
{title:プロダクトマネージャー} / {titleEn:Product Manager}
{company:株式会社ソラニワ}
{mobile:080-0000-3004}
{mail:tatara@soraniwa.example.com}
{url:https://soraniwa.example.com}

== an old street name in Kyoto, and a label with a space in it
{company:（有）丸勘建具店}
{title:代表取締役} {name:勘解由小路 満}
{addr:京都市中京区烏丸通四条上ル笋町000}
ＴＥＬ {tel:075-000-6010}
ＦＡＸ {fax:075-000-6011}
携　帯 {mobile:090-0000-6012}

== the legal form twice, and full-width brackets around the exchange
㈲　{company:有限会社タナベ製菓}
{name:田辺 保}
{tel:０７４２（００）０６９０}
{mail:tanabe@example.co.jp}

== the family name in capitals, and an English name at the end
CHAN Tai Man, Raymond
{title:Senior Associate}
{company:Harbour Law Chambers}
{addr:0/F, 00 Queen's Road Central, Hong Kong}
{tel:+852 2000 0000}
=> name: Raymond CHAN Tai Man

== a given name in Latin letters
{company:パシフィック・ビューティー合同会社}
{dept:ブランドコミュニケーション}
{title:シニアPRマネージャー}
{name:Emma 早乙女}
{mail:emma.saotome@pacificbeauty.example.com}
{mobile:080-0000-3033}

== two parts of a university, and a doctor
{company:国立大学法人みほん大学} {dept:大学院工学研究科 電気電子工学専攻}
准教授 {name:八木橋 敦}
博士（工学）
{mail:yagihashi@ee.mihon-u.example.ac.jp}
{tel:022-000-4032}
=> title: 准教授 博士（工学）

== everything in small letters
{name:mizuki tanabe}
{title:web designer / front-end engineer}
{url:https://mizukitanabe.example.com}
{mail:hello@mizukitanabe.example.com}

== pronouns in brackets, and whose land it is
{name:Lachlan Birch} (he/him)
{title:Water Quality Officer}
{company:Riverbend Shire Council}
{addr:000 Murray Street, Echuca VIC 3564}
P {tel:03 0000 0722} E {mail:lachlan.birch@riverbend.example.com}
I acknowledge the Traditional Owners of the land on which I work.

== English first, for the name and the company
{roma:Naomi Kiritani}
{name:桐谷 直美}

{title:Senior Associate}, {dept:Tax}
{companyEn:Mihon & Asahi Tax Corporation}
{company:みほん朝日税理士法人}

{tel:03-0000-6014} (Direct)
{mail:naomi.kiritani@mihon-asahi-tax.example.jp}

== a door behind the house number
{name:Theresa Gruber}
{title:Architektin}
{company:Gruber+Partner ZT GmbH}
{addr:Mariahilfer Straße 0/12, 1060 Wien}
{tel:+43 1 000 01 23}
{mail:gruber@gruberpartner.example.com}

== a car park in brackets
{company:整体院ほぐし庵}
{title:院長}　{name:鷲見 剛志}
〒500-8833 {addr:岐阜市神田町0-0}（駐車場3台）
{tel:058-000-5044}
{url:https://hogushian.example.com}
=> zip: 500-8833

== two people with a stroke between them ? person
{company:株式会社ミライズ}
{name:深沢 仁} / 木下 春香
{tel:03-0000-4051}
{mail:fukazawa@mirise.example.co.jp} / kinoshita@mirise.example.co.jp

== an extension in French
{name:Étienne Bouchard}
{title:Directeur général}
{company:Les Produits Forestiers Bouchard ltée}
{tel:418 555-0115 poste 22}
{mail:ebouchard@pfbouchard.example.com}

== a building on a line of its own
{company:株式会社タニグチ}
{dept:横浜営業所}
{title:所長}　{name:谷口　寛}
〒220-0011
神奈川県横浜市西区高島0-0-0
横浜スカイビル 20階
TEL　{tel:045-000-2056}
FAX　{fax:045-000-2057}
MOB　{mobile:090-0000-2058}
=> addr: 神奈川県横浜市西区高島0-0-0 横浜スカイビル 20階
=> zip: 220-0011

== the name of a business behind its label
{name:荻窪 陽介}　{title:Webデザイナー／コーダー}
屋号：{company:オギクボデザイン}
{mail:hello@ogikubo-design.example.com}
{url:https://ogikubo-design.example.com}

== no more than a city and its country
{name:Lucía Benítez}
{title:Diseñadora gráfica}
{mail:lucia@benitez.example.com}
Instagram: @example.dg
{addr:Buenos Aires, Argentina}
=> sns: Instagram @example.dg

== a French mail quoted below ? person
{name:Julien Marchand}
{title:Ébéniste}
{tel:06 39 98 00 75}

Le jeu. 10 déc. 2026 à 18:04, Sophie Garnier <sophie@garnier.example.com> a écrit :
> Bonjour Julien,
> Sophie Garnier
> 06 39 98 00 76

== a title and a department with a comma between
{name:Helena Vasconcelos}
{title:Investigadora, Departamento de Biologia}
{company:Universidade do Minho Norte}
{mail:helena.vasconcelos@umn.example.com}

== a signature in Swedish
{name:Oskar Lindgren}
{title:Projektledare}
{company:Skog & Sten AB}
{tel:+46 8 000 00 31}
{mail:oskar.lindgren@skogsten.example.com}
{url:https://skogsten.example.com}

== a reading and a spelling in one pair of brackets
{title:翻訳者（日英・日中）}
{name:胡 雪}（{yomi:コ セツ} / {roma:Xue Hu}）
{mail:xue.hu.translation@example.com}
{mobile:070-0000-5038}

== a grill and its master
{company:やきとり 鳥はる}
{title:大将} {name:春日井 登}
{tel:052-000-6046}
{addr:名古屋市中村区則武0-0-0 1F}

== an answer above the signature, and an Outlook mail below ? person
了解しました。よろしくお願いします。

{name:坂東 樹里}
{company:株式会社ポラリス}
{mail:bando@example.co.jp}

-----Original Message-----
From: 宮田 康平 <miyata@example.com>
Sent: Monday, December 14, 2026 9:12 AM
To: 坂東 樹里
Subject: RE: お見積りの件

株式会社サンプル 宮田
TEL 03-0000-0660

== a dash in front of the postcode, and (fax) behind the number
{name:Claire Fontaine}
{title:Notaire associée}
{company:Office notarial Fontaine & Dubreuil}
{addr:0 place du Capitole - 31000 Toulouse}
{tel:05 36 49 01 26}
{fax:05 36 49 01 27} (fax)

== where the company is registered
Kind regards

{name:Fiona Drummond}
{title:Finance Manager}
{company:Caledonia Packaging Ltd}
T: {tel:+44 (0)131 496 0011}
M: {mobile:+44 (0)7700 900012}
{addr:Unit 0, Forth Industrial Estate, Edinburgh EH6 7AA}
Registered in Scotland No. SC000000

== a mail above the frame
いつもお世話になっております。
下記の件、承知いたしました。

*************************************
{company:株式会社ツキノワ機工}
{dept:技術営業部 第2グループ}
{title:グループリーダー}
{name:鵜飼 仁志}（{yomi:うかい ひとし}）

〒501-0001 {addr:岐阜県本巣市曽井中島0-0-0}
{tel:058-000-3001（直通）}
{mail:h-ukai@tsukinowa.example.co.jp}
*************************************
=> zip: 501-0001

== a Polish legal form
{name:Katarzyna Wrona}
{title:Główna księgowa}
{company:Drukarnia Wrona i Synowie Sp. j.}
{addr:ul. Długa 0, 80-831 Gdańsk}
tel. {tel:58 000 04 23}

== two columns of facts
{company:東和ロジスティクス株式会社}
{dept:物流企画部 運行管理グループ}
{name:岩淵 大地} / {roma:Daichi Iwabuchi}
〒230-0051 {addr:神奈川県横浜市鶴見区鶴見中央0-0-0 鶴見センタービル 7F}
Tel: {tel:045-000-0120}  Fax: {fax:045-000-0121}
Mobile: {mobile:080-0000-0122}
E-mail: {mail:d.iwabuchi@example.co.jp}
URL: {url:https://www.example.co.jp}/
=> zip: 230-0051

== a bar association in brackets
{company:弁護士法人あさひ}
{title:弁護士}　{name:真鍋 優}
（東京弁護士会所属 登録番号00000）
〒102-0083 {addr:東京都千代田区麹町0-0-0 麹町スクエア9階}
TEL {tel:03-0000-0210}　FAX {fax:03-0000-0211}
{mail:manabe@example.jp}
=> zip: 102-0083

== an account on note
{title:フリーライター・編集}
{name:鵜飼 朋子}
{mobile:090-0000-0460}
{mail:ukai.tomoko@example.com}
note: @example_note
=> sns: note @example_note

== a name at a company
{name:門脇 早苗}@{company:株式会社テンポ}
{dept:プロダクト部}
{mail:kadowaki@example.co.jp}

== a floor in front of the building
{name:Ananya Krishnamurthy}
{title:Associate Director} - {dept:Partnerships}
{company:Sunbeam Learning Pvt. Ltd.}
{addr:0th Floor, Lotus Chambers, MG Road, Bengaluru 560001}
T: {tel:+91 80 0000 0000}
E: {mail:ananya.k@sunbeam.example.com}

== what a joiner promises
{name:Callum MacAllister}
{title:Joiner & Cabinetmaker}
{mobile:07700 900082}
{mail:callum@macallisterjoinery.example.co.uk}
Fully insured. Free quotes.

== a company in double brackets, and digits as wide as kanji
≪{company:株式会社丸高建設}≫
{dept:土木部} {title:現場監督}
{name:石動 哲}
携帯：{mobile:０８０－００００－１００７}
{mail:isurugi@example.co.jp}

== a department below the title
{name:李思远}
{title:高级工程师}
{company:北京星河示例软件股份有限公司}
{dept:研发中心}
邮箱：{mail:lisiyuan@xinghe.example.com}

== a workshop with a name in katakana
{company:革工房 ソラマメ}
{title:店主} {name:曽我部 稔}
{addr:愛媛県今治市大三島町宮浦0000}
{mobile:080-0000-2102}
{sns:@example_leather}

== what kind of office, in front of its name
{company:一級建築士事務所 アトリエ湧}
{title:代表／一級建築士}　{name:湧井 理恵}
〒604-0001 {addr:京都府京都市中京区押小路町000}
{tel:075-000-3066}
{mail:rie@atelier-yu.example.jp}
=> zip: 604-0001

== a salon, and a given name in Latin letters
{company:ネイルサロン シエル}
{title:ネイリスト} {name:Rina}
{mobile:070-0000-5049}
LINE ID：example-nail
完全予約制
=> sns: LINE example-nail

== a unit in Singapore, and two names for numbers
{name:Lim Wei Jie}
{title:Senior Engineer, Building Services}
{company:Straits Example Consultants Pte Ltd}
{addr:00 Tampines Avenue 0, #00-00, Singapore 529000}
DID: {tel:+65 6000 0000} HP: {mobile:+65 9000 0000}
{mail:weijie.lim@straitsexample.example.com}

== a title in Irish and English
{name:Fergus Mac Giolla Bhríde}
{title:Stiúrthóir / Director}
{company:Oideas Gael Teo.}
{tel:+353 74 000 0739}
{mail:fergus@oideasgael.example.com}

== an account on Slack, and a link for bookings
{name:八重樫 望} / {dept:カスタマーサクセス部}
{company:株式会社リトマス}
Slack: @example
{mail:yaegashi@litmus.example.jp}
打ち合わせのご予約はこちら：https://cal.example.com/yaegashi
=> sns: Slack @example

== a frame of squares
■□■□■□■□■□■□■□■
{company:株式会社ハウスメイク大成}
{dept:リフォーム事業部}　{title:一級建築士}
{name:大西 伸也}
TEL　{tel:086-000-0400}
FAX　{fax:086-000-0401}
MAIL　{mail:onishi@example.co.jp}
HP　{url:https://example.co.jp}
■□■□■□■□■□■□■□■

== a company in katakana whose mail address is in Latin letters
{roma:Haruka Izumisawa} | {name:和泉沢 遥}
{title:Account Executive}
{company:ノルディック・ペイメンツ・ジャパン株式会社}
{addr:0-0-0 Marunouchi, Chiyoda-ku, Tokyo 100-0005}
{tel:+81-(0)3-0000-6009}
{mail:haruka.izumisawa@nordicpay.example.com}

== when a restaurant is open
{company:炭火焼鳥 とり源}
{title:店主} {name:鳥山 源}
〒060-0063 {addr:北海道札幌市中央区南3条西0丁目}
{tel:011-000-3061}
17:00〜24:00　日曜休み
=> zip: 060-0063

== three lines once more in English
{company:株式会社アトラス通信}
{dept:技術本部}
{title:エンジニアリングマネージャー}
{name:須藤 圭吾}
{roma:Keigo Sudo}
{titleEn:Engineering Manager}
{companyEn:Atlas Communications Inc.}
{mobile:070-0000-0240}
{mail:keigo.sudo@example.co.jp}

== a family name from abroad and a Japanese given name
{company:株式会社スカイブルー}　{name:ブラウン 恵}
{dept:広報室}
{mail:brown@example.co.jp}　{tel:03-0000-0420}

== a Vietnamese name in katakana
{name:グエン ティ ラン}
{company:株式会社ミホンテクノ}
{dept:製造部}
{mobile:080-0000-0770}

== signed for somebody else, and who runs the company
Mit freundlichen Grüßen

i. A. {name:Sabine Krause}
{title:Sachbearbeiterin Einkauf}

{company:Nordlicht Leuchten GmbH}
{addr:Industriestraße 0, 24113 Kiel}
Tel.: {tel:+49 431 000016-20}
Fax: {fax:+49 431 000016-99}
{mail:s.krause@nordlicht.example.com}

Geschäftsführer: Jörg Petersen
Amtsgericht Kiel, HRB 00000
USt-IdNr. DE000000000

== an account on X
{name:宇野 りさ}
{title:広報・PR担当}
{company:（株）コトノハ}
{addr:東京都台東区谷中0-00-0}
{mail:pr@kotonoha.example.co.jp}
X: @example_pr
=> sns: X @example_pr

== an office of a university
{name:Matthew Kealoha}
{title:Program Manager}
{company:Example State University}
{dept:Office of International Programs}
{addr:0000 Campus Road, Honolulu, HI 96822}
Phone {tel:808.555.0148}
Fax {fax:808.555.0149}
{mail:mkealoha@example.com}

== the board of the company
Freundliche Grüße

{name:Claudia Reinhardt}
{dept:Personalabteilung}
{company:Stahlwerk Nord AG}
Hafenstraße 0 | 24103 Kiel
T {tel:+49 431 000122}
{mail:c.reinhardt@stahlwerknord.example.com}
{url:www.stahlwerknord.example.com}
Vorstand: Peter Sommer (Vors.), Ulla Frank
Aufsichtsratsvorsitzender: Karl Winter
=> addr: Hafenstraße 0, 24103 Kiel

== a house number in front of a street in Đà Nẵng
{name:Phạm Thu Hà}
{title:Giám đốc điều hành}
{company:Công ty Cổ phần Gốm Việt}
{addr:Số 0, đường Trần Phú, Đà Nẵng}
{tel:+84 236 000 0160}

== a name nobody can guess how to read
{name:百々 千晶}（{yomi:どど ちあき}）｜{roma:Chiaki Dodo}
{company:株式会社ペンタグラフ}　{dept:CX推進室}　{title:シニアマネージャー}
〒105-0001 {addr:東京都港区虎ノ門0-00-0 虎ノ門みほんタワー00F}
M: {mobile:080-0000-6003}
E: {mail:chiaki.dodo@pentagraph.example.com}
W: {url:https://pentagraph.example.com}
=> zip: 105-0001

== Ms. in front of the name
{name:Ms. Sakura Endo}
{title:International Student Advisor}
{company:Mihon University}
{tel:+81 (0)75-000-0170}
{mail:s-endo@example.ac.jp}

== two roles with a person each ? person
{dept:編集} {name:柏木 透}
撮影 真野 陽
{company:雑誌「みちくさ」編集室}
{mail:michikusa@example.com}

== a legal form in front, and the name in quotes
{name:Ieva Kazlauskaitė}
{title:Projektų vadovė}
{company:UAB "Pavyzdys"}
{addr:Gedimino pr. 00, LT-01103 Vilnius}
{tel:+370 5 000 0752}
{mail:ieva@pavyzdys.example.com}

== the direct number and the main one
{name:細貝 理央}
{title:記者}
{company:東都日報社} {dept:編集局 文化部}
〒104-0001 {addr:東京都中央区銀座0-0-0}
直通 03-0000-3038
代表 03-0000-3039
{mail:hosogai-r@totonippo.example.co.jp}
=> zip: 104-0001
=> tel: 03-0000-3038（直通） / 03-0000-3039（代表）

== workdays in Dutch
{name:Femke Hoekstra}
{title:Beleidsadviseur Duurzaamheid}
{company:Provincie Noordveld}
{tel:06 00000412}
{mail:f.hoekstra@noordveld.example.com}
Aanwezig: ma t/m do

== open every day
{name:Suresh Patel}
{company:Patel Brothers Grocers}
{addr:00 Green Lane, Leicester LE5 0AA}
{tel:0116 496 0437}
Open 7 days

== a given name behind a title
{company:スナック 灯}
{title:ママ} {name:京子}
{addr:福岡市博多区中洲0-0-0 2F}
{tel:092-000-4046}

== bookings on LINE
{company:ネイルサロン　ルフラン}
{title:ネイリスト}　{name:芹香}
LINE予約 @example-nail
{tel:045-000-6045}
=> sns: LINE @example-nail
== a labelled name that ends like a department
氏名：{name:石動織部}
会社名：{company:みほん運輸株式会社}
部署：{dept:配車課}
電話：{tel:076-000-0000}
== a given name that ends like a remark
{name:榛原実可}（{roma:Mika Haibara}）
{title:照明デザイナー}
{company:株式会社みほん照明}
{tel:054-000-0000}
== a family name that is a shop as well
{name:魚屋渚}（{yomi:ととや なぎさ}）
{title:運転士}
{company:みほんタクシー}
{tel:073-000-0000}
== a small word of the name in capitals
{name:Tomás DA CUNHA}
{title:Gerente de Vendas}
{company:Papelaria Exemplo}
{tel:+351 21 000 0000}
{mail:tomas.dacunha@example.com}
== a legal form in dots behind a trade
{name:Selin Aksoy}
{title:Purchasing Manager}
{company:Bosporus Shipping A.Ş.}
{tel:+90 212 000 00 00}
{mail:selin.aksoy@bosporus.example.com}
== a note, and nobody's account
{name:石動 渚}
{title:陶芸家}
Note: by appointment only
{mail:nagisa@example.com}
`;

export interface Marked {
  kind: string;
  text: string;
  person: Person;
  asks: string[];
  listed: string[];
}

const MARK = /\{(\w+):([^{}]*)\}/g;

export const MARKED: Marked[] = TEXTS.trim()
  .split(/^== /m)
  .slice(1)
  .map((block) => {
    const [head, ...lines] = block.trimEnd().split('\n');
    const [kind, asked = ''] = head.split(' ? ');
    const person: Person = {};
    const listed: string[] = [];
    for (const line of lines) {
      const [, part, value] = /^=> (\w+): (.+)$/.exec(line) ?? [];
      if (part === 'listed') listed.push(value);
      else if (part) person[part as Part] = value;
      else for (const [, key, said] of line.matchAll(MARK)) person[key as Part] = said;
    }
    const text = lines
      .filter((line) => !line.startsWith('=> '))
      .join('\n')
      .replace(MARK, '$2');
    return { kind, text, person, asks: asked.split(' ').filter(Boolean), listed };
  });
