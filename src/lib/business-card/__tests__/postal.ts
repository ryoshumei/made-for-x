import { postalSlices, type PostalSlice } from '../postal/slices';

/**
 * A few rows of Japan Post's list (KEN_ALL_ROME.CSV) as they are in the file.
 * Japan Post claims no copyright on the postal code data.
 */
export const ROWS = `"1000001","東京都","千代田区","千代田","TOKYO TO","CHIYODA KU","CHIYODA"
"1000005","東京都","千代田区","丸の内　（次のビルを除く）","TOKYO TO","CHIYODA KU","MARUNOUCHI (TSUGINOBIRUONOZOKU)"
"1006004","東京都","千代田区","霞が関　霞が関ビル（４階）","TOKYO TO","CHIYODA KU","KASUMIGASEKI KASUMIGASEKIBIRU(4-KAI"
"1006005","東京都","千代田区","霞が関　霞が関ビル（５階）","TOKYO TO","CHIYODA KU","KASUMIGASEKI KASUMIGASEKIBIRU(5-KAI"
"1006006","東京都","千代田区","霞が関　霞が関ビル（６階）","TOKYO TO","CHIYODA KU","KASUMIGASEKI KASUMIGASEKIBIRU(6-KAI"
"1500000","東京都","渋谷区","以下に掲載がない場合","TOKYO TO","SHIBUYA KU","IKANIKEISAIGANAIBAAI"
"1500041","東京都","渋谷区","神南","TOKYO TO","SHIBUYA KU","JINNAN"
"1500043","東京都","渋谷区","道玄坂","TOKYO TO","SHIBUYA KU","DOUGENZAKA"
"2200012","神奈川県","横浜市　西区","みなとみらい　（次のビルを除く）","KANAGAWA KEN","YOKOHAMA SHI NISHI KU","MINATOMIRAI (TSUGINOBIRUONOZOKU)"
"2500522","神奈川県","足柄下郡　箱根町","元箱根","KANAGAWA KEN","ASHIGARASHIMO GUN HAKONE MACHI","MOTOHAKONE"
"5300001","大阪府","大阪市　北区","梅田","OSAKA FU","OOSAKA SHI KITA KU","UMEDA"
"5300005","大阪府","大阪市　北区","中之島（次のビルを除く）","OSAKA FU","OOSAKA SHI KITA KU","NAKANOSHIMA (TSUGINOBIRUONOZOKU)"
"5620045","大阪府","箕面市","瀬川","OSAKA FU","MINOO SHI","SEGAWA"
"5900078","大阪府","堺市　堺区","南瓦町","OSAKA FU","SAKAI SHI SAKAI KU","MINAMIKAWARAMACHI"
"5900141","大阪府","堺市　南区","桃山台","OSAKA FU","SAKAI SHI MINAMI KU","MOMOYAMADAI"
"5938324","大阪府","堺市　西区","鳳東町","OSAKA FU","SAKAI SHI NISHI KU","OOTORIHIGASHIMACHI"
"6008008","京都府","京都市　下京区","長刀鉾町","KYOTO FU","KYOUTO SHI SHIMOGYOU KU","NAGINATABOKOCHOU"
"6038052","京都府","京都市　北区","上賀茂　松本町","KYOTO FU","KYOUTO SHI KITA KU","KAMIGAMO MATSUMOTOCHOU"
"6018166","京都府","京都市　南区","上鳥羽塔ノ森　下開ノ内","KYOTO FU","KYOUTO SHI MINAMI KU","KAMITOBATOUNOMORI SHIMOHIRAKINOUCHI"
"0600001","北海道","札幌市　中央区","北一条西（１～１９丁目）","HOKKAIDO","SAPPORO SHI CHUUOU KU","KITA1-JOUNISHI(1-19-CHOUME)"
"0600042","北海道","札幌市　中央区","大通西（１～１９丁目）","HOKKAIDO","SAPPORO SHI CHUUOU KU","OODOORINISHI(1-19-CHOUME)"
"0287915","岩手県","九戸郡　洋野町","種市　第１５地割～第２１地割（鹿糠","IWATE KEN","KUNOHE GUN HIRONO CHOU","TANEICHI DAI15-CHIWARI-DAI21-CHIWAR"
"3710026","群馬県","前橋市","大手町","GUMMA KEN","MAEBASHI SHI","OOTEMACHI"
"7850165","高知県","須崎市","浦ノ内出見","KOCHI KEN","SUSAKI SHI","URANOUCHI IZUMI"
"5220317","滋賀県","犬上郡　多賀町","一円","SHIGA KEN","INUKAMI GUN TAGA CHOU","ICHIEN"
"8400027","佐賀県","佐賀市","本庄町　本庄","SAGA KEN","SAGA SHI","HONJOUMACHI HONJOU"
`.replace(/\n/g, '\r\n');

/**
 * Rows built like those of its second list (JIGYOSYO.CSV), the offices with a
 * code of their own. The offices are made up, and nobody has these codes.
 */
export const OFFICES =
  `13113,"ｶﾌﾞｼｷｶﾞｲｼﾔ ﾐﾎﾝ","株式会社　見本","東京都","渋谷区","神南","０－０－０みほんビル","1508901","150  ","渋谷",0,0,0
01101,"ﾐﾎﾝｷﾞﾝｺｳ","みほん銀行","北海道","札幌市中央区","北１条西","０丁目０番地","0608999","060  ","札幌中央",0,0,0
26106,"ﾐﾎﾝｼﾖｳｼﾞ","みほん商事　株式会社","京都府","京都市下京区","四条通烏丸東入","長刀鉾町０番地みほんビル","6008999","600  ","京都中央",0,0,0
03507,"ﾐﾎﾝｽｲｻﾝ","みほん水産","岩手県","九戸郡洋野町","中野","第１地割０番地","0287999","028-79","種市",0,0,0
41201,"ﾐﾎﾝﾀﾞｲｶﾞｸ","みほん大学","佐賀県","佐賀市","本庄町大字本庄","０番地","8408999","840  ","佐賀中央",0,0,0
13113,"ﾐﾎﾝｼﾕﾂﾊﾟﾝ","みほん出版","東京都","渋谷区","","０番地（渋谷郵便局私書箱第０号）","1508902","150  ","渋谷",1,0,0
`.replace(/\n/g, '\r\n');

const slices = postalSlices(ROWS);
/** The file the page loads for the first three digits of a code. */
export const around = (code: string): PostalSlice | null => slices.get(code.slice(0, 3)) ?? null;
