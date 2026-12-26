/**
 * What kind of thing a whole piece of a signature is: a company, a department,
 * a job, a greeting, opening hours. Everything here looks at all of a piece and
 * says yes or no; nothing here searches inside one. The pieces are folded text.
 */
import { PLACES } from '../lines/countries';
import { DEGREE } from '../lines/titles';
import { remembered } from '../remember';
import { isJapanese } from '../text';
import * as world from './world';

const set = (...lists: string[]): ReadonlySet<string> =>
  new Set(lists.join(' ').split(/\s+/).filter(Boolean));
const either = (words: string): string => words.trim().split(/\s+/).join('|');

/** Müller, MÜLLER and Muller are the same word; ß is ss. */
export const plainWord = (word: string): string =>
  word
    .normalize('NFD')
    // the marks of ガ and パ are no accents
    .replace(/(?![\u3099\u309A])\p{M}/gu, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/ı/g, 'i')
    .replace(/đ/g, 'd')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/[’`´]/g, "'");

/** US office is in America, and CONTACT US is something said. */
export const withAmerica = (text: string): string =>
  /\p{Ll}/u.test(text) ? text.replace(/\bUS\b/g, 'USA') : text;

/** Its words in Latin letters, without the signs around them: Head of Design → head, of, design. */
export const latinWords = (text: string): string[] =>
  text
    .split(/[\s,/|()·・&+]+/)
    .map((word) => plainWord(word).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean);

// ---- companies

/** Legal forms and what else can only be a company. */
export const LEGAL =
  '株式会社|有限会社|合同会社|合資会社|合名会社|相互会社|有限責任事業組合|(?:一般|公益|特例)?(?:社団|財団)法人|' +
  '(?:特定非営利活動|NPO|認定NPO|医療|社会福祉|学校|宗教|独立行政|国立研究開発|国立大学|公立大学|地方独立行政|' +
  '農事組合|[一-龠]{2,6}士|特許業務|監査|更生保護)法人(?:社団|財団)?|' +
  '\\((?:株|有|同|合|資|名|一社|一財|公社|公財|社|財|医|福|学|特非|独|宗)\\)|주식회사|유한회사|법무법인|특허법인|회계법인|세무법인|\\(주\\)|\\(유\\)';
const LEGAL_FORM = RegExp(`^(?:${LEGAL})$`);
const WITH_LEGAL_FORM = RegExp(
  `^(?:(?:${LEGAL}).+|.+(?:${LEGAL}|有限公司|有限责任公司|有限責任公司|股份公司|公司|集团|集團))$`
);

/** What the name of a company, a school, a shop ends with. */
const COMPANY_END = either(`
  倶楽部 警察署 消防署 税務署 保健所 公民館 文化会館 市民会館 PTA 同窓会 校友会 父母会 保護者会 父母の会 町内会 商店会 子ども会 子供会 老人会 婦人会 青年会 青年団 学生会 生徒会 管理組合 協議会 連絡会 交流会 愛好会 保存会 友の会 県人会 消防団 合奏団 楽友会 保健センター 福祉センター 醸造元 製造元 販売元 本舗 総本家 総本舗 焙煎所 園芸 玩具 サイクル ハウジング スポーツ 出版部
  大学 大学校 大学院 短期大学 短大 高等学校 高校 専門学校 中学校 小学校 学校 学園 学院 幼稚園 保育園 保育所 こども園 児童館
  研究所 研究機構 研究会 病院 医院 クリニック 診療所 薬局 歯科 眼科 内科 皮膚科 小児科 整形外科 耳鼻咽喉科 動物病院
  美容院 整骨院 接骨院 鍼灸院 整体院 治療院 療術院 事務所 法律事務所 会計事務所 設計事務所 建築事務所 設計室
  議会 市会 警察 警察本部 県警 府警 道警 道庁 公社 機構 基金 士会 師会 消防局
  協会 組合 財団 連盟 連合会 商工会 会議所 振興会 同好会 後援会 実行委員会 委員会 自治会 市役所 区役所 町役場 村役場 県庁 都庁 府庁
  図書館 美術館 博物館 写真館 映画館 水族館 記念館 会館 旅館 動物園 植物園 農園 茶園 果樹園 農場 牧場 養蜂場 漁協 農協 生協
  日報社 新報社 時報社 雑誌社 葬儀社 美術社 印刷社 写真社 製本社 教育社 音楽社 図書社 工業社 産業社 石材社 楽器社 文化社
  商店 商会 商事 商社 商船 書店 書房 書院 書林 書肆 文庫 古書店 酒店 酒造 酒造場 醸造 醸造所 蒸溜所 蒸留所 製茶 茶舗 米店 精肉店
  鮮魚店 青果店 八百屋 魚屋 肉屋 花屋 本屋 酒屋 菓子店 菓子舗 製菓 製菓店 菓子司 洋菓子店 和菓子店 生花店 花店 呉服店 洋品店 洋服店
  時計店 眼鏡店 金物店 家具店 楽器店 靴店 帽子店 自転車店 電器店 電気店 工務店 製作所 製作 工業 工業所 工房 工芸 木工 木工所
  鉄工 鉄工所 陶房 陶芸 窯元 染工 染織 印刷 印刷所 製本 製本所 出版 出版社 新聞 新聞社 放送 放送局 テレビ 通信社 建設 建築 土木 塗装
  造園 設備 電設 電工 電機 電気 電業 産業 物産 興業 興産 実業 総業 通商 貿易 運輸 運送 物流 倉庫 海運 交通 観光 旅行 旅行社 鉄道 航空
  製薬 薬品 化学 化成 製鉄 鉄鋼 金属 精機 精工 機械 機工 石油 瓦斯 食品 食堂 食品店 水産 畜産 林業 農業 不動産 地所 住宅 保険 証券 銀行
  信用金庫 信用組合 郵便局 美容室 理容室 理容店 理髪店 写真室 写真店 写真事務所 映像 映画社 音楽事務所 芸能社 広告社 企画社 画廊 画材店
  電力 斎場 葬祭場 セレモニーホール
  劇団 楽団 合唱団 劇場 座 珈琲 珈琲店 珈琲館 珈琲室 喫茶 喫茶店 喫茶室 茶房 茶寮 茶屋 甘味処 食事処 蕎麦 蕎麦店 寿司 鮨 割烹 料亭 酒場
  居酒屋 焼肉店 焼鳥店 中華料理店 料理店 民宿 温泉 温泉宿 神社 教会 塾 学習塾 進学塾 予備校 道場 教室 音楽教室 料理教室 英会話教室
  整体 鍼灸 鍼灸整骨院 デザイン デザイン事務所 デザイン室 デザインオフィス ワークス ラボラトリー ラボラトリーズ スタジオ アトリエ ギャラリー
  プロダクション プロダクツ プランニング カンパニー コーポレーション ホールディングス パートナーズ アソシエイツ エージェンシー コンサルティング
  システムズ ソリューションズ テクノロジー テクノロジーズ テクノ ソフトウェア ネットワークス メディア クリエイティブ インタラクティブ
  エンタテインメント エンターテインメント エンジニアリング インターナショナル ジャパン サービス サロン ヘアサロン ネイルサロン エステ ヘアー
  カフェ コーヒー コーヒーロースターズ ロースターズ ロースタリー ベーカリー キッチン レストラン ダイニング ビストロ トラットリア ホテル
  ペンション ゲストハウス ハウス ホーム リフォーム ファーム ファクトリー フラワー ガーデン ブックス レコード ミュージック フィルム フィルムズ
  ピクチャーズ パブリッシング スクール アカデミー クラブ フィットネス ヨガ ショップ ストア マーケット モータース 自動車
  自動車整備工場 整備工場 自転車 タクシー クリーニング 工作室 设计 設計 事务所 律师事务所 律師事務所 研究院 餐厅 餐廳 咖啡 书店 酒店 出版社 手作坊 工坊 作坊 商行 企業社 商號 藥局 药房 診所 诊所 書屋 书屋 花坊 茶行 美术馆 医院 醫院 學院 大學 中學 小學 學校 中学 小学 农场 병원 대학교 카페 스튜디오
  전자 무역 건설 은행 보험 제약 출판사 디자인 연구소 상사 산업
`);
/** In katakana these also end other words: スマート, メンバー, コラボ. */
const COMPANY_SHORT = '(?<![ァ-ヶー])(?:バー|バル|ジム|プレス|マート|ラボ|ソフト|ピザ)';
/** What somebody does, and not what they call themselves: 建築設計, Webデザイン, 映像制作. */
const FIELD =
  /^(?:(?:グラフィック|ウェブ|web|ui|ux|ui\/ux|インテリア|プロダクト|パッケージ|ロゴ|空間|建築|ファッション|エディトリアル|広告|書籍|店舗|照明|テキスタイル|ゲーム|情報|映像|舞台|環境|都市|景観|家具|庭園|装丁|ブランド|衣装|意匠|構造|回路|機械|設備|電気|製品|金型|配管|土木|住宅|造園|外構|基本|実施|楽器|動画|音楽|番組|商業|料理|商品|人物|記事|企業|結婚式|婚礼|産業|医療|技術|実務|出版|法律|SNS|EC|HP|経理|事務|家事|運転|日本語|英語|中国語|韓国語|高等|幼児|社会|農業|内装|外装|塗装|解体|新築|注文|中古|輸入|雑貨|ホームページ|サイト|アプリ|システム|ソフトウェア)[・/、 ]?)+(?:デザイン|設計|製作|制作|印刷|建築|工事|撮影|編集|翻訳|通訳|教育|販売|開発|企画|施工|監理|管理|運用|構築|執筆|研究|農業|住宅|デザイン・制作|(?:運用|作成)?代行)$/i;
export const isDoing = (text: string): boolean => FIELD.test(text);
/** The same, but one letter is little to go by: 月光堂, 山田屋, みほん会. */
const COMPANY_LETTER = '[屋堂亭庵荘軒楼窯組会社寺座苑園館塾院家店舎]';
/** What it begins with: 喫茶 月あかり, カフェみほん. */
const COMPANY_START = either(`
  ドラッグストア デイサービス デイケア グループホーム 老人ホーム 特別養護老人ホーム 有料老人ホーム 訪問看護ステーション 訪問看護 訪問介護 居宅介護支援事業所 ケアプランセンター 保育園 幼稚園 こども園 学童クラブ 放課後等デイサービス 児童発達支援
  オフィス デザインオフィス デザイン事務所 建築設計事務所 設計事務所 一級建築士事務所 司法書士事務所 行政書士事務所 税理士事務所 会計事務所 法律事務所 弁護士事務所 社会保険労務士事務所 社労士事務所 特許事務所 探偵事務所
  喫茶 珈琲 純喫茶 カフェ コーヒー 自家焙煎 食堂 大衆食堂 居酒屋 大衆酒場 酒場 立ち飲み 和食 割烹 小料理 料亭 日本料理 中国料理 中華料理 台湾料理 韓国料理
  鮨 寿司 すし そば処 蕎麦処 手打そば 手打ちそば 手打蕎麦 手打ち蕎麦 十割そば 十割蕎麦 生そば 生蕎麦 うどん 手打うどん 手打ちうどん 讃岐うどん ラーメン らーめん 中華そば 焼鳥 炭火焼鳥 焼肉 鉄板焼 お好み焼 お好み焼き たこ焼き
  天ぷら とんかつ カレー 洋食 旅館 民宿 温泉旅館 御宿 ホテル ペンション ゲストハウス 美容室 理容室 理容 美容院 美容サロン ヘアサロン ヘアメイク ネイルサロン エステサロン
  リラクゼーションサロン サロン アトリエ スタジオ 工房 木工房 革工房 ガラス工房 ギャラリー 画廊 古書 古本 古着屋 書店 本屋 絵本屋 花屋 お花屋さん 花工房 雑貨 雑貨店 雑貨屋
  パン工房 パン屋 パン屋さん ベーカリー 菓子工房 お菓子工房 和菓子 和菓子処 御菓子司 洋菓子 焼き菓子 ケーキ工房 パティスリー ショコラトリー ブーランジェリー
  呉服 着物 きもの 陶房 陶工房 木工房 革工房 染工房 織工房 ガラス工房 窯元 鍼灸 鍼灸院 整体 整体院 整骨院 接骨院 治療院 学習塾 進学塾 英会話 ピアノ教室 音楽教室 書道教室 料理教室 茶舗 日本茶専門店 酒蔵 蔵元
  バー スナック ダイニング ビストロ トラットリア リストランテ オステリア ピッツェリア レストラン キッチン 農園 農場 牧場 ファーム 劇団 楽団 合唱団 任意団体
  マッサージ リフォーム 便利屋 八百屋 魚屋 肉屋 米屋 酒屋 占い処 占いの館 保護猫カフェ 猫カフェ ドッグサロン ペットサロン 動物病院 歯科 歯科医院 医院 クリニック
  セレモニーホール 家族葬ホール
  認定こども園 認可保育園 小規模保育園 企業主導型保育園 事業所内保育園 学童保育 フリースクール ケアハウス 立呑み 立飲み 立ち呑み 角打ち 炉端焼き 炉端 串焼き 串揚げ 串カツ もつ焼き 焼きとん 床屋 質屋 鍵屋 ロッジ コテージ
  オーベルジュ 貸別荘 農家民宿 農家民泊 古民家宿 湯宿 道の駅 ワイナリー ブルワリー ライブハウス ジャズ喫茶 ジャズバー ミニシアター
  協同組合 事業協同組合 生活協同組合 農業協同組合 漁業協同組合 企業組合 協業組合 労働組合 森林組合 管理組合 商店街振興組合 信用金庫 信用組合 商工会議所 商工会 社会福祉協議会
`);
/** What a shop or a workshop deals in: 日本酒バル, 一級建築士事務所, 英会話スクール. */
const TRADE = either(`
  酒販 米穀 模型 衣料 衣料品 宝石 貴金属 中古車 カー用品 印章 ピザ 餃子 おにぎり かき氷 漢方 水道工事 電気工事 表具 建具 縫製 製麺 藍染 銀細工 彫金 豆腐 畳 硝子 玩具 スポーツ スポーツ用品 用品 日用品 生活道具 道具 器 うつわ 暮らし くらし 生活 食器 陶器 漆器 刃物 包丁 仏具 仏壇 人形  生地 手芸 毛糸 帽子 靴 鞄 かばん   和紙   布団 ふとん 寝具 カーテン 電器 家電 種苗 燃料 石材 材木 木材 建材 塗料 茶 お茶 銘茶 海苔 乾物 漬物 味噌 醤油 酒  団子 煎餅 せんべい 菓子   果物  天ぷら うなぎ   印鑑 はんこ カメラ タイヤ 薬 くすり
  はり きゅう はりきゅう   あん摩 マッサージ 柔道整復        町家 古民家
  写真 建築 [一二]級建築士 設計 デザイン グラフィック ウェブ ホームページ パソコン スマホ 映像 動画 音楽 楽器 ギター レコード 印刷 看板 広告 企画 編集 出版 翻訳 通訳 法律 会計 税務 特許 弁護士 税理士 司法書士 行政書士 社会保険労務士 社労士 弁理士
  会計士 土地家屋調査士 不動産 住宅 リフォーム リノベーション 塗装 防水 電気 水道 設備 造園 植木 外構 解体 清掃 便利 引越 運送 介護 訪問看護 訪問介護 保育 幼児 子ども こども 親子 学習 進学 個別指導 英会話 英語 [ァ-ヶー]{2,4}語 中国語 韓国語 日本語
  ピアノ バイオリン ヴァイオリン 声楽 ボーカル 書道 習字 そろばん 絵画 美術 陶芸 茶道 華道 生け花 着付け 着物 きもの 和装 呉服 料理 お菓子 ダンス バレエ ヨガ ピラティス 体操 空手 柔道 剣道 合気道 テニス ゴルフ 水泳 乗馬 囲碁 将棋 プログラミング
  美容 理容 ヘア メンズ ネイル まつげ エステ アロマ リラクゼーション 整体 鍼灸 もみほぐし 耳つぼ 動物 ペット ドッグ 犬 猫 花 お花 フラワー 雑貨 アンティーク 骨董 古道具 古着 古本 古書 絵本 ハンドメイド 手作り 手づくり 手仕事 革 レザー 木工 家具 ガラス
  染色 染め 織物 刺繍 刺しゅう 編み物 アクセサリー ジュエリー 時計 メガネ 眼鏡 自転車 バイク 自動車 釣具 おもちゃ 文具 文房具 パン 米粉パン 天然酵母 焼き菓子 洋菓子 和菓子 ケーキ チョコレート アイス ジェラート コーヒー 珈琲 紅茶 日本茶 抹茶 日本酒 地酒
  ワイン クラフトビール ビール 蕎麦 そば 手打ちそば うどん ラーメン カレー 寿司 鮨 海鮮 焼鳥 焼き鳥 焼肉 炭火焼 鉄板焼 居酒屋 和食 洋食 イタリアン フレンチ 中華 韓国料理 タイ料理 インド料理 沖縄料理 郷土料理 創作料理 家庭料理 おばんざい 定食 弁当 お弁当 惣菜 お惣菜
  自家製 自家焙煎 産直 無農薬 有機 オーガニック 自然食 自然食品 鮮魚 精肉 青果 野菜 米 お米 観葉植物 園芸 占い 結婚相談 貸し レンタル 総合 創作 小さな 町の 街の
`);
/** 大和システム, 千歳メディカル: half of what companies are called, and nobody's first name. */
const IS_BUSINESS = RegExp(
  `(?:^|.)(?:${either(`
  システム システムズ システムサービス テック テクノ テクノロジー テクノロジーズ テクニカ ソリューション ソリューションズ サービス サービスズ デザイン デザインズ フーズ フード ホーム ホームズ
  エンジニアリング ネットワーク ネット コンサルティング コンサル エナジー エネルギー ロジスティクス ロジ ロジテック マテリアル ケミカル エステート プランニング プラン クリエイト クリエイティブ
  ワークス ワーク パートナーズ ホールディングス グループ インターナショナル ジャパン コーポレーション カンパニー ファクトリー メディカル ヘルスケア ケア ファーマ バイオ ライフ メディア プロダクツ プロダクト
  プロダクション エンタープライズ エンタテインメント エレクトロニクス エレクトリック オート オートモーティブ モータース モーター トレーディング トラスト キャピタル ファイナンス インベストメント アセット リース
  リアルティ ハウジング ビルド ビルダー ビルダーズ スチール メタル プラスチック パッケージ プリント プリンティング アド アドバンス ソフト ソフトウェア データ コム コミュニケーションズ コミュニケーション ラボ ラボラトリー
  リサーチ エージェンシー エージェント スタッフ スタッフィング キャリア エデュケーション アカデミー スクール ツーリスト トラベル ツアー トランスポート エクスプレス マリン アグリ ファーム ファームズ
  `)})$`,
  'u'
);
export const isBusiness = (word: string): boolean => IS_BUSINESS.test(word);
const IS_COMPANY = RegExp(
  `^(?:.+(?:${COMPANY_END}|${COMPANY_SHORT})(?:\\([^()]{1,8}\\))?|.+(?:${TRADE})(?:店|専門店|工事|工事店)|(?:${COMPANY_START})(?:[ ・][^ ]+|[^ 主長員者]{2,}` +
    // オフィス凛, カフェ灯, but ホテル内, 喫茶室 and 珈琲豆
    '|(?![主長員者内外側前後中横隣裏上下名街町代券風用式車豆店館屋室党碗部業敷姿様等発着行型系流的別製品材料台数費税客席場所課係局科班組会社士師手工界人職味色柄月日年時分])[\\p{Script=Han}]))$',
  'u'
);
/** リフォーム事業部, 大学院工学研究科: a part of something, whatever it begins with. */
const IS_PART =
  /(?<!倶楽|出版|支)部$|[課係]$|^大学院.+(?:研究院|研究科|学府|専攻|課程)$|学研究院$/u;
export const isPart = (word: string): boolean => IS_PART.test(word);
/** 花と緑の店, 海辺の宿: no branch of anybody. */
const IS_PLACE_OF =
  /^(?!当|弊|私|わたし|お?近く|こちら|そちら|駅前|最寄り|他|この|その|あの|街|町|いつ|次)[^ ]{1,10}の(?:お?店|お?宿|工房|教室|食堂|台所|本屋|花屋|パン屋)$/u;
/** 北都銀行みほん支店: who it is, and which part of them, in one word. */
const WITH_BRANCH =
  /^.{2,}(?:銀行|信用金庫|労働金庫|信用組合|協同組合|証券|生命保険|損害保険|新聞社|日報社|放送局)[^ ]{0,12}(?:支店|支部|支局|支所|支社|本店|営業部|営業所|出張所|センター)$/u;
/** みほん紙業, 大和精密: what a firm makes or sells, behind its name. A department has 部 there. */
const GOODS = either(`
  紙業 紙器 製紙 木材 製材 石材 鋼材 鋼業 鉱業 窯業 海産 農産 林産 造船 製麺 製パン 製靴 製帽 製陶 陶業 陶器 陶磁器 織物 織布 縫製 被服 繊維 紡績 毛織 撚糸 製版 包装 梱包 陸運 通運 電子 電装 電線 電器 精密 機器 機材 工機 工作所 建材 建機 建具
  空調 冷機 冷熱 塗料 硝子 ガラス 製鋼 鋳造 鍛造 鈑金 板金 金型 金物 刃物 樹脂 ゴム 薬業 食糧 食肉 青果 乳業 飲料 酒販 米穀 石炭 燃料 ガス 水道 住建 計器 時計 楽器 商工 モータース
`);
const MAY_BE_COMPANY = RegExp(`^.+${COMPANY_LETTER}$|^.{2,8}(?:${GOODS})$`, 'u');

/** Legal forms in Latin letters. The signs in them are gone: S.A. is sa, Co., Ltd. is co, ltd. */
const LATIN_LEGAL = set(`
  inc incorporated llc llp lllp ltd limited corp corporation plc gmbh ggmbh mbh ag kg kgaa ohg ug ev eg ek sarl sas sasu eurl sa snc
  srl srls spa sapa sl slu sau slne bv nv vof ab hb as asa aps oy oyj kk gk pty pte sdn bhd jsc llp pjsc ooo oao zao sro kft zrt bt doo eood ood
  ltda unipessoal eireli sagl cv pvt ptyltd coltd nyrt tbk lda sti oo pllc pc pa mbb fze fzco fzc dmcc ltee ltda. enr scop sci selarl scp eirl spzoo rl ry ks
  gesmbh gesnbr gbr uab berhad kkt ehf hf ohf sicav sprl sprlu scrl bvba cvba asbl vzw osa ivs amba fmba wll cic
`);
/** Forms that stand in front of the name: PT Contoh, Công ty TNHH Mây Xanh. */
const LATIN_LEGAL_FIRST =
  /^(?:PT\.?|CV\.?|UD\.?|UAB|SIA|MB|AB|AS|OÜ|VšĮ|IĮ|Tmi|SPRL|ASBL|VZW|BVBA|SRL|Cong ty|Công ty|CÔNG TY|C[Ôô]ng Ty|DNTN|OOO|ООО|ИП|SC|SARL|SASU?|EURL|SCI|SCOP|SCP|SNC|SRL|S\.?A\.?R\.?L\.?|Ets\.?|[ÉE]ts\.?|[ÉE]tablissements|Fa\.|Firma|Fma\.?|Soc\.|Sociedad|Soci[ée]t[ée]) (?=\p{Lu})/u;
/** Forms that are words as well, or a degree, or a place: in capitals and at the end, behind a name. */
const LATIN_LEGAL_LAST =
  / (?:SE|E?AD|OG|e\. ?U\.|SIA|ANS|DA|KB|AY|MB|SAD|S\.?A\.?L\.?|VšĮ|[KP]\/S|S\.? ?de ?R\.? ?L\.?(?: ?de ?C\.? ?V\.?)?|S\.? ?A\.?(?:P\.?I\.?)? ?de ?C\.? ?V\.?|S\.? ?A\.? ?S\.?|S\.? ?C\.?|S\.?L\.?P\.?|PartG(?: ?mbB)?|B\.?S\.?C\.?\(?c?\)?|W\.L\.L\.?|e\. ?G\.|gGmbH|L\.P\.|N\.A\.)$/u;
/** Drukarnia Wrona i Synowie Sp. j., Baustoffe Kern e. K. */
const LATIN_LEGAL_IN_PARTS =
  / (?:Sp\. ?[jkp]\.(?: ?k\.)?|S\. ?[ck]\.|z o\.? ?o\.?|spol\. ?s ?r\. ?o\.|[kz]\. ?s\.|v\. ?o\. ?s\.|e\. ?V\.|e\. ?K\.|j?\.? ?d\. ?o\. ?o\.|d\. ?d\.|(?:Soc|S)\. ?Coop\.|(?:ltda\.?|eireli)(?: ?[-–])? (?:ME|EPP))$/i;
/** What the name of a company, a school or a shop holds in English and some other languages. */
const LATIN_COMPANY = set(
  `
  stadt gemeinde landkreis gemeente mairie ville comune ayuntamiento ajuntament municipio municipality municipalidad prefeitura camara kommun kommune gmina miasto obec mesto belediyesi chamber parish
  daughters daughter sisters sohne tochter cie fils figli hijos hermanos rescue shelter garden radio tv television news daily weekly fc sc afc cf cc
  bakkerij slagerij yliopisto koulu opisto kaupunki universitet skola skole forlag byra gymnasiet hogskola hogskole uniwersytet politechnika szkola wydawnictwo centrum fundacja stowarzyszenie gabinet pracownia piekarnia cukiernia restauracja
  univerzita nakladatelstvi pekarna egyetem iskola kiado universitatea editura universitesi sirketi yayinlari vakfi
  company co university universitat universite universidad universidade universita universiteit college institute institut instituto academy
  academia akademie school schule ecole escuela scuola polytechnic hochschule studio studios estudio atelier ateliers workshop works werkstatt werk
  manufaktur manufactory lab labs laboratory laboratories laboratoire gallery galerie galeria galleria museum musee museo holdings holding partners associates
  associati partnerschaft foundation fondation stiftung fundacion fondazione association verein asociacion associazione society societe societa sociedad gesellschaft council
  agency agence agentur agencia agenzia consulting consultancy consultants conseil beratung consultoria trading traders trade import imports export exports
  photography photographie fotografie fotografia architects architecture architekten architectes architecten arquitectos architetti
  press publishing publishers publications verlag editions edition editorial editore editora books bookshop bookstore buchhandlung librairie libreria
  music records recordings films film filmproduktion pictures productions production entertainment theatre theater orchestra ensemble
  coffee cafe caffe kaffee kaffeerosterei roasters roastery rosterei bakery backerei boulangerie panaderia panificio patisserie konditorei confectionery chocolates restaurant ristorante
  restaurante bistro brasserie trattoria osteria pizzeria bar pub izakaya kitchen catering deli tea teahouse brewery brauerei brewing winery weingut vineyard vineyards
  distillery domaine chateau bodega bodegas hotel inn hostel guesthouse pension resort ryokan clinic clinique clinica klinik hospital hopital krankenhaus
  praxis pharmacy pharmacie apotheke farmacia dental veterinary spa salon wellness fitness gym yoga dance shop store boutique market supermarket
  solutions technologies technology tech systems software digital interactive networks network robotics electronics electric energy power solar motors
  automotive aviation airlines logistics shipping transport transports freight travel tours tourism real-estate realty properties property immobilier immobilien
  construction builders carpentry joinery schreinerei tischlerei interiors furniture mobel ceramics ceramica pottery textiles fashion couture jewelry jewellery schmuck
  crafts farm farms farmhouse farmshop ferme hof hofladen bauernhof biohof reiterhof gasthof gasthaus gastehaus weinhandlung gardens gartnerei florist flowers foods food industries industrial industrie manufacturing engineering-co bank capital ventures
  investments insurance versicherung assurances law kanzlei rechtsanwalte avocats advogados abogados cabinet notaires steuerberatung translations ubersetzungen traductions
  church ministries mission club league federation union cooperative coop collective kollektiv community center centre zentrum centro group gruppe groupe gruppo grupo
  design designs grafik media communications events services service security care rental rentals repair repairs brothers bros sons maison casa haus
  trust forum charity housing health healthcare medical hospice homes outfitters supply supplies goods teas times gazette tribune herald magazine magazin zeitung zeitschrift newspaper stadtwerke autohaus
  stichting vereniging fonden menuiserie boucherie fromagerie charcuterie epicerie garage pasticceria gelateria macelleria panetteria falegnameria officina taller carniceria ferreteria floristeria
  construtora construcciones constructora construcoes inmobiliaria imobiliaria biuro kancelaria sklep stavby fietsen winkel boekhandel boatworks ironworks bridgeworks brickworks freight cargo courier
  landscaping roofing plumbing heating flooring dentistry orthodontics pediatrics dermatology kennels stables ranch orchard nursery preschool kindergarten kita gymnasium lycee lyceum bibliothek bibliotheque
  archives archive observatory embassy consulate ministry botschaft ambassade committee commission institution organisation organization initiative project projekt werkstatten druckerei brennerei metzgerei schneiderei
  redovisning bygg byggeri mobler mobel mekaniska snickeri frisor frisorsalong begravningsbyra tandlakare advokatbyra arkitektur revision regnskab murer tomrer hotell bokhandel kafe kahvila ravintola
`,
  world.BUSINESSES
);
/** Several of them are a firm: Mokoena Attorneys, Drummond Kerr Architects. */
const isFirmOf = (word: string): boolean =>
  /[^s]s$/.test(word) && LATIN_JOB.has(word.slice(0, -1)) && !/^(?:sale|operation)s$/.test(word);
/** Words that make a line in Latin letters a company only when they close it. */
const ONLY_AT_THE_END = set(`
  garden news daily weekly fc sc afc cf cc tv ville
  co works trade import export press edition film music bar tea spa law care power tech media design digital service services group center centre union
  market store shop engineering production energy security community church food fashion transport property technology software network travel dance union
  health housing home homes trust forum city library times post builders law teas goods supply
`);

/** Architekturbüro, Fahrradwerkstatt, Boekhandel: one long word that says it. */
const LATIN_COMPANY_END =
  /^.{4,}(?:(?<![zs]a)buro|kanzlei|praxis|backerei|metzgerei|tischlerei|schreinerei|druckerei|gartnerei|brauerei|buchhandlung|handlung|werkstatt|werke|verlag|hochschule|klinikum|krankenhaus|apotheke|gesellschaft|akademie|agentur|galerie|theater|museum|bakkerij|drukkerij|bedrijf|byra|byran|bureau|kantoor|praktijk|betrieb|verein|verband|schule|studio|firman|firmaet|kontor|kontoret|foreningen|forlaget|toimisto|liike|kauppa|keskus|iroda|uzlet|laegerne|advokaterne|arkitekterne|revisorerne|frisorerne|huset|gruppen|klinikken|kliniken|centret|senteret|butikken|butiken|verkstad|verksted|vaerksted|vaerkstedet|verkstaden|verkstedet|fabrikken|fabriken|bageri|bageriet|bakeri|bakeriet|bryggeri|bryggeriet|bryggeriet|rosteri|keramikken|galleriet|teatret|teatern|skolan|skolen)$/;
/** City of Fernway, Law Offices of Dana Fernway, Fernway Law Group. */
const LATIN_COMPANY_OF =
  /^(?:the )?(?:city|town|village|county|borough|state|province|government|municipality|embassy|consulate|consulate general|ministry|bank|university|college|church|museum|institute|academy|friends|society|association|federation|league|council|order|house|law offices?|chamber) of |\blaw (?:office|offices|group|firm|practice|chambers)$/;
/** Ville de Fernway, Stadtverwaltung Musterstadt, Kanton Fernway: a town or a country, and who runs it. */
const PUBLIC_BODY =
  /^(?:(?:la )?ville|commune|mairie|m[ée]tropole|r[ée]gion|canton|conseil (?:d[ée]partemental|r[ée]gional|municipal)|communaut[ée](?: de communes| urbaine| d['’]agglom[ée]ration)?|junta|xunta|generalitat|cabildo|concello|intendencia|alcald[íi]a|governo|gouvernement|minist[èeé]r(?:e|io|ie)|pr[ée]fecture|prefeitura|prefectura) (?:d['’](?=\p{Lu})|(?:de |du |des |de la |de l['’]|del |della |do |da |di )(?=\p{L}))|^(?:stadtverwaltung|gemeindeverwaltung|kreisverwaltung|bezirksregierung|landratsamt|kanton|(?:bundes|landes|staats)?ministerium|staatskanzlei|senatsverwaltung) (?:f[üu]r |der |des )?\p{Lu}|^\p{Lu}.* (?:savivaldybė|pašvaldība|linnavalitsus|vallavalitsus|önkormányzat|valiliği|(?:fire|police|sheriff['’]?s?) (?:department|office|service))$/iu;
/** Senft & Partner, Mosegaard & Søn, Fontana & C. */
const AND_PARTNERS =
  /^\p{Lu}.* (?:&|\+|und|and|et|e|y|i|en|og|och|ja|és|și|ve) (?:partners?|partnere|partnerzy|associates?|associati|asociados|associados|associ[ée]s|co|cie|c|cia|c[íi]a|s[öo]hne|sohn|t[öo]chter|sons?|daughters?|hijos?|hermanos|figli|fils|filhos?|irm[ãa]os|zoon|zonen|s[øo]n|s[øo]nner|synowie|synov[ée]|fiai|t[áa]rsa|fiii|o[ğg]ullari|family|friends|company)$/iu;
/** Making homes since 1978: what a company does, and not its name. */
const NO_COMPANY =
  /^(?:making|building|creating|bringing|helping|connecting|designing|crafting|our|your|we)$/;
const isCompanyWord = (word: string): boolean =>
  LATIN_COMPANY.has(word) ||
  (/[^s]s$/.test(word) && LATIN_COMPANY.has(word.slice(0, -1)) && !LATIN_JOB.has(word)) ||
  LATIN_COMPANY_END.test(word);

/** These are English, and in no other language here the same. */
const IN_ENGLISH = set(`
  bakery books bookshop brewery builders building catering ceramics cleaning clothing coffee construction consulting crafts dairy design designs education electrical engineering events fabrics farm farms fashion film films
  finance fishing fitness flooring florist flowers food foods framing furniture gardening gardens gifts glass group hair health homes house insurance interiors jewellery jewelry joinery kitchen kitchens landscaping lighting
  logistics management marketing media moving packaging painting parts pets photography plumbing pottery press printing prints productions properties publishing records removals repair repairs restoration roofing sailing
  school services service shop shops skincare software solutions stationery storage store stores supplies support systems tailoring textiles timber tools toys training travel vision water weddings wines woodwork works workshop yarn
`);

/** Casa, Studio, Atelier: the name of a shop or a firm begins like this. */
export const isTopic = (word: string): boolean => isCompanyWord(plainWord(word));

const lastOf = <T>(list: readonly T[]): T => list[list.length - 1];

export type Strength = 'sure' | 'maybe' | false;

/** Whether all of this is the name of a company, a school, a shop. */
const IS_TEMPLE =
  /^(?:曹洞宗|臨済宗|黄檗宗|浄土宗|浄土真宗|真宗|日蓮宗|日蓮正宗|天台宗|真言宗|時宗|融通念仏宗|法相宗|華厳宗|律宗)[^ ]{0,14}[寺院庵坊]$/u;
/** Savanna Print House. By itself a house is a building, or somebody's name. */
const TRADING_HOUSE =
  /(?:^| )(?:art|arts|auction|bake|beer|book|brew|chop|cider|clay|coffee|craft|curry|dance|design|fashion|flower|gin|glass|guest|malt|media|music|noodle|opera|pancake|picture|pizza|play|print|publishing|smoke|steak|sushi|tea|toy|trading|wine|yoga) house$/;

/** Whatever ends with one of these goes on. */
export const IS_OPEN_END =
  / (?:p[åa]|i|ved|of|de|du|des|di|dos|das|von|vom|f[üu]r|for|at|the|and|und|et|og|och|en|van|het|aan|[àa]|au|aux|del|della|dello|am|im|zum|zur|in|by|with|mit|avec|con|com|para|para la|per|na|w|z|ab|bis|seit|hinter|unter|neben|ohne|durch|gegen|avant|pour|dans|sans|sur|sous|sin|sobre|entre|desde|hasta|su|tra|senza|&|\+)$/;

export const isCompany = remembered((text: string): Strength => {
  if (isJapanese(text)) {
    if (LEGAL_FORM.test(text) || WORK_WORDS.has(text)) return false;
    // オフィスを移転しました
    if (/(?:ます|ました|です|でした|ません|ください|下さい)$/.test(text)) return false;
    // オフィス移転のお知らせ, スタジオ見学会について, 英会話OK
    if (
      /(?:お知らせ|ご案内|ご挨拶|について|の件|はこちら|中|開催|開講|開始|決定|OK|不可|無料|有料|歓迎|厳守|完備)$/.test(
        text
      )
    )
      return WITH_LEGAL_FORM.test(text) && 'sure';
    if (WITH_LEGAL_FORM.test(text)) return !IS_FORM_AND_RANK.test(text) && 'sure';
    if (FIELD.test(text) || IS_JOB.test(text) || IS_PART.test(text)) return false;
    // 電気設備, カフェ事業: a part of a firm as well, when another one is there
    if (IS_FIELD.test(text) || (/事業$/.test(text) && IS_PLAIN_WORK.test(text))) return 'maybe';
    if ([IS_COMPANY, IS_TEMPLE, IS_PLACE_OF, WITH_BRANCH].some((is) => is.test(text)))
      return 'sure';
    return MAY_BE_COMPANY.test(text) && 'maybe';
  }
  const words = latinWords(
    text
      .replace(/ \(haftungsbeschränkt\)$/i, '')
      .replace(/\b(?:\p{L}\.){2,}/gu, (s) => s.replace(/\./g, ''))
  );
  if (words.length < 2 || words.length > 9) return false;
  // behind the shop, the shop: the end of a sentence
  if (words.length === 2 && /^(?:the|an?) /.test(text)) return false;
  if (
    /^(?:behind|under|near|next|opposite|above|below|inside|outside|between|during|for|from|with|by|of|to|and|or|our|your|my|at|in|on|via|per|as|than|because|where|when|which|that|who|not|no|never) /.test(
      text
    )
  )
    return false;
  if (/^(?:(?:our|the|my|new) )?(?:online|web|flagship|pop-?up) (?:store|shop)$/i.test(text))
    return false;
  // Tandlægerne på Torvet, Centre for Design: what ends with such a word is cut
  if (IS_OPEN_END.test(text)) return false;
  if (words.every((word) => /^\d+$/.test(word) || LATIN_LEGAL.has(word))) return false;
  if (LATIN_LEGAL.has(lastOf(words)) || /\b(?:Co\.,|Inc\.|Ltd\.|K\.K\.|G\.K\.)/.test(text))
    return 'sure';
  if (LATIN_LEGAL_FIRST.test(text) || isFirmOf(lastOf(words))) return 'sure';
  if (VIETNAMESE.test(text) && VIETNAMESE_COMPANY.test(words.join(' '))) return 'sure';
  if (LATIN_LEGAL_IN_PARTS.test(text)) return 'sure';
  if (AND_PARTNERS.test(text.replace(/\.$/, '')) || PUBLIC_BODY.test(text)) return 'sure';
  if (startsWithJob(text)) return false;
  const named = text.replace(LATIN_LEGAL_LAST, '');
  // but Key Account Manager SE works in the south-east
  if (named !== text && !isJob(named) && !isDepartment(named)) return 'sure';
  if (/ (?:[AKIP]\/S|S\/A|O[ÜU])$/.test(text) || LATIN_COMPANY_OF.test(words.join(' ')))
    return 'sure';
  if (
    / (?:industrial|trading|business|retail|science|technology|office|commercial|housing) (?:estate|park|centre|center)$/.test(
      words.join(' ')
    )
  )
    return false;
  if (/ real estate$/.test(words.join(' ')) || TRADING_HOUSE.test(words.join(' '))) return 'sure';
  // Thanks, that works for me
  if (
    /^(?:that|this|it|these|those|which|if|when|please|is|are|was|were|be|will|would|could|should|can|may|might|has|have|how|where|who) /.test(
      text
    )
  )
    return false;
  // Toko Buku Andalan is a bookshop, but Toko Kiura is somebody
  if (words[0] === 'toko' && words.length > 2) return 'sure';
  if (NO_COMPANY.test(words[0]) || /^company (?:no|number|reg)$/.test(words.slice(0, 2).join(' ')))
    return false;
  // Same-day repairs, Watch our latest film: in English a name has capitals, or none at all
  const isNamed = !/^\p{Lu}/u.test(text);
  const small = isNamed ? [] : latinWords((text.match(/(?<=[ -])\p{Ll}[^ ]*/gu) ?? []).join(' '));
  const known = words.filter(
    (word) => isCompanyWord(word) && !(small.includes(word) && IN_ENGLISH.has(word))
  );
  const isThere = known.some((word) => !ONLY_AT_THE_END.has(word)) || known.includes(lastOf(words));
  return isThere && known.length < words.length && !isSentence(text) && 'sure';
});
export const isLegalForm = (word: string): boolean => LEGAL_FORM.test(word);
/** 株式会社みほん, Fernway Ltd: a company, whatever else is said there. */
export const hasForm = (text: string): boolean =>
  isJapanese(text)
    ? hasLegalForm(text)
    : latinWords(text).some(isLatinForm) ||
      [LATIN_LEGAL_LAST, LATIN_LEGAL_IN_PARTS, LATIN_LEGAL_FIRST].some((form) => form.test(text));
/** 株式会社みほん: the form and the name in one word. */
export const hasLegalForm = (word: string): boolean =>
  !LEGAL_FORM.test(word) && WITH_LEGAL_FORM.test(word);
const FORM_AT_AN_END = RegExp(
  `^(?:${LEGAL})|(?:${LEGAL}|有限公司|有限责任公司|有限責任公司|公司|集团|集團)$`,
  'gu'
);
/** What a firm is called without its form: みほん for 株式会社みほん, MIHON for 株式会社MIHON. */
export const nameOfFirm = (word: string): string => word.replace(FORM_AT_AN_END, '');
const ONLY_AN_END = RegExp(`^(?:${COMPANY_END})$`, 'u');
/** サービス株式会社, ホールディングス株式会社: nobody is called only that, so the name begins in front of it. */
export const isHalfAName = (word: string): boolean => {
  const name = nameOfFirm(word);
  return hasLegalForm(word) && (isBusiness(name) || ONLY_AN_END.test(name));
};
/** What a small shop is about: 旅と本の宿, 紙の店, 肉のはしもと. One letter alone is too often a part of a name. */
const TOPIC = `(?:[傘紙竹籠布餅肉魚豆鰻鍵食本絵旅森海山花器猫犬茶酒米音光空庭星木石土糸肴服革塩]|${TRADE})`;
const SHOP_KIND = `(?:${COMPANY_START}|${COMPANY_END}|バー|バル|ジム|プレス|マート|ラボ|ソフト|屋|屋さん|店|処|院|室|教室|事務所|専門店|販売|制作|製作|相談所|[・&]|(?<=.)[とのや](?=.))`;
/** It says what kind of shop it is and has no name of its own: 喫茶, 一級建築士事務所, ハンドメイド雑貨. */
const IS_KIND = RegExp(
  `^(?:${COMPANY_START}|(?:${TRADE}|${SHOP_KIND})+|[ァ-ヶー]{2,}(?:カフェ|スタジオ|サロン|バー|ショップ|スクール|キッチン|ダイニング|ベーカリー|レストラン|ホテル|ギャラリー|アトリエ|ハウス|ファーム|クリニック|クラブ|教室|工房|食堂|酒場|喫茶|専門店)|` +
    `${TOPIC}(?:と${TOPIC})?の(?:店|お店|家|宿|森|庭|工房|教室|食堂|広場|学校|会|部屋|図書館|台所)|` +
    '.{1,3}(?:工房|食堂|酒場|茶屋|商店|書店|教室|道場|農園|牧場|旅館|食房|酒房|茶房|料理店))$',
  'u'
);
/** The same without any name in it. ミホンカフェ has one, カフェ&ギャラリー and 小さな本屋 have none. */
const ONLY_KIND = RegExp(
  `^(?:${COMPANY_START}|${COMPANY_END}|${TOPIC}[と・&]${TOPIC}|(?:${TRADE}|${COMPANY_END}|${COMPANY_START}|${SHOP_KIND}|${either(`
    癒し 癒しの いやしの ほぐし もみほぐし ちいさな 小さな まちの 町の 街の 村の 島の 駅前の 路地裏の みんなの 手作りの 手づくりの 自家製の 昔ながらの オーダー オーダーメイド 注文 焼菓子 醤油 味噌 焚き火 キャンプ 旅行 保育 助産 金継ぎ 染織 織物 草木染め 多肉植物 ドライフラワー
    コワーキング シェア レンタル 貸切 会員制 予約制 完全予約制 オンライン 出張 移動 キッチンカー スペース ルーム 会社 作家 職人 専門 直売 直売所 販売所 小屋 蔵 庭 庭園
    館 旅館 写真館 美術館 記念館 図書館 の 場 所 業 施設 ハウス ステーション 代理店 斎場 調剤 フォト セレクト リサイクル 金券 ステーキ ハンバーガー イタリア料理 フランス料理 スープカレー クレープ だんご たい焼き アイスクリーム
    アイラッシュ 脱毛 足つぼ カイロプラクティック スイミング 珠算 教習 ドライビング ボイストレーニング ウクレレ リトミック 認定 認可 認可外 公認 小規模 地域密着型 住宅型 サービス付き 高齢者向け 多機能 介護老人保健 障害者支援 就労支援 就労継続支援 就労移行支援 [AB]型
    地域包括支援センター 子育て支援センター デイサービスセンター ケアセンター リフォームセンター 引越センター 相談支援 児童養護 乳児 母子生活支援 ヘルパー 産婦人科 精神科 心療 小児 矯正 レディース メンタル 皮フ科 泌尿器科 脳神経外科 胃腸科 循環器 総合
    ビジネス カプセル キャンプ スキー 民泊 銭湯 サウナ コインランドリー ガソリンスタンド 興信 測量 不動産鑑定 芸能 経営コンサルタント 中小企業診断士 海事代理士 結婚 葬祭 養鶏 水産加工 ライブ ジャズ 私設 プラネタリウム 練習 ボウリング パーソナル ボクシング マリン ダイビング レンタカー お寺
  `)})+)$`,
  'u'
);
/** It only says what kind of shop or firm it is: what that one is called stands beside it. */
export const isKindOfShop = (text: string): boolean =>
  isJapanese(text) &&
  !WORK_WORDS.has(text) &&
  (ONLY_KIND.test(text.replace(/ /g, '')) || SELLS.test(text));
/** ボタンと糸の店, 木と革の工房: two things, and where they are sold or made. */
const SELLS = /^[^ と]{1,8}と[^ と]{1,8}の(?:お?店|専門店|工房|教室)$/u;
const IS_TRADE = RegExp(`^${TOPIC}$`, 'u');
export const isTrade = (word: string): boolean => IS_TRADE.test(word);
/** 喫茶 月あかり, みほん 珈琲店, Cafe みほん: the first or the last word says what it is. */
export const isShop = (words: readonly string[]): boolean => {
  if (!words.length) return false;
  const says = (word: string) =>
    isJapanese(word)
      ? (IS_KIND.test(word) && !WORK_WORDS.has(word)) || isKindOfShop(word)
      : isCompanyWord(plainWord(word));
  // BARBER SHOP たけうち, みなも HAIR SALON
  const at = words.findIndex((word, i) => i > 0 && isJapanese(word) !== isJapanese(words[0]));
  const latin = at < 0 ? [] : isJapanese(words[0]) ? words.slice(at) : words.slice(0, at);
  const isMixed = latin.length > 1 && latin.length > words.length - 2;
  return (
    says(words[0]) || says(lastOf(words)) || (isMixed && latin.map(plainWord).some(isCompanyWord))
  );
};
/** Inc., GmbH, Co., Ltd.: only the form, and no name. */
export const isLatinForm = (word: string): boolean =>
  LATIN_LEGAL.has(plainWord(word).replace(/[^a-z]/g, ''));
/** PT, Công ty TNHH, Pty Ltd: whose they are is said beside it. */
export const isOnlyForm = (text: string): boolean =>
  text
    .replace(LATIN_LEGAL_FIRST, '')
    .split(' ')
    .every(
      (word) => isLatinForm(word) || /^(?:TNHH|MTV|C[Pp]|TM(?:DV)?|Cổ|Phần|phần|&)$/.test(word)
    ) || LATIN_LEGAL_FIRST.test(`${text} X`);

// ---- departments

/** Member of the Board, Mitglied der Geschäftsleitung, Membre du directoire: a seat, and no club. */
const HAS_A_SEAT =
  /^(?:\p{L}+ )?(?:member|mitglied|membre|membro|miembro|lid|medlem|czlonek|czlonkini|clen) (?:of|der|des|de|du|da|do|del|della|van|i|af|av)\b.*(?:vorstand|leitung|fuhrung|aufsichtsrat|prasidium|conseil|directoire|comite|consejo|junta|consiglio|direzione|comitato|conselho|diretoria|direcao|raad|bestuur|directie|styrelse|styre|direktion|zarzadu|rady|board|executive|management|council|committee)/u;
export const hasSeat = (text: string): boolean => HAS_A_SEAT.test(plainWord(text).trim());

const DEPARTMENT_END = either(`
  部 課 室 係 局 科 班 学部 学科 専攻 分野 領域 研究科 学府 学群 学類 学系 講座 コース グループ チーム ユニット セクション ディビジョン 本部 支部 支店 支社 支所 支局 分室
  總經辦 总经办 辦公室 办公室 研发中心 研發中心 處 处 組 组 해외영업부 부 실
  窓口 営業所 事業所 出張所 事務局 店 工場 センター オフィス 事業部 事業本部 部門 推進室 研究室 編集部 相談室 本社 本店 営業本部 ラボ 中心 팀 본부 사업부 연구실
`);
/** A department that needs no 部: 広報 早瀬 真帆. */
export const WORK_WORDS = set(`
  总经办 總經辦 营销中心 營運部 営業 法人営業 海外営業 総務 人事 労務 人事労務 経理 財務 会計 法務 知財 知的財産 広報 広報宣伝 宣伝 広告 企画 経営企画 商品企画 営業企画 企画営業 販売企画 開発 商品開発
  事業開発 研究開発 技術 生産 生産技術 生産管理 製造 品質管理 品質保証 購買 調達 資材 物流 配送 在庫管理 販売 販売促進 販促 店舗運営 店舗開発 編集 校正 校閲 制作 映像制作
  デザイン マーケティング マーチャンダイジング プロモーション カスタマーサポート カスタマーサクセス カスタマーサービス アフターサービス テクニカルサポート サポート 情報システム 社内システム 情報セキュリティ システム開発 インフラ
  国際 海外事業 新規事業 秘書 事務 庶務 受付 採用 採用広報 人材開発 教務 学務 入試 教育 研修 監査 内部監査 内部統制 設計 施工 施工管理 工事 工務 保守 保全 整備 検査 運行管理
  店舗 売場 厨房 調理 ホール フロア 外商 渉外 管理 総合企画 事業推進 経営管理 経営戦略 電算 出版 取材 報道 中小企業相談所
`);
const FIELDS = either(`
  現場 店舗 施設 顧客 在庫 労務 安全 環境 品質 生産 工程 設備 資産 不動産 物件 賃貸 売買 仲介 法人 個人 海外 国内 新規 既存 地域 広域 首都圏 関東 関西 東日本 西日本 中部 九州 東北 相続 事業 承継 経営 財務 会計 税務 法務 知財 特許
  人材 人事 採用 教育 研修 学生 生徒 入試 入学 就職 進路 図書 広報 宣伝 広告 販促 販売 営業 商品 製品 部品 原料 資材 食品 食材 料理 衛生 情報 通信 システム ネットワーク セキュリティ インフラ データ サーバ サーバー Web ウェブ IT ICT DX EC AI 映像 音楽 出版 編集 書籍 雑誌 記事
  技術 研究 開発 設計 製造 加工 組立 検査 保守 保全 修理 工事 建築 土木 道路 橋梁 河川 都市 造園 電気 機械 空調 配管 物流 配送 輸送 倉庫 通関 貿易 輸入 輸出 国際 医療 看護 介護 福祉 保育 栄養 薬剤 リハビリ 患者 健康 検診 予防 総合 一般 特別 専門 共同 社内 社外 対外 戦略 リスク 危機 防災 災害 警備 運行 運転 車両 整備
  契約 購買 調達 仕入 受注 発注 出荷 納品 請求 債権 与信 審査 融資 保険 年金 証券 投資 資金 予算 決算 監査 内部 統制 株式 総務 庶務 秘書 文書 企画 イベント 催事 展示 会員 予約 宿泊 婚礼 宴会 観光 旅行 スポーツ 文化 芸術 デザイン ブランド マーケティング
`);
const WORKS = either(`
  管理 運営 運用 営業 企画 開発 推進 支援 戦略 設計 製造 販売 サポート サービス 対応 制作 編集 調査 分析 研究 教育 指導 相談 受付 手配 窓口 仲介 統括 促進 開拓 監理 保守 保全 整備 検査 購買 調達 輸送 配送 物流 施工 工事 会計 経理 財務 法務 広報 宣伝 事務 庶務 業務 渉外 連携 交流 振興 育成 改革 改善 構築 導入 企画営業 マネジメント マーケティング プロモーション コンサルティング
`);
const IS_WORK = RegExp(`^(?:${FIELDS}){1,3}(?:・?(?:${FIELDS}))?(?:${WORKS})$`, 'u');
const IS_FIELD = RegExp(`^(?:${FIELDS}|${WORKS})+$`, 'u');
/** Words that stand without 部 only in larger houses. */
const MORE_WORK = either(`
  直販 代理店 先行 組立 運輸 旅客 航空 貨物 輸出入 ネット 通販 放射線 医事 健診 訪問 産学 番組 送出 出納 戸籍 水道 上下水道 農政 農業 市民 協働 議会 選挙 消防 警防 交通 刑事 惣菜 鮮魚 精肉 青果 日配 衣料 家電 コスメ 太陽光 積算 給食 外来 病棟 預金 図書館 商工 売店 事業 基盤 計画 アフター
  ブライダル フード アパレル カフェ レストラン キッチン ハウスキーピング コールセンター ヘルプデスク リテール ロジスティクス サプライチェーン コンプライアンス アライアンス コミュニケーション コミュニケーションズ デジタル コーポレート ソリューション クラウド アプリ ライフ サイエンス
  メディカル ヘルスケア エネルギー モビリティ マテリアル エレクトロニクス オートモーティブ インダストリアル エンタープライズ ファイナンス グローバル ビジネス プラットフォーム テクノロジー イノベーション オペレーション オペレーションズ カスタマー サクセス クライアント パートナー アカウント セールス インサイド フィールド
  エンジニアリング プロキュアメント ファシリティ バックオフィス プロダクト プロジェクト コンテンツ メディア リサーチ リーガル タックス トレジャリー ガバナンス サステナビリティ ダイバーシティ ストラテジー アナリティクス エクスペリエンス エンゲージメント リレーション リレーションズ インベスター パブリック デベロップメント
`);
/** What people do in a studio of their own as well as in a department. */
const STUDIO = either(`
  制作 製作 翻訳 通訳 相談 治療 施術 編集 研究 執筆 撮影 工作 裁縫 図案 意匠 版画 陶芸 書道 茶 出版 朗読 校正 調律 修復 染色 刺繍 手芸 木工 設計 デザイン 写真 音楽 企画 カウンセリング
`);
/** Whom or what a department looks after. */
const CARE = either(`
  お客様 お客さま お客 学生 生徒 市民 県民 区民 町民 消費者 利用者 患者 女性 男性 高齢者 子ども こども 子育て 青少年 若者 留学生 障害者 法律 なんでも 何でも よろず 発達 心理 ハラスメント 暮らし くらし 生活 労働 税 言語 歴史 文学 社会 基礎 応用 先端 中央 本 総 新 第一 第二 第三 と の ・
`);
const IS_PLAIN_ROOM = RegExp(`^(?:${FIELDS}|${WORKS}|${CARE}|${STUDIO})*(?:室|部)$`, 'u');
/** 総務部, 第二営業部, 相談室: every word in front of the 部 is one that offices use. */
export const isPlainRoom = (text: string): boolean =>
  IS_PLAIN_ROOM.test(text) || WORK_WORDS.has(text.slice(0, -1));
const IS_PLAIN_WORK = RegExp(`^(?:${FIELDS}|${WORKS}|${CARE}|${STUDIO}|${MORE_WORK}|[ &/])+$`, 'u');
const SHORT_WORK = set(
  'qa ux ui sre pmo ir hr pr cs it ict dx ec scm crm md mr r&d fp&a esg csr grc m&a bd bi ai ml qc qms cx ex oem odm gtm sdr bdr seo sem cr noc soc csirt psirt'
);
/** 土木, 直販営業, ライフサイエンス, QA: a department, where one is expected. */
export const isPlainWork = (text: string): boolean =>
  isJapanese(text)
    ? IS_PLAIN_WORK.test(text) || !!isDepartment(text)
    : SHORT_WORK.has(text.toLowerCase()) || !!isDepartment(text);
const IS_STUDIO = RegExp(`^.{2,}(?:${STUDIO})(?:室|部)$`, 'u');
/** 小春日和制作室, ことり編集部: a room or a club with a name of its own, which can be the whole. */
export const isOwnRoom = (text: string): boolean =>
  IS_STUDIO.test(text) && !IS_PLAIN_ROOM.test(text);
/** みほん大学病院薬剤部, 医療法人… : a word with the house and the department in it. */
const WITH_HOUSE =
  /^(?!大学|附属|付属|総合|中央|[医歯]学部).{2,}(?:大学|大学院|高等学校|高校|中学校|小学校|病院|医療センター|市役所|区役所|町役場|村役場|県庁|警察署|消防署|商工会議所|連合会|協会)[^ ]+$/u;
/** 三浦左官店; but 大阪支店 is a part of something. */
const IS_SHOP =
  /^(?=.{4,}$)(?!.*(?:[本支]|[号\d]|営業|代理|販売|加盟|直営|専門|旗艦|路面|取次|特約|取扱)店$)[^ ]+店$/u;
/** 校正・校閲, Design / Illustration: things somebody does, one after the other. */
const IS_ENUMERATED = /[・、,/|&]/u;
/** EAST ASIA LOGISTICS, and no company around it: in capitals that is a firm as well as a department. */
export const isDoubtfulUnit = (text: string): boolean =>
  text === text.toUpperCase() &&
  latinWords(text).length > 1 &&
  !IS_ENUMERATED.test(text) &&
  !LATIN_WORK_PAIR.test(text) &&
  !isJapanese(text) &&
  !isOnlyWork(text) &&
  !isUnit(text);
/** PIXEL ART DIRECTION: a word of it is no work, so it is more likely what they are called. */
export const holdsAName = (text: string): boolean =>
  isDoubtfulUnit(text) &&
  latinWords(text).some(
    (word) =>
      !isCommon(word) &&
      ![LATIN_DEPARTMENT, LATIN_WORK, LATIN_SCOPE, LATIN_RANK].some((known) => known.has(word))
  );

/**
 * With no company anywhere in the text, a department that holds a name is one:
 * ことり編集部, Olive Branch Learning, Office notarial Fontaine & Dubreuil. 総務部,
 * 大阪支店 and Department of Art hold none.
 */
export function isOwnUnit(text: string): boolean {
  // Luce 吉祥寺店: the shop, and which one of it
  const branch = /^(.+) [\p{Script=Han}ァ-ヶー]{2,8}店$/u.exec(text)?.[1];
  if (branch) return !branch.split(' ').some((word) => isDepartment(word) === 'sure');
  if (isJapanese(text)) return isOwnRoom(text) || WITH_HOUSE.test(text) || IS_SHOP.test(text);
  if (isUnit(text) || LATIN_WORK_PAIR.test(text)) return false;
  const words = latinWords(text);
  const isPart = (word: string) =>
    /^(?:branch|unit|team|office)$/.test(word) ||
    (LATIN_DEPARTMENT.has(word) && !ALSO_COMPANY.has(word));
  const isKnown = (word: string) =>
    LATIN_DEPARTMENT.has(word) ||
    LATIN_WORK.has(word) ||
    LATIN_SCOPE.has(word) ||
    LATIN_RANK.has(word);
  return (
    words.length > 1 &&
    !words.every(isKnown) &&
    !isPart(lastOf(words)) &&
    (!isPart(words[0]) || /^(?:office|oficina|ufficio|escritorio|kantoor|kontor)$/.test(words[0]))
  );
}
const IS_DEPARTMENT = RegExp(`^.*[^第]${`(?:${DEPARTMENT_END})`}(?:付|付け)?$`, 'u');
/** They end like a department and are none. */
const SHORT_DEPARTMENT =
  /^(?:[一二三四五六七八九十本各当同][部課室係局科班組店社所]|[内外眼歯産婦皮学工理文法商医農林本別専予][科部]|[支分]?[部店社所局室]|[医薬支分当総]局|分室|支[部店社所局]|本[部店社所局])$/u;
const NO_DEPARTMENT =
  /^(?:.*幹部|一部|全部|内部|外部|上部|下部|北部|南部|東部|西部|中部|部室|教室|和室|洋室|個室|満室|空室|来店|入店|閉店|開店|当店|弊店|お店|関係|無関係|結局|(?:得意|専門|対応|取扱い?|主要|注力|関心|研究|業務)(?:分野|領域))$/;

const LATIN_DEPARTMENT = set(
  `
  department dept division div team group section office branch headquarters hq unit bureau faculty faculte fakultat facultad facolta
  abteilung departement departamento dipartimento reparto service direction ufficio afdeling avdelning avdeling osasto dzial oddeleni lehrstuhl bolumu
`,
  world.DEPARTMENTS
);
const LATIN_WORK = set(
  `
  sales marketing engineering operations finance accounting legal hr development research r&d support communications procurement purchasing logistics
  production planning strategy administration design product branding editorial education recruitment vertrieb verkauf einkauf entwicklung forschung buchhaltung
  ventes commercial ressources humaines ventas compras vendite acquisti it hr pr qa ux verkoop inkoop salg myynti
  partnerships alliances programs programmes growth insights experience compliance risk treasury audit payroll membership fundraising outreach admissions innovation sustainability analytics delivery implementation facilities merchandising sourcing advertising publicity
`,
  world.WORK
);
/** Words for a part of something that are the whole just as often: Klinik Melati, Biuro Podróży Zawilec. */
const ALSO_COMPANY = set(`
  group groupe gruppo grupo gruppe grup office institut institute instituto istituto institutt instytut institutul intezet school schule ecole escuela scuola escola skole skola center centre centro zentrum centrum centar
  clinic klinik clinique clinica klinika klinik laboratory lab labor laboratorio laboratoire atelier studio bureau biuro buro byra iroda biro zaklad team unit redaktion editorial service services servizi servicios agency amt dienst mission academy akademie
  auto-ecole faculty college university branch
`);
/** Two and more words that are a department without the word "department". */
/** Marknadsavdelningen, Personeelszaken, Qualitätswesen. */
const LATIN_DEPARTMENT_END =
  /^.{3,}(?:abteilung|avdelning|avdelningen|avdeling|avdelingen|afdeling|afdelingen|enheten|forvaltningen|zaken|dienst|wesen|osasto|hallinto|osztaly|management|marketing)$/;
const LATIN_WORK_PAIR =
  /\b(?:human resources|public relations|customer (?:support|success|service|care)|business development|general affairs|information (?:systems|technology)|quality (?:control|assurance)|corporate planning|investor relations|supply chain|data science|international affairs|recursos humanos|risorse umane|ressources humaines|relaciones p[úu]blicas|recursos humanos|zasoby ludzkie|people (?:&|and) culture)\b/i;
/** What says where or how wide: Global Sales, Product Design. */
const LATIN_SCOPE = set(
  `
  global international overseas domestic regional corporate strategic digital product products brand creative technical field inside retail wholesale
  asia apac emea europe japan pacific east west north south software hardware system systems web mobile platform infrastructure data business commercial
  and of the de des du la und fur der
`,
  world.SCOPES
);

/** みほんゼミナール 立川校: one of its houses. 高校, 自動車学校 and 予備校 are the whole. */
const IS_SCHOOL_AT =
  /^[\p{Script=Han}ァ-ヶー]{2,6}(?<!(?:[高学分本母]|予備|訓練|専門|養成|名門|伝統|認定|提携|姉妹))校$/u;

export const isDepartment = remembered((text: string): Strength => {
  if (hasSeat(text)) return false;
  if (isJapanese(text)) {
    if (WORK_WORDS.has(text)) return 'sure';
    // 見本商店 ends with 店 and is no branch, みほんデザイン室 no room
    if (NO_DEPARTMENT.test(text) || isCompany(text) === 'sure') return false;
    if (IS_WORK.test(text) || IS_SCHOOL_AT.test(text)) return 'sure';
    if ([...text].length === 2) return SHORT_DEPARTMENT.test(text) && 'sure';
    return IS_DEPARTMENT.test(text) && 'sure';
  }
  const words = latinWords(text);
  if (
    /^service (?:commercial|clients?|achats|juridique|comptable|technique|presse|des|de|du)\b/.test(
      words.join(' ')
    )
  )
    return 'sure';
  if (!words.length || words.length > 8 || isSentence(text) || endsWithJob(text)) return false;
  // … make the design: the end of a sentence
  if (/^(?:an?|the|our|your|my|is|are|and|or) /.test(text)) return false;
  // Unit 0, Office 12: a door, and no department
  if (/^(?:unit|office|section|suite|block|studio) [a-z]?\d+[a-z]?$/i.test(text)) return false;
  if (/^r ?& ?d$/i.test(text) || (words.length === 1 && LATIN_DEPARTMENT_END.test(words[0])))
    return 'sure';
  if (startsWithJob(text)) return false;
  if (VIETNAMESE_DEPARTMENT.test(text)) return 'sure';
  if (/\b(?:fire|police|sheriff's?) department$/.test(words.join(' ')) && words.length > 2)
    return false;
  const named = words.filter((word) => LATIN_DEPARTMENT.has(word));
  // Design Group is a part of something, Fernway Group is a company, and so is Instituto Robledo
  const isOwn = named.every((word) => ALSO_COMPANY.has(word)) && !isUnit(text);
  const isOnlyKnown = words.every(
    (word) => LATIN_DEPARTMENT.has(word) || LATIN_WORK.has(word) || LATIN_SCOPE.has(word)
  );
  const isInstitution = isOwn && !isOnlyKnown && !!isCompany(text);
  if (named.length && words.length > 1 && !isInstitution) return 'sure';
  if (LATIN_WORK_PAIR.test(text) && words.length < 6) return 'sure';
  if (!words.some((word) => LATIN_WORK.has(word))) return false;
  const isKnown = (word: string) =>
    LATIN_WORK.has(word) || LATIN_SCOPE.has(word) || LATIN_RANK.has(word);
  if (words.every(isKnown)) return 'sure';
  return LATIN_WORK.has(lastOf(words)) && words.length < 5 && 'maybe';
});

/** Institut für Japanologie, Department of Art: a part of something larger, by its first word. */
export const isUnit = (text: string): boolean =>
  /^(?:institut[eo]?|graduate school|department|dept|division|faculty|fakultat|faculte|facultad|facolta|faculdade|lehrstuhl|chair|school|center|centre|laboratory|laboratoire|laboratorio|lab|section|office|team|klinik|clinique|amt|referat|service|ecole|departement|departamento|dipartimento) (?:(?:of|for|fur|de|du|des|di|der|do|da)(?: |$)|d')/.test(
    latinWords(text).join(' ')
  );

// ---- offices and shops of one company

/** 本社, オフィス, Head Office: which place an address belongs to, and nothing else. */
const SITE = either(`
  本社 本店 本部 支社 支店 支部 営業所 事業所 事務所 出張所 工場 オフィス 店舗 店 スタジオ アトリエ ショールーム 工房 倉庫 自宅 実家 作業場 教室 会場 研究所 センター 登記 登記上 本社事務所 本社オフィス 本社工場 総本店 总部 總部 總公司 总公司 分公司 辦公室 办公室 본사 지사 지점 사무실
`);
const IS_SITE = RegExp(`^(?:${SITE})(?:[ ・/&](?:${SITE}))*$`, 'u');
const IS_NAMED_SITE = RegExp(`^.{1,12}(?:${SITE}|校|院|園)$`, 'u');
const LATIN_SITE = set(`
  office offices headquarters hq branch studio factory plant warehouse showroom workshop store shop lab laboratory home campus buro niederlassung zentrale hauptsitz siege bureau agence filiale sede oficina sucursal ufficio escritorio kantoor vestiging
`);
const SITE_WORDS = set(
  'head main registered principal central corporate company home local our the'
);
/** `only`: it says no more than that: 本社. `named`: it has a name, as 大阪支店, and can be a department too. */
export function isSite(text: string): 'only' | 'named' | false {
  if (isJapanese(text)) return IS_SITE.test(text) ? 'only' : IS_NAMED_SITE.test(text) && 'named';
  const words = latinWords(text);
  if (!words.length || words.length > 4 || !words.some((word) => LATIN_SITE.has(word)))
    return false;
  if (words.every((word) => LATIN_SITE.has(word) || SITE_WORDS.has(word))) return 'only';
  return LATIN_SITE.has(lastOf(words)) && 'named';
}

// ---- jobs and ranks

const RANK = either(`
  代表取締役社長 代表取締役会長 代表取締役 取締役社長 取締役副社長 取締役会長 取締役 専務取締役 常務取締役 社外取締役 専務執行役員 常務執行役員 上席執行役員 執行役員 執行役
  代表社員 業務執行社員 代表理事 副理事長 理事長 専務理事 常務理事 理事 監事 監査役 会計監査人 会長 名誉会長 副会長 社長 副社長 専務 常務 役員 本部長 副本部長 事業部長 事業本部長 営業本部長
  部長 副部長 部長代理 部長補佐 担当部長 次長 課長 副課長 課長代理 課長補佐 担当課長 室長 副室長 係長 班長 主任 副主任 主査 主事 主幹 主席 主計 参与 参事 顧問 相談役 所長 副所長
  支店長 副支店長 支社長 支部長 支所長 営業所長 工場長 副工場長 店長 副店長 店長代理 売場主任 師長 看護師長 婦長 館長 副館長 園長 副園長 院長 副院長 校長 副校長 教頭 学長 副学長 学部長 学科長 学科主任 研究科長 専攻長
  センター長 副センター長 グループ長 チーム長 塾長 教室長 編集長 副編集長 局長 事務局長 事務長 事務局次長 署長 団長 隊長 組長 座長 議長 委員長 副委員長 委員 幹事 書記 監督 助監督 総監督 音楽監督 芸術監督 美術監督
  番頭 審判 外交員 フロント レジ キャッシャー ホールスタッフ 現場監督 現場代理人 工事監督 統括 総括 リード キャプテン 部員 社員 契約社員 派遣社員 正社員 職員 団員 会員 代表 副代表 共同代表 代表者 店主 亭主 女将 若女将 大女将 大将 ママ チーママ マスター 二代目 三代目 四代目 五代目 オーナー 共同経営者 経営者 創業者 共同創業者 創設者 発起人
  主宰 主催 主催者 家元 師範 師範代 住職 副住職 宮司 禰宜 牧師 神父 僧侶 司祭 教授 准教授 助教授 特任教授 客員教授 名誉教授 副教授 助理教授 特聘教授 講座教授 讲座教授 客座教授 名譽教授 助教 助手 講師 非常勤講師 専任講師 教諭 養護教諭 教員 教師 先生 研究員 主任研究員
  上級研究員 特別研究員 客員研究員 博士研究員 研究者 技官 技監 学生 大学生 大学院生 院生 留学生 高校生 卒業生 議員 市議会議員 県議会議員 衆議院議員 参議院議員 市長 副市長 町長 村長 区長 知事 副知事 秘書 社長秘書 役員秘書
  管理者 責任者 店舗責任者 担当者 経理担当 総合職 一般職 技術職 営業職 事務職 専門職 店員 販売員 事務員 作業員 運転手 助産師 棟梁 親方 板前 板長 花板 料理長 副料理長 総料理長 杜氏 蔵人 蔵元 家主 大家 農家 専業農家 主婦 主夫 会社員 会社役員 個人事業主 自営業
  公務員 団体職員 無職 船長 機長 副操縦士 駅長 車掌 司書 学芸員 司会 司会者 声優 俳優 女優 歌手 演歌歌手 落語家 講談師 漫才師 芸人 お笑い芸人 芸能人 作詞家 作曲家 編曲家 指揮者 演奏家 声楽家 楽師 調律師 ピアノ調律師 大工 宮大工 左官 庭師 植木職人 石工 陶工
  鳶 鳶職 農業 漁業 林業 看護婦 保健婦 介護職 介護員 相談員 支援員 指導員 児童指導員 警備員 清掃員 配達員 添乗員 乗務員 客室乗務員 整備工 溶接工 塗装工 配管工 旋盤工 電工 鍼灸師 按摩師 占い師 呪い師 行政書士補 通訳 翻訳 通訳者 翻訳者 同時通訳者 手話通訳者 取材記者 新聞記者 記者
  調査役 審議役 推進役 業務役 考査役 検査役 参事役 融資役 助役 収入役 世話役 査察官 巡査 巡査部長 巡査長 警部 警部補 警視 警視正 警視長 警視監 消防司令 消防司令補 消防司令長 消防監 消防総監 消防士長 消防正監 [一二三准]等?[陸海空](?:佐|尉|曹|士) [陸海空](?:将補?|曹長|士長|准尉)
  医長 機関長 農場長 牧場主 書記長 宗務長 職長 工長 作業長 倉庫番 清算人 管財人 後見人 公証人 保護司 執行官 事務官 監督官 専門官 保安官 インターン生
  專員 負責人 负责人 主編 主编 總編輯 总编辑 企劃 策划 執行長 營運長 財務長 技術長 副理 協理 襄理 特助 經紀人 经纪人 教練 教练 讲师 培训师 護理師 護士 护士 藥師 药师 醫師 医师 創辦人 创办人 店长 店長 组长 組長 处长 處長 科长 科長 部长 客服 采购员 採購員 销售员 銷售員 业务员 業務員
  팀장 과장 대리 부장 차장 사원 주임 대표 대표이사 이사 실장 본부장 변호사 의사 교수 연구원 선임연구원 책임연구원 디자이너 개발자 매니저 엔지니어 기자 작가 원장 강사 점장 사장 회장 상무 전무 감사
  编辑 編輯 記者 经理 經理 总经理 總經理 副总经理 副總經理 总监 總監 董事 董事长 董事長 总裁 總裁 副总裁 副總裁 主管 助理 专员 專員 工程师 工程師 设计师 設計師 律师 律師 会计 會計 顾问 顧問 创始人 創始人 联合创始人 合伙人 研究员 研究員 医生 醫生 老师 老師 教师 翻译 翻譯 摄影师 攝影師
`);
/** Jobs by their last word: 税理士, 薬剤師, 写真家, 小児科医. */
const PROFESSION = either(`
  弁護士 税理士 会計士 計理士 弁理士 書士 労務士 社労士 診断士 建築士 技術士 測量士 調査士 鑑定士 取引士 宅建士 整備士 設備士 運転士 操縦士 消防士 保育士 栄養士 介護士 福祉士 療法士 聴覚士 心理士 理学士 技工士
  衛生士 予報士 案内士 工事士 技能士 施工管理技士 管理技士 臨床工学技士 修復士 代理士 航海士 機関士 通信士 救命士 潜水士 気功士 焙煎士 醸造士 司法修習生 棋士 力士
  医師 獣医師 薬剤師 看護師 准看護師 助産師 保健師 美容師 理容師 整体師 鍼灸師 きゅう師 はり師 マッサージ師 指圧師 整復師 調理師 製菓衛生師 技師 臨床検査技師 放射線技師 庭師 漁師 猟師 狩猟師 占い師 占星術師 易者 能楽師 狂言師 表具師 塗師
  仏師 彫師 蒔絵師 釜師 刀匠 殺陣師 人形師 花火師 手品師 奇術師 絵師 調香師 振付師 着付師 着付け師 研ぎ師 焙煎師 介護士 ペン習字師範 宮司 執事 納棺師 葬祭ディレクター
  作家 画家 写真家 音楽家 建築家 陶芸家 書道家 書家 評論家 漫画家 小説家 脚本家 劇作家 起業家 投資家 専門家 料理家 料理研究家 研究家 芸術家 美術家 彫刻家 版画家 造園家 翻訳家 園芸家 染織家 木工家 随筆家 発明家 活動家 政治家
  舞踊家 舞踏家 舞踊手 武道家 格闘家 登山家 冒険家 探検家 華道家 茶道家 演出家 噺家 実業家 銀行家 歴史家 批評家 思想家 宗教家 美容家 蒐集家 収集家 養蜂家 醸造家 愛好家 工芸家 造形家 装丁家 装幀家 作庭家 詩人 歌人 俳人 仲人 商人 職人 料理人 案内人 世話人 管理人 支配人 総支配人 仕掛人 弁理人 代理人 発行人 編集人 調律人
  学者 技術者 開発者 編集者 校正者 校閲者 解説者 奏者 指導者 経営者 運営者 設計者 制作者 製作者 創作者 教育者 従事者 労働者 配信者 起草者 監修者 著者 著述業 研修者 施術者 伝道者 牧会者
  選手 騎手 投手 助手 運転手 話し手 語り手 狙撃手 奏楽者 検査員 審判員 監視員 飼育員 従業員 配達員 調査員 図書館員 銀行員 駅員 係員 隊員 教習指導員 通信員 特派員 評議員 審査員 編集員
  外科医 内科医 歯科医 眼科医 精神科医 小児科医 皮膚科医 産婦人科医 麻酔科医 獣医 専門医 産業医 開業医 勤務医 主治医 研修医 樹木医 校医 船医 麻酔医 家庭医 総合診療医
  登録販売者 訓練士 装具士 義肢装具士 技士 主任者 浪曲師 専攻医 厩務員 漆芸家 染色家 林業家 監理者
  板金工 機械工 組立工 仕上工 鋳造工 製図工 印刷工 縫製工 木型工 瓦工 鉄筋工 型枠工 とび工 警察官 外交官 裁判官 検察官 自衛官 教官 書記官 税関職員 報道官 弁士 活動弁士 消防団員 地域おこし協力隊
`);
/** What a job made of kanji ends with. Behind a family name it can be a given name: 山田 武士. */
const JOB_LETTER = '[士師者員家手官工医匠役職]';
const KANA_JOB = either(`
  デザイナー エンジニア プログラマー プログラマ ディレクター プロデューサー マネージャー マネジャー マネージャ マネジャ コンサルタント アドバイザー アドヴァイザー プランナー コーディネーター コーディネータ
  アナリスト ライター ルポライター エディター イラストレーター アニメーター フォトグラファー カメラマン ビデオグラファー シネマトグラファー クリエイター クリエーター アーティスト スタイリスト ネイリスト アイリスト
  セラピスト トレーナー インストラクター コーチ カウンセラー オーナー バリスタ シェフ パティシエ パティシエール ブーランジェ ショコラティエ ソムリエ ソムリエール バーテンダー ブリュワー ブルワー ロースター 焙煎士
  フローリスト ガーデナー ガイド ナレーター アナウンサー パーソナリティ モデル ダンサー バレリーナ ミュージシャン ピアニスト ギタリスト ドラマー ベーシスト ボーカリスト ヴォーカリスト ヴァイオリニスト バイオリニスト チェリスト フルーティスト オルガニスト
  シンガー ソングライター コンポーザー アレンジャー リサーチャー サイエンティスト アーキテクト デベロッパー ディベロッパー テスター オペレーター オペレータ アシスタント チーフ リーダー サブリーダー スペシャリスト エキスパート ジェネラリスト
  エバンジェリスト ストラテジスト マーケター マーケッター リクルーター エージェント アソシエイト アソシエイツ パートナー フェロー インターン スタッフ アルバイト フリーランス フリーランサー フリーター ジャーナリスト フォトジャーナリスト レポーター リポーター
  コラムニスト エッセイスト ブロガー ユーチューバー インフルエンサー ファシリテーター キュレーター コンシェルジュ コンシェルジェ ドライバー パイロット アテンダント キャビンアテンダント テクニシャン テクニカルサポート メカニック ケアマネージャー ケアマネジャー ケアマネ
  ワーカー ヘルパー ホームヘルパー ベビーシッター トリマー ブリーダー ハンター ファーマー サーファー アスリート プレーヤー プレイヤー キャスター コメンテーター タレント アクター マジシャン パフォーマー バイヤー マーチャンダイザー パタンナー クチュリエ
  アクチュアリー エコノミスト トレーダー ファンドマネージャー ディーラー ブローカー プレス セールス セールスマン ライブラリアン アーキビスト チューター アーティスティックディレクター キャディ スーパーバイザー ジェネラルマネージャー コンダクター
  ドクター ナース カイロプラクター オステオパス トラックメーカー ビートメーカー アロマセラピスト リフレクソロジスト ヨギー ヨガインストラクター レセプショニスト アドミニストレーター モデレーター ストーリーテラー コピーライター テクニカルライター シナリオライター オーガナイザー メンター
  テラー アジャスター クラーク ベルボーイ ベルマン ドアマン エステティシャン ビューティシャン ポスドク ピエロ パラリーガル ケースワーカー ソーシャルワーカー
  ファウンダー コファウンダー エグゼクティブ プレジデント チェアマン メンバー サポーター ボランティア
`);
/** What a freelancer does is what they are: ヘアメイク, 動画編集, 英日翻訳. */
const CRAFT = either(`
  ヘアメイク ヘアメーク ヘア&メイク メイク メーク 着付け 着付 撮影 写真撮影 動画撮影 動画編集 映像編集 動画制作 執筆 ライティング ナレーション 司会 司会業 朗読 作詞 作曲 編曲 作編曲 作詞作曲 演奏 ピアノ演奏 伴奏 声楽 振付 演出 脚本 装丁 組版 DTP
  特殊メイク 特殊造形 煮方 焼き方 焼方 揚げ場 仲居 巫女 坊守 総代 刑事 検事 判事 杣人 酒匠 探偵 嘱託 内定者 制作進行 編集デスク
  イラスト イラスト制作 似顔絵 漫画 マンガ 書道 書 木彫 彫刻 陶芸 染色 刺繍 金継ぎ プログラミング コーディング Web制作 web制作 ホームページ制作 サイト制作 占い 鑑定 カウンセリング コーチング 家事代行 ベビーシッター 庭づくり 大工仕事
`);
/** Words that stand in front of a job and are never what a shop is called: シニア, パーソナル. */
const IN_FRONT_OF_JOBS = set(`
  シニア ジュニア チーフ アシスタント アソシエイト エグゼクティブ マネージング ゼネラル ジェネラル グローバル リージョナル ナショナル エリア シティ ブロック リード マスター プロ プロフェッショナル フリー フリーランス プライベート パーソナル
  プロジェクト プロダクト プログラム セールス アカウント カスタマー サポート サービス オペレーション ビジネス マーケティング ブランド キャリア ファイナンシャル ファイナンス リサーチ ソリューション コミュニティ コミュニケーション コンプライアンス
  テクニカル クリエイティブ アート アーティスティック グラフィック ウェブ エディトリアル ビジュアル サウンド ライティング モーション キャラクター コンテンツ ソーシャル メディア デジタル ゲーム アプリ アプリケーション ソフトウェア ハードウェア ネットワーク クラウド
  インフラ セキュリティ データ システム テスト フロントエンド バックエンド フルスタック フード ドリンク ワイン コーヒー ティー カラー ヘア ヘアメイク メイク ネイル アロマ スキン ビューティー ボディ リンパ フット エステ スパ ヨガ ピラティス スポーツ フィットネス ダンス バレエ
  ピアノ ギター ボーカル ヴォーカル ボイス ファッション テキスタイル ジュエリー パッケージ インテリア エクステリア ガーデン フラワー グリーン ウェディング ウエディング ブライダル イベント ツアー トラベル ストア ショップ フロア ホール キッチン メンタル ヘルス ライフ ライフスタイル
  ケア リハビリ ベビー キッズ ペット ドッグ リユース リサイクル エコ サステナビリティ イノベーション ストラテジー ストラテジック エデュケーション トレーニング カウンセリング コーチング ファミリー ホーム ハウス リフォーム リノベーション
`);
/** 革工房 ハンドル エリアマネージャー: behind a kind of shop, any other word is what it is called. */
export const isUsual = (word: string): boolean =>
  IN_FRONT_OF_JOBS.has(word) ||
  WORK_WORDS.has(word) ||
  isTrade(word) ||
  IS_JOB.test(word) ||
  IS_FIELD.test(word);

/** Web制作, サウンドデザイン: beside a job, what somebody does as well. */
const DOES =
  /(?:デザイン|制作|製作|編集|開発|企画|撮影|指導|執筆|監修|演出|設計|運営|講師|教室|講座|作り|づくり|翻訳|通訳)$/;
/** 英日・中日翻訳, 英語・フランス語 通訳, 日⇔英: which languages, beside what is done with them. */
const LANGUAGE =
  /^(?:[日英中韓仏独西伊葡露越泰台]{2}|[日英中韓仏独西伊葡露越泰台] ?[⇔⇄→↔<>~-]+ ?[日英中韓仏独西伊葡露越泰台]|(?:[ァ-ヶー]{2,7}|[英独仏]|日本|中国|韓国|広東|北京|台湾)語)$/u;
const IS_JOB = RegExp(
  `^(?:(?:${CRAFT})|.*(?:${RANK})|.*(?:${KANA_JOB})|.*(?:${PROFESSION})|.*担当|.*見習い?|.*職人|.*(?:修士|博士)課程.*|(?:修士|博士)(?:\\d年)?|.*(?:学部|課程|専攻|学科|大学)\\d年(?:生)?|.*\\d年生)(?:代理|代行|補佐?|候補生?|心得|待遇|兼務|[\\d一二三初准]級)?$|^.{2,8}補助員?$|^[\\p{Script=Han}々ヶ]{6,14}[士師員医]$`,
  'u'
);
const MAY_BE_JOB = RegExp(`^(?:.{1,12}${JOB_LETTER}|\\p{Script=Han}{2,8}長)$`, 'u');
/** 医療法人理事長: a form and a rank, and no name between them. */
const IS_FORM_AND_RANK = RegExp(
  `^(?:${LEGAL})(?:代表取締役(?:社長|会長)?|取締役(?:社長|会長)?|代表理事|副?理事長|[専常]務理事|理事|監事|評議員|代表社員|代表|社長|会長|院長|園長|学長|施設長|事務局長|事務長|顧問)$`,
  'u'
);
/** Words that end like a job and are none. */
const NO_JOB =
  /(?:工場|作業所|職員室|書き手|相手|右手|左手|山手|下手|上手|大手|歌い手|切手|空手|勝手|国家|作り手|読者|若者|前者|後者|両者|患者|信者|家族|我が家|一家|全員|満員|(?<![査測鑑判裁])定員|(?:^|[主脇適現兵大悪敵荷使服懲苦労一二同手配])役|富士|[商施加着竣完細図人理起]工|[延成身全波特増助最年生伸]長)$/;

const LATIN_JOB = set(
  `
  fotograaf fotografe ebeniste pegawai juru guru fotografer penulis pelukis arsitek akuntan
  mayor councillor councilor alderman senator ambassador consul editor-in-chief architecte fromager fromagere vertaalster vertaler advocaat advocate direktor direktorin tlumaczka fotografka tierarzt tierarztin
  engineer designer manager director developer programmer coder architect consultant producer editor writer copywriter screenwriter author novelist poet blogger journalist reporter
  correspondent columnist teacher instructor tutor trainer coach educator lecturer professor researcher scientist analyst economist statistician mathematician physicist chemist
  biologist translator interpreter artist musician composer singer songwriter pianist violinist guitarist drummer cellist conductor dancer choreographer actor actress performer
  photographer videographer filmmaker cinematographer animator illustrator painter sculptor ceramicist potter goldsmith jeweler jeweller florist gardener farmer beekeeper
  president chairman chairwoman chairperson chair ceo cto cfo coo cmo cio cpo cro chro vp svp evp avp md founder cofounder co-founder owner proprietor
  entrepreneur partner principal lead leader head officer executive administrator secretary receptionist assistant associate intern trainee apprentice student undergraduate postgraduate postdoc
  fellow candidate representative agent broker dealer buyer planner strategist evangelist advocate specialist expert coordinator organizer organiser supervisor controller inspector auditor
  accountant bookkeeper banker treasurer attorney lawyer solicitor barrister notary paralegal counsel counselor counsellor judge advisor adviser recruiter marketer creator curator
  conservator archivist librarian historian archaeologist anthropologist sociologist psychologist psychotherapist therapist physiotherapist masseur masseuse nurse midwife doctor physician surgeon dentist
  veterinarian pharmacist optician chef cook baker barista bartender sommelier brewer waiter waitress butcher carpenter joiner electrician plumber welder mechanic technician operator machinist
  mason bricklayer plasterer roofer tiler tailor seamstress dressmaker weaver hairdresser barber stylist beautician cosmetologist manicurist driver pilot captain skipper sailor
  steward stewardess guide concierge host hostess moderator presenter broadcaster dj freelance freelancer contractor builder surveyor realtor landscaper decorator
  creative volunteer pastor priest minister rabbi monk yogi athlete referee umpire scout dean provost chancellor rector headmaster headmistress superintendent
  geschaftsfuhrer geschaftsfuhrerin geschaftsfuhrung inhaber inhaberin leiter leiterin leitung abteilungsleiter abteilungsleiterin projektleiter projektleiterin teamleiter teamleiterin
  berater beraterin ingenieur ingenieurin architektin architekt entwickler entwicklerin rechtsanwalt rechtsanwaltin steuerberater steuerberaterin ubersetzer ubersetzerin dolmetscher dolmetscherin
  fotograf fotografin redakteur redakteurin grafiker grafikerin gestalter gestalterin lehrer lehrerin arzt arztin zahnarzt zahnarztin heilpraktiker heilpraktikerin tischler tischlerin schreiner schreinerin
  meister vorstand prokurist prokuristin sachbearbeiter sachbearbeiterin referent referentin mitarbeiter mitarbeiterin wissenschaftler wissenschaftlerin kunstler kunstlerin musiker musikerin
  directeur directrice responsable ingenieure ingenieure avocat avocate traducteur traductrice interprete photographe graphiste gerant gerante fondateur fondatrice cofondateur cofondatrice
  charge chargee chef cheffe journaliste enseignant enseignante professeur redacteur redactrice conseiller conseillere comptable secretaire libraire boulanger boulangere patissier patissiere
  auteur autrice ecrivain illustrateur illustratrice artiste musicien musicienne medecin infirmier infirmiere etudiant etudiante stagiaire presidente
  gerente directora ingeniero ingeniera arquitecto arquitecta abogado abogada traductor traductora fotografo fotografa disenador disenadora periodista profesor profesora
  escritor escritora consultor consultora fundador fundadora propietario propietaria medico medica enfermero enfermera ilustrador ilustradora
  direttore direttrice ingegnere architetto avvocato traduttore traduttrice titolare fondatore fondatrice giornalista grafico amministratore commercialista insegnante docente
  diretor diretora engenheiro engenheira arquiteto arquiteta advogado advogada tradutor tradutora jornalista designer-grafico
  directeur-generaal eigenaar oprichter adviseur ontwerper vertaler ontwikkelaar projektledare vd grundare agare konsult ingenjor arkitekt oversattare fotograf journalist
  advokat daglig-leder radgiver oversetter toimitusjohtaja johtaja suunnittelija kaantaja dyrektor kierownik inzynier tlumacz
  worker teller integrator player commentator examiner clown handler docent professional dispatcher sheriff courier gilder fishmonger carrier bureaucrat lumberjack perfumer chocolatier miner
  connoisseur attendant shepherd janitor firefighter fireman policeman policewoman zookeeper detective stonemason engraver proofreader entertainer jockey peddler bodyguard guard tanner inker salesperson salesman
  saleswoman toastmaster winegrower winemaker preacher glazier clerk lineworker miller astrologer gamekeeper scribe dramaturge printer luthier theologian artisan craftsman craftswoman actuary
  speechwriter golfer narrator pedagogue bookseller breeder delegate registrar diplomat critic magician juggler acrobat comedian comedienne stuntman stuntwoman model herbalist homeopath
  osteopath chiropractor acupuncturist dietitian nutritionist paramedic radiographer sonographer optometrist orthodontist audiologist cashier labourer laborer forester arborist housekeeper caretaker
  babysitter nanny valet butler maid chauffeur cyclist runner swimmer boxer wrestler racer diver climber skier surfer skater sprinter rider announcer anchor newscaster caster youtuber
  streamer influencer podcaster copyeditor typesetter typographer bookbinder calligrapher lithographer printmaker muralist cartoonist caricaturist colorist puppeteer storyteller lyricist arranger
  joinery lecturer planner principal foreman forewoman postman programmer publicist tastemaker taster curate installer fitter rigger scaffolder sweep fixer promoter booker stylist
  photographs producer's singer-songwriter co-owner co-director self-employed webmaster
  auszubildender auszubildende werkstudent werkstudentin praktikant praktikantin kaufmann kauffrau monteur techniker technikerin dozent dozentin pfarrer pfarrerin hebamme psychologe psychologin gesellschafter gesellschafterin
  assistenz sekretariat verkaufer verkauferin kundenberater disponent disponentin buchhalter buchhalterin erzieher erzieherin fotografenmeister lehrstuhlinhaber lehrstuhlinhaberin professorin notar notarin
  adviseur medewerker medewerkster zaakvoerder bestuurder hoofd tekenaar schilder timmerman makelaar notaris huisarts verkoper verkoopster ondernemer
  saljare chef ledare utvecklare ansvarig ekonom larare lakare sjukskoterska radgiver radgivare leder utvikler udvikler laerer sekretaer konsulent indehaver innehaver saelger selger handlaggare forskare
  paallikko kehittaja asiantuntija myyja opettaja laakari assistentti konsultti valokuvaaja yrittaja
  developpeur developpeuse menuisier menuisiere electricien electricienne plombier associe associee gestionnaire assistante technicien technicienne vendeur vendeuse commercial commerciale attache attachee consultante
  formateur formatrice animateur animatrice educateur educatrice bibliothecaire maitre artisane tresorier tresoriere chercheur chercheuse doctorant doctorante juriste concepteur conceptrice realisateur realisatrice
  monteuse coiffeur coiffeuse vigneron vigneronne notaire huissier webdesigner redacteur-en-chef adjoint adjointe coordinateur coordinatrice
  coordinador coordinadora analista jefe jefa encargado encargada tecnico tecnica asesor asesora administrador administradora desarrollador desarrolladora socio socia investigador investigadora maestro maestra
  psicologo psicologa veterinario veterinaria dentista cocinero cocinera enginyer vendedor vendedora contable abogado-a
  responsabile addetto addetta impiegato impiegata consulente coordinatore coordinatrice sviluppatore sviluppatrice progettista geometra ragioniere segretario segretaria tecnico venditore ricercatore ricercatrice professore
  professoressa dottore dottoressa cuoco pasticcere artigiano artigiana fotografa redattore redattrice impresario psicologi
  gestor gestora coordenador coordenadora desenvolvedor desenvolvedora enfermeiro enfermeira contador contadora assessor assessora pesquisador pesquisadora empresario empresaria
  specjalista specjalistka ksiegowy ksiegowa prezes wlasciciel wlascicielka doradca przedstawiciel przedstawicielka programista programistka nauczyciel nauczycielka lekarz adwokat radca projektant projektantka handlowiec asystent asystentka
  jednatel reditel reditelka zastupce zastupkyne vedouci asistent asistentka ucetni majitel majitelka programator ucitel ucitelka lekar konatel riaditel
  ugyvezeto igazgato vezeto menedzser mernok tanar orvos ugyved ertekesito asszisztens tulajdonos
  inginer inginera contabil consilier medic
  mudur muduru muhendis muhendisi mimar uzman uzmani yonetici yoneticisi ogretmen avukat doktor koordinator danisman kurucu temsilci temsilcisi asistan
  manajer direktur kepala staf pengurus penolong jurutera guru dosen sekretaris asisten pemilik pengarah eksekutif wartawan
  hovenier hovenierster redacteur hoofdredacteur eindredacteur overlege overlaege overlakare forstelarer organist harpist flautist flutist clarinetist trumpeter saxophonist percussionist bassist vocalist rapper soprano tenor baritone tuner trader vendor estimator ranger official maintainer
`,
  world.JOBS
);
/** Zimmermann, Boucher: alone on a line it may as well be somebody's name. */
const JOBS_AND_NAMES = set(world.JOBS_AND_NAMES);
const LATIN_JOB_END =
  /(?:ologist|ographer|ician|ycler|maker|zoeker|therapeut(?:e|in|a)?|\wsmith|ologue|ologin|ologe|engineer|designer|developer|manager|director|ist|ista|istin|designerin|(?<!^l|^p|^tr|^ex|^ba|^bap|^bapt|^ins|^res|^cons)iste|..(?:leiter|berater|entwickler|techniker|meister|assistent|manager|fuhrer|lehrer|handler|arbeiter|referent|planer|ingenieur|architekt|redakteur|vertreter|pfleger|gestalter)(?:in)?|..(?:adviseur|medewerker|beheerder|ontwerper|ontwerpster|leider|ontwikkelaar|chef|ledare|leder|radgivare|radgiver|konsult|konsulent|ingenjor|ingenior|utvecklare|utvikler|udvikler|ansvarig|kehittaja|suunnittelija|paallikko|johtaja|asiantuntija|kaufmann|kauffrau|verwalter|verwalterin|makler|maklerin|arzt|arztin|anwalt|anwaltin|direktor|direktorin|hoofd|arts|leraar|schrijver|sjef|maklare|lakare|larare|laerer|arkitekt|laakari|opettaja|hoitaja|insinoori|vezeto|mernok|orvos|tanar|igazgato))$/;
const NO_LATIN_JOB =
  /^(?:.*[kq]u?vist|.*quist|dist|list|mist|twist|fist|gist|wrist|christ|crist|exist|assist|resist|insist|persist|consist|enlist|vista|pista|lista|revista|conquista|paulista|batista|baptista|bautista|evista|trista|callista|calista|sista|baptist|batt?ista|(?:gio?v?an|giam)batt?ista|kidist|tigist|aiste|skaiste|[ck]h?rist(?:a|in)|feist|geist|dienst|kunst|obst|herbst|musician's)$/;
const isJobWord = (word: string): boolean =>
  LATIN_JOB.has(word) ||
  (LATIN_JOB_END.test(word) && !NO_LATIN_JOB.test(word)) ||
  // Lektorin, Autorin
  (/.{5,}in$/.test(word) && LATIN_JOB.has(word.slice(0, -2))) ||
  // Diplom-Übersetzerin, Sócio-gerente
  (/.-\p{L}{4,}$/u.test(word) && isJobWord(word.slice(word.lastIndexOf('-') + 1)));
/** Trưởng phòng Kinh doanh, Giám đốc: in Vietnamese the rank comes first. */
const VIETNAMESE_JOB =
  /^(?:(?:pho |tong )?giam doc|(?:pho )?truong (?:phong|nhom|ban|bo phan|khoa)|pho (?:phong|khoa|ban)|(?:pho )?chu tich|(?:pho )?hieu truong|(?:cua hang|bep) truong|chu (?:cua hang|quan|tiem)|(?:dong )?(?:nha )?sang lap|nhan vien|ky su|(?:chuyen|dieu phoi) vien|quan ly|ke toan|tro ly|thu ky|bac si|giang vien|luat su|kien truc su|lap trinh vien|nha thiet ke|nhiep anh gia|dao dien|ca si|nhac si|hoa si|giao vien|nghien cuu vien|y ta|dieu duong|nha si|duoc si|dau bep|huong dan vien|huan luyen vien|(?:phien|bien) dich vien|nha bao|phong vien|(?:tong )?bien tap(?: vien)?|thu thu|lai xe|thuc tap sinh|co van|dai ly|moi gioi)(?: |$)/;
const VIETNAMESE = /[ăơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđ]/iu;
/** Phòng Kinh doanh, Ban Giám đốc: with its accents, since Phong is somebody's name. */
const VIETNAMESE_DEPARTMENT = /^(?:phòng(?! khám)|ban|bộ phận|khoa|tổ|chi nhánh) (?=\p{Lu})/iu;
const VIETNAMESE_COMPANY =
  /^(?:nha (?:hang|sach|thuoc|xuat ban|may|khach)|khach san|quan (?:ca phe|cafe|an)|tiem (?:banh|toc|vang|anh)|phong kham|benh vien|truong(?: dai hoc| tieu hoc| trung hoc| mam non| cao dang| thpt| thcs)?|dai hoc|hoc vien|trung tam|bao tang|van phong(?: luat su)?|hop tac xa|quy|ngan hang|tap doan|cua hang|sieu thi|thu vien|xuong|cong ty|vien) (?=\S)/;
/** What a freelancer does is what they are: Grafikdesign & Illustration, Translation. */
const LATIN_CRAFT = set(`
  illustration illustrations illustrationen grafikdesign webdesign kommunikationsdesign design photography fotografie translation translations translating interpreting ubersetzung ubersetzungen copywriting editing proofreading
  writing animation videography ceramics woodworking carpentry tattoo makeup hair styling coaching mediation music voice-over text texte redaktion lektorat korrektorat layout satz
`);
/** Freelance, フリーランス: by itself it stands where others have a company. */
export const IS_FREE =
  /^(?:free ?-?lancer?|freiberuflich|freiberufler(?:in)?|selbst(?:st)?[äa]ndig|ind[ée]pendante?|aut[óo]nom[oa]|libero professionista|フリーランス|フリー|個人事業主?)$/i;
const LATIN_RANK = set(
  `
  senior junior chief deputy vice executive managing general acting assistant associate principal lead head sr jr staff regional global national international independent self-employed
  generale general generaux generala geral artistique artistico artistica creativo creativa creatif delegato delegado delegada commerciale comercial grafica grafico graphique technique tecnico tecnica civil
  projet projets proyecto proyectos progetto progetti projektu projekt projecten communication comunicacion comunicazione comunicacao arte arts art executiv executivo ejecutivo ejecutiva zarzadu verkstallande au aux barreau diplom
  certified registered licensed chartered freelance professional master of for the and & in to der die des fur de du la le des del della di da do e y et und en
`,
  world.MODIFIERS
);

/** Design, senior, program, studio: a word for what people do or where, and no part of somebody's name. */
export const isCommon = (word: string): boolean => {
  const plain = plainWord(word).replace(/[^a-z&-]/g, '');
  return (
    !JOBS_AND_NAMES.has(plain) &&
    (isCompanyWord(plain) ||
      isJobWord(plain) ||
      isLatinForm(word) ||
      [LATIN_RANK, LATIN_WORK, LATIN_SCOPE, LATIN_CRAFT, LATIN_FIELD].some((list) =>
        list.has(plain)
      ))
  );
};

const BEFORE_A_JOB = set(world.BEFORE_A_JOB);
/** Naval in Naval Architect, Marketing in Marketing Manager; but Nielsen in Mads Kjær Nielsen Partner is a name. */
export const beginsAJob = (word: string): boolean =>
  !DEGREE.test(word) &&
  (BEFORE_A_JOB.has(plainWord(word)) || isCommon(word) || !!isJob(word) || !!isDepartment(word));

/** These are what firms are called as well: LIFE PARTNER, HOME DOCTOR. */
const ALSO_A_FIRM = set(`
  partner planner creator creative maker master doctor leader lead head pioneer trader producer concierge guide coach chef baker barber tailor model pilot captain
  scout host guard runner driver player ranger builder artist artisan printer carrier courier owner professional freelance fellow agent broker dealer general
`);
const CLOSES_A_DEPARTMENT = /^(?:department|dept|division|div|section|branch|headquarters|hq)$/;
/**
 * CEO, Sales Manager, Design Dept., 営業部, 代表取締役: what somebody does, or where
 * in the house. DESIGN, STUDIO, PARTNERS, 企画 and 設計 say that too, and are what
 * firms are called.
 */
export const isOnlyWork = (text: string): boolean => {
  if (isJapanese(text))
    return text
      .split(' ')
      .every(
        (word) =>
          (isJob(word) === 'sure' || isDepartment(word) === 'sure') &&
          !WORK_WORDS.has(word) &&
          !IS_WORK.test(word) &&
          !isBusiness(word)
      );
  const words = latinWords(text);
  if (!words.length) return false;
  if (CLOSES_A_DEPARTMENT.test(lastOf(words))) return words.length > 1;
  return isJob(text) === 'sure' && !ALSO_A_FIRM.has(lastOf(words));
};

/** "Head of Design", "Freelance Illustrator": some word of it is a job, and none says otherwise. */
/**
 * Guida turistica, Técnico de laboratorio, Fachanwältin für Arbeitsrecht: the
 * job first, and what follows begins with a small letter. A name goes on with
 * a capital one, or with van and de la.
 */
const startsWithJob = (text: string): boolean => {
  const [one, two, three = ''] = text.split(/\s+/);
  const job = plainWord(one);
  if (!two || !/^(?:\p{Ll}|d['’])/u.test(two) || !isJobWord(job)) return false;
  return (
    !JOBS_AND_NAMES.has(job) ||
    !/^(?:van|von|de|del|della|di|da|la|le)$/.test(two) ||
    /^\p{Ll}/u.test(three)
  );
};
/** Departamento Comercial, Ufficio tecnico: these are a job only when they stand alone. */
const ALSO_ADJECTIVE =
  /^(?:commercial[e]?|comercial|tecnic[oa]|technique|grafic[oa]|medic[oa]|administrativ[oa])$/;

/** 3年, 修士課程2年, M1: what a student writes behind the subject. */
const YEAR_OF_STUDY =
  /^(?:(?:学部|修士|博士|大学院|博士前期|博士後期)(?:課程)? ?)?[1-6一二三四五六](?:年(?:生|次)?|回生)$/u;

export const isJob = remembered((text: string): Strength => {
  if (YEAR_OF_STUDY.test(text) || hasSeat(text)) return 'sure';
  if (HONOUR.test(text)) return false;
  if (isJapanese(text)) {
    // イラストレーター/デザイナー, 取締役 兼 CTO, 所長 一級建築士
    const parts = text
      // 代表取締役CEO
      .replace(
        /(?<=[\p{Script=Han}ー])(?=(?:C[A-Z]{1,2}O|GM|S?VP|EVP|MD|PM)(?:$|[ /・&+、,兼]))/gu,
        ' '
      )
      .split(/ ?(?:[/・&+、,]|兼) ?| /)
      .filter(Boolean);
    const each = parts.map((part) => {
      if (!isJapanese(part)) return isJob(part);
      // 株式会社ベストパートナー: whoever is called like this is no partner
      if (hasLegalForm(part) && !IS_FORM_AND_RANK.test(part)) return false;
      if (IS_JOB.test(part)) return 'sure';
      // フリーランス広報, フリーの編集
      const [, work] = /^フリー(?:ランス|の)の?(.+)$/.exec(part) ?? [];
      if (work && (WORK_WORDS.has(work) || DOES.test(work))) return 'sure';
      return MAY_BE_JOB.test(part) && !NO_JOB.test(part) && 'maybe';
    });
    if (each.every((strength) => strength === 'sure')) return 'sure';
    // 作曲・編曲・サウンドデザイン
    const isCraft = (part: string, i: number) =>
      each[i] === 'sure' || DOES.test(part) || LANGUAGE.test(part);
    if (/[/・&+、,]/.test(text) && each.includes('sure') && parts.every(isCraft)) return 'sure';
    // 英語 通訳
    if (lastOf(each) === 'sure' && parts.slice(0, -1).every((part) => LANGUAGE.test(part)))
      return 'sure';
    // フォトグラファー/レタッチャー: beside one job, another
    const isBeside = /[/・&+、,]|兼/.test(text) && each.includes('sure');
    if (
      isBeside &&
      parts.every(
        (part, i) => each[i] || /^[ァ-ヶー]{3,}[ーャ]?(?:ー|スト|リスト|ナー)$/u.test(part)
      )
    )
      return 'sure';
    // シニア エンジニア, Web デザイナー, パーソナル トレーナー: the job closes the run
    const isLed =
      parts.length < 4 &&
      lastOf(each) === 'sure' &&
      parts.slice(0, -1).every((part, i) => each[i] || /^[ァ-ヶー]+$|^[\w.&/#+-]+$/u.test(part)) &&
      // ネイルサロン ルル 助産師: a shop, what it is called, and somebody in it
      !parts.some(
        (part, i) => i < parts.length - 2 && isKindOfShop(part) && !isUsual(parts[i + 1])
      ) &&
      // ジョン・スミス 司会 is somebody, ヘア・メイク アーティスト is not
      !(/^[ァ-ヶー]{2,}[・=][ァ-ヶー]{2,} /.test(text) && !parts.slice(0, -1).some(isUsual)) &&
      // カスタマーサポートグループ 次長
      !parts.slice(0, -1).some((part) => isDepartment(part) === 'sure' && !WORK_WORDS.has(part));
    if (isLed) return 'sure';
    return each.every(Boolean) && 'maybe';
  }
  const words = latinWords(text);
  if (VIETNAMESE_JOB.test(words.join(' ')) && words.length < 10) return 'sure';
  if (!words.length || words.length > 9 || isSentence(text) || words[0] === 'service') return false;
  // an SEC-registered investment adviser: the middle of a sentence
  if (/^(?:an?|the|our|your|my|is|are|and|or|by|to|with|Your|Our|My) /.test(text)) return false;
  if (/^(?:MR|MC|PM|PL|PdM|PjM|SE|SV|PG|AD|VJ|TJ)$/.test(text)) return 'sure';
  if (/^(?:\w+ )?chief of staff$/.test(words.join(' '))) return 'sure';
  if (startsWithJob(text)) return 'sure';
  const jobs = words.filter(isJobWord);
  if (words.length > 1 && jobs.length > 0 && jobs.every((word) => ALSO_ADJECTIVE.test(word)))
    return false;
  if (!jobs.length)
    return (
      words.every((word) => LATIN_CRAFT.has(word) || word === 'und' || word === 'and') && 'maybe'
    );
  if (words.some((word) => LATIN_LEGAL.has(word) && word !== 'as' && word !== 'md')) return false;
  const isKnown = (word: string) =>
    jobs.includes(word) || LATIN_RANK.has(word) || LATIN_WORK.has(word) || LATIN_SCOPE.has(word);
  if (words.every(isKnown)) return 'sure';
  return 'maybe';
});

/** Interior Design, Wedding Photography: what somebody does, and nobody's name. */
const LATIN_FIELD = set(`
  interior graphic floral flower garden landscape product lighting sound set stage costume textile furniture jewelry jewellery motion ui service editorial packaging type book exhibition event wedding hair nail food film video music
  art photo game visual industrial architectural urban ceramic fashion portrait commercial documentary street travel sports nature wildlife technical medical legal literary surface character concept
`);
const LATIN_DOING =
  /^(?:design|photography|production|styling|direction|management|planning|consulting|translation|editing|marketing|development|illustration|making|curation|services?)$/;
/**
 * Sampan Studio, Oficina do Livro: who somebody works for, when it stands behind
 * their job. Interior Design and Marketing Services are what they do.
 */
export function isFirm(text: string): boolean {
  if (isCompany(text) !== 'sure' || isJob(text)) return false;
  if (isDepartment(text) === 'sure' && !isOwnUnit(text)) return false;
  const words = latinWords(text);
  const isKnown = (word: string) =>
    LATIN_FIELD.has(word) || LATIN_WORK.has(word) || LATIN_SCOPE.has(word) || LATIN_CRAFT.has(word);
  return !(LATIN_DOING.test(lastOf(words)) && words.slice(0, -1).every(isKnown));
}

/** Pastry Chef, Director of Audiography: the job closes the run or is said more exactly. */
export function endsWithJob(text: string): boolean {
  const words = latinWords(text);
  const end = words.findIndex((word) => /^(?:of|for|in|at|on|to)$/.test(word));
  const last = words[(end > 0 ? end : words.length) - 1] ?? '';
  const isAlone =
    !ALSO_ADJECTIVE.test(last) || words.length === 1 || words.slice(0, -1).some(isJobWord);
  return isJobWord(last) && isAlone;
}

// ---- what is on no card

export { DEGREE, SUFFIX } from '../lines/titles';

/** 博士（理学）, 工学博士, MBA: earned, and no job. */
export const IS_DEGREE =
  /^(?:(?:[\p{Script=Han}]{1,6})?(?:博士|修士|学士)(?: ?\([^()]{1,12}\))?|(?:[A-Z][A-Za-z]{0,3}\.?){1,4}(?: ?\([^()]{1,20}\))?)$/u;
/** Certified Project Management Professional: the long form of PMP. */
export const IS_CERTIFICATE =
  /^(?:(?:[\p{L}&-]+ ){0,3}?Certified (?:[\p{L}&-]+ ){1,5}(?:Professional|Practitioner|Associate|Specialist|Expert|Owner|Master|ScrumMaster|Administrator)|Certified ScrumMaster)(?: ?\([A-Z-]{2,8}\))?$/u;

/** She/her, (Ms): how to speak of somebody. */
export const PRONOUNS =
  /^\(? ?(?:(?:she|he|they|xe|ze|any|elle|il|iel|sie|er)(?: ?\/ ?(?:her|hers|him|his|them|theirs|they|she|he|hir|zir|any|elle|la|lui|ihr|ihm)){1,3}|mr|mrs|ms|mx|miss)\.? ?\)?$/i;

/** Somebody else, by the way they are addressed: 田中 太郎 様. */
export const ADDRESSEE = /(?:様|さま|殿|御中|各位|(?<!屋)さん|先生方?)(?:へ)?$/u;
export const FORMER_NAME =
  /^(?:(?:旧姓|旧名|本名)(?: ?[:：]? ?.+)?|(?:née|nee|geb\.?|geborene|formerly)(?:[ :：]+.+)?)$/iu;

const CLOSING = [
  // English
  '(?:(?:with )?(?:my |our )?(?:best|kind|kindest|warm|warmest|many|good|fond|friendly) )?(?:personal )?(?:regards|wishes)|with (?:gratitude|thanks|appreciation|love|respect|best regards)(?: .*)?|in gratitude|thanking you.*|yours(?: ever| aye)?|(?:lots of |much )?love|peace|xo+|xx+|onwards?|stay (?:safe|well|curious).*|have an? .* (?:day|weekend|week|evening).*|(?:speak|talk|see you) soon|looking forward .*|best|all the best|warmly|sincerely|(?:yours|very) (?:sincerely|truly|faithfully)|sincerely yours|respectfully(?: yours)?',
  '(?:many |best )?thanks?(?: you)?(?: (?:very|so) much| again| in advance| and .*)?|cheers|take care|nga mihi.*|kia ora.*|mauri ora|slainte.*|le (?:meas|gach dea-ghui)|cofion.*|yn gywir|hello.*|hi(?:[ ,].*)?|dear .*|good (?:morning|afternoon|evening).*|sent (?:from|with) .*|get outlook .*|--+ ?',
  // German, Dutch, Scandinavian
  '(?:mit )?(?:den )?(?:freundlich|best|viel|lieb|herzlich|schon|sonnig)(?:e|en|em|er|ste|sten)? gr(?:u|ue)(?:ss|sse|ssen|essli)(?: .*)?|herzlichst|ihr team|gr(?:u|ue)e?sse(?: aus .*)?|mit vorzuglicher hochachtung|mfg|vg|lg|gruss|hochachtungsvoll|(?:vielen |herzlichen )?dank.*|hej.*|hei .*|beste .*|geachte .*|hallo.*|guten (?:tag|morgen|abend).*|sehr geehrte.*|liebe[rs]? .*|moin.*|servus.*',
  '(?:met )?(?:vriendelijke|hartelijke|warme|beste|zonnige) groet(?:en|jes)?(?: uit .*)?|groet(?:en|jes)?(?: uit .*)?|mvg|bedankt|(?:med )?(?:de )?(?:basta |vanlig(?:a)? |varma? |hjartlig(?:a)? |venlige? |vennlige? |bedste |beste |mange |kaerlig |varme? )(?:halsningar|halsning|hilsen|hilsener|hilsner)|mvh|vh|kh|halsningar|hilsen|vanligen|allt gott|ha det (?:bra|godt)|tack|tak|takk|(?:ystavallisin |parhain |lampimin )?terveisin|terveisia|ystavallisesti|kiitos|yt|hoogachtend|fijne dag.*|alles gute|bis bald|schonen (?:tag|abend).*|bestu? kve[dð]jur?|me[dð] kve[dð]ju|kaer kve[dð]ja|(?:vriendelike |beste )?groete',
  // French, Spanish, Italian, Portuguese
  '(?:bien |tres )?(?:cordialement|amicalement|sincerement|chaleureusement)|bien a (?:vous|toi)|amities|au plaisir.*|(?:tres )?(?:bonne|belle) (?:journee|soiree|semaine|continuation).*|bon week-end|(?:sinceres |meilleures )?salutations(?: distinguees)?|respectueusement|merci.*|bonjour.*|bonsoir.*|ch[ée]re? .*|salut.*|bonne journee|a bientot|veuillez agreer.*',
  '(?:un |reciba un |mis )?(?:cordial(?:es)? |afectuosos? )?saludos?(?: cordial(?:es)?| afectuosos?)?|(?:muy )?atentamente|atte|cordialmente|que tengas? (?:un )?.*|(?:feliz|buen) (?:dia|semana|fin de semana)|un saudo|saudos|unha aperta|una abracada|atentament|adeitasunez|ondo izan|agur bero bat|(?:muchas )?gracias|hola.*|(?:un )?(?:fuerte |gran )?abrazos?|estimad[oa].*',
  '(?:cordiali |distinti |un |tanti |cari |un caro |un cordiale )?salut[oi]|in fede|grazie.*|buongiorno.*|gentile .*|a presto|buon(?:a giornata|a serata| lavoro| weekend).*|atenciosamente|(?:com os )?(?:melhores )?cumprimentos|att|bo(?:m|a) (?:dia|trabalho|semana|tarde|fim de semana)|(?:um )?(?:grande )?abracos?|saudacoes|saudos|salutacions|cordialment|obrigad[oa]|ola.*',
  // Christmas and the like
  "merry christmas.*|happy (?:new year|holidays|easter|thanksgiving|diwali|hanukkah|eid).*|season'?s greetings.*|froh(?:e|es) (?:weihnachten|ostern|festtage|feiertage|fest|neues).*|(?:ein )?gutes neues.*|schone feiertage.*|joyeux noel.*|bonnes? (?:fetes|annee).*|feliz (?:navidad|natal|ano).*|felices fiestas.*|buon[ea]? (?:natale|feste|anno|pasqua).*|fijne feestdagen.*|prettige (?:kerst|feest)dagen.*|gelukkig nieuwjaar.*|god jul.*|gott nytt ar.*|godt nytar.*|gl(?:ae|a)delig jul.*|hyvaa joulua.*|wesolych swiat.*|vesele vanoce.*",
  // further off
  'z powazaniem|z wyrazami szacunku|(?:serdecznie )?pozdrawiam(?: serdecznie)?|(?:serdeczne )?pozdrowienia|milego dnia|(?:s|so) (?:pratelskym |srdecnym )?pozdrav(?:em|en|om)|s uctou|hezky den|dekuji|dakujem|cu (?:stima|respect|drag|consideratie)|o zi (?:buna|frumoasa)|toate cele bune|(?:srdacan |lijep |lep )?pozdrav|s postovanjem|lugupidamisega|parimat|parimate soovidega|tervitades|ar cienu|ciena|jauku dienu|pagarbiai|su pagarba|geros dienos|me ektimisi|φιλικα|με εκτιμηση|ευχαριστω.*|udvozlettel|udv|tisztelettel|koszonom|szep napot|me respekt|pershendetje|saygilarimla|saygilar|iyi (?:calismalar|gunler)|kolay gelsin|tesekkurler|tran trong(?: kinh chao| cam on)?|kinh thu|than (?:men|ai)|cam on.*|salam(?: hormat| hangat| sejahtera)?|hormat (?:kami|saya)|selamat (?:pagi|siang|sore|malam|petang|sejahtera|bekerja|beraktivitas)|lubos na gumagalang|maraming salamat|(?:sekian,? )?terima kasih|yang benar|salamat.*|asante.*|dhanyavaad|sadar|sevgiler|с уважением|с уважение|з повагою|спасибо|(?:с )?наилучшим[иі] пожелани(?:ями|я)|всего (?:доброго|наилучшего)|хорошего дня|поздрави|хүндэтгэсэн',
  '感谢.*|感謝.*|谢谢.*|謝謝.*|此致(?: ?敬[礼禮])?|敬[礼禮]|[顺順敬即并並谨謹恭专專]{1,2}[祝颂頌候].{0,10}|祝(?:好|您|你|大家|贵|貴|生意|工作|商|安|新|一切|愉|顺|順|身|万|萬|福|春).{0,10}|敬上|谨启|謹啟|您好.*|你好.*|감사합니다.*|안녕하세요.*|드림|올림|수고하세요.*',
  '.*(?:から|より|を使用して|を使って)送信(?:しました|されました)?|(?:从|從).*(?:发送|發送|傳送|寄出)|(?:发自|發自).*|나의 .*에서 보냄|.*에서 보냄|敬具|草々|以上|拝啓|前略|謹啓|謹白|早々|かしこ|拝',
].join('|');
const GREETING = RegExp(
  `^(?:${CLOSING}|cordially(?: yours)?|terveiset|selamlar|sevgiler|aroha(?: mai| nui)?|looking forward(?: to .*)?|blessings|till (?:soon|then)|until (?:soon|then)|(?:speak|talk|write|see you) soon|as ever|ever yours|onwards|in haste|in solidarity|in friendship|more soon)$`,
  'u'
);
export const isGreeting = (text: string): boolean =>
  GREETING.test(
    plainWord(text)
      .replace(/^[-–—~ ]+|[ ,.!:~–—-]+$/g, '')
      // Thanks & Regards
      .replace(/ & /g, ' and ')
  );

/** Sent from my phone: the program wrote it, and nobody else. */
export const isByMachine = (text: string): boolean =>
  /^(?:sent (?:from|with|via)|get (?:outlook|the)|gesendet|envoy[ée]|enviado|inviato|skickat|sendt|verzonden|von meinem)\b|送信|发送|發送|傳送|寄出|에서 보냄$/iu.test(
    text
  );

/** A member of something, a prize, a mark for good work: true, and no title. */
export const HONOUR =
  /(?:協会|学会|連盟|組合|会議所|倶楽部|クラブ|士会)(?:正|準|個人|法人|賛助)?(?:会員|加盟店?|所属)$|\bISO ?\d{4,5}|取得$|(?:(?<!国家)資格|受賞|入選|合格)(?:者|歴)?$|プライバシーマーク|健康経営|^(?:a )?(?:proud )?members? of\b|^(?:winner|finalist|shortlisted|awarded)\b/iu;
const PREFECTURES =
  '北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄';
const AREA =
  set(`${PREFECTURES} 札幌 仙台 横浜 川崎 名古屋 神戸 北九州 那覇 金沢 渋谷 新宿 銀座 池袋 恵比寿 目黒 品川 六本木 青山 表参道 原宿 代官山 浅草 上野 秋葉原 吉祥寺 梅田 難波 心斎橋 天神 博多 日本 中国 韓国 台湾 台北 香港 上海 北京 深圳 广州 廣州 서울 부산
  東京都 大阪府 京都府 関東 関西 東海 九州 四国 東北 北陸 甲信越 首都圏 全国 海外 国内 日本全国`);
/** By their whole name: salt lake city, and not salt. */
const LATIN_AREA = new Set([
  ...PLACES.map((place) => latinWords(place).join(' ')),
  ...set(`
    portland cambridge birmingham york washington bavaria bayern california texas florida ontario africa europe asia america worldwide international nordics scandinavia benelux germany's
  `),
]);
/** These need a place beside them: Greater London, and not only "of the". */
const NO_AREA = set(
  'north south east west northern southern eastern western central the and city greater area based in of'
);
/** Whether these words are places one after the other: berlin germany, greater london area. */
const areaPlaces = (words: readonly string[]): boolean =>
  !words.length ||
  (NO_AREA.has(words[0]) && areaPlaces(words.slice(1))) ||
  [1, 2, 3, 4].some(
    (length) =>
      length <= words.length &&
      LATIN_AREA.has(words.slice(0, length).join(' ')) &&
      areaPlaces(words.slice(length))
  );
export const isArea = (text: string): boolean => {
  if (isJapanese(text))
    return text
      .split(/ ?[/・,、|&〜~-] ?| /)
      .every((word) => AREA.has(word.replace(/(?<=..)[都府県市区]$/, '')) || AREA.has(word));
  const words = latinWords(text);
  return words.length < 7 && words.some((word) => !NO_AREA.has(word)) && areaPlaces(words);
};

/** Words of slogans and of buttons, even in capitals: Sound Makes Space, Book a Call. */
const SLOGAN = set(`
  makes make made meets meet matters moves starts begins lives works think just better beyond every everything always never because let's lets be is are was does your you our we us my me
  where when why how that this book call click visit schedule join learn read watch see find get try subscribe download view connect follow building creating making bringing helping connecting designing crafting
`);
const BUTTON =
  /^(?:book|call|click|visit|schedule|join|learn|read|watch|see|find|get|try|subscribe|download|view|connect|follow)\b.* (?:an?|the|my|our|your|us|me|now|here|with|for|more|on|to|today)\b/i;
export const isSlogan = (text: string): boolean =>
  !isJapanese(text) &&
  // Sales Manager at Brackenmar ME
  isJob(/^(.+?) (?:at|@|bei|chez|presso) \p{Lu}/u.exec(text)?.[1] ?? '') !== 'sure' &&
  // The Book Nook, Better Than Bread: a shop may be called so; Physio am See lies on a lake
  (/ \p{Ll}/u.test(text) || latinWords(text).length > 4 || BUTTON.test(text)) &&
  !/ (?:am|im|zum|zur|vom|beim|an der|auf der) \p{Lu}[^ ]*$/u.test(text) &&
  // Pau Ferrer i Soler: in Catalan it is an "and"
  !/^[^,.!?]* i \p{Lu}[^ ]*$/u.test(text) &&
  latinWords(text).length > 2 &&
  !VIETNAMESE.test(text) &&
  (latinWords(withAmerica(text)).some((word) => SLOGAN.has(word)) ||
    /(?:^| )I(?:[ ’']|$)/.test(text)) &&
  isCompany(text) !== 'sure';

/**
 * Sound Makes Space: in capitals it may be the name of a shop, and as well
 * something said. So may Clear water for all, and 小さな手.
 */
export const maySlogan = (text: string): boolean => {
  if (isCompany(text) === 'sure') return false;
  if (isJapanese(text))
    return (
      /[ぁ-ん]な[^ぁ-ん]|[^ ]{2}[をへ]|[%％年中]$|[、:]|受付$|主義$|第一$/u.test(text) ||
      // メルマガ読者3,000人突破, 一杯のコーヒーから始まる朝
      ([...text].length > 6 && /\d[^ ]*[^\d ]$|.(?:から|まで|なら|より|でも)[^ ]{2}/u.test(text)) ||
      MOTTO.has(text)
    );
  const words = latinWords(text);
  // Tradición familiar, Gutes braucht Zeit, Wo Ideen Raum finden: said, or a name of the kind Fleurs sauvages
  const isSmall =
    /^\p{Lu}/u.test(text) &&
    (text.match(/(?<=[ -])\p{Ll}{3,}/gu) ?? []).some((word) => !LITTLE.has(plainWord(word)));
  const isLed =
    words.length > 2 &&
    (LITTLE.has(words[0]) || words.slice(1, -1).some((word) => LINKING.has(word)));
  return (
    (words.length > 1 && (isSmall || /[.!:]$|: /.test(text))) ||
    isLed ||
    (words.length > 2 && words.some((word) => SLOGAN.has(word)))
  );
};
/** Zeit für Brot, Qualität aus Tradition: what holds two words together and stands in few names. */
const LINKING = set(`
  for with from in on to at by is are fur mit aus im am bei ohne pour avec dans sans sur con para por sin per senza com sem voor met uit zonder till med for fra
`);
/** 一期一会: over a door as well as below a name. */
const MOTTO = set(`
  一期一会 温故知新 誠心誠意 初志貫徹 日進月歩 切磋琢磨 和気藹々 和気あいあい 不易流行 七転八起 一意専心 一所懸命 一生懸命 唯一無二 七転び八起き 有言実行 率先垂範 臨機応変 適材適所 十人十色 晴耕雨読 質実剛健 文武両道 創意工夫 共存共栄 三方良し 三方よし 報恩感謝
  社会貢献 地域貢献 地産地消 笑顔満開 千客万来 商売繁盛 家内安全 無病息災 一致団結 粉骨砕身 百折不撓 継続は力なり 石の上にも三年 為せば成る なんとかなる 日々精進 日々是好日 感謝感激 全力投球 猪突猛進
`);

/** Little words that hold a sentence together, in some languages. A name has none of them, a title few. */
const LITTLE = set(`
  the a an of for to and or in at on with by from your our my we you i it is are be was were have has will would can could should may might please not no this that these those if when where who what how
  as but so than then there here all any more most only just also about into over under between through during before after out up down off
  der die das ein eine einen einem und oder mit fur von zu im am auf wir sie ihr ihre unser unsere ist sind nicht bitte dass
  le la les un une des du et ou avec pour dans sur nous vous votre notre nos est sont ne pas par qui que
  el los las una y o con para por en nosotros usted su nuestro es son que
  il lo gli uno per nel nella noi voi vostro nostro e sono che non
  um uma e com para por em nos voce seu nosso nao
  ich mein meine meinem je mon ma mes ne mi yo tu io mio mia ed al
  ik wij jij je mijn ons onze uw niet geen voor van het een of op aan bij naar uit als om te dat deze dit zijn ben wordt
  jag jeg vi min mitt mina mine var vart ar ikke inte och og att at pa av til till ett den det som har kan ska skal
  nie ja moj w na do z i od jest
`);
/**
 * Something said and not a name of anything: it has a full stop or a verb, or
 * many little words. Ask only about a whole line or what stands between bars.
 */
export const isSentence = remembered((text: string): boolean => {
  if (/[。!?！？…]/u.test(text)) return true;
  // Investment advisory services offered through Fernhill Wealth Group
  if (
    /(?:^| )(?:offered|provided|powered|sponsored|presented|distributed|managed|operated|brought to you) (?:by|through|via) /i.test(
      text
    )
  )
    return true;
  // names are short: こはる, かをり, よう
  if (isJapanese(text) && /(?:^| )[ぁ-ゖー]{1,6} [ぁ-ゖー]{1,5}$/u.test(text)) return false;
  // 笑顔あふれる町へ, 暮らしに花を
  if (/[ぁ-ん][^ ]*[\p{Script=Han}ァ-ヶー][へを]$/u.test(text) && text.length > 5) return true;
  if (isJapanese(text))
    return (
      /[^ ]{2}(?:です|ます|ました|ません|でした|ください|下さい|致します|いたします|願います|まで|ましょう|ている|たい|する|ない|よう|から|ので|けど|こそ|という|そして)$/u.test(
        text
      ) ||
      /[^ ]{2}[をがはにへ][^ ]+(?:[をがはにへでとの]|る|い|た|て|む|く|す|う)$/u.test(text) ||
      /(?:[^ ]{2}|[\p{Script=Han}ァ-ヶー])を[^ ]/u.test(text) ||
      /[\p{Script=Han}ァ-ヶー](?:が|は|に|へ|で|と)[\p{Script=Han}ァ-ヶー].*[\p{Script=Han}ァ-ヶー]の[\p{Script=Han}ァ-ヶー]/u.test(
        text
      )
    );
  const words = text.split(/\s+/).filter((word) => /\p{L}/u.test(word));
  if (words.length < 3) return false;
  const little = words.filter((word) => LITTLE.has(latinWords(word)[0] ?? '')).length;
  const lower = words.filter((word) => /^\p{Ll}/u.test(word)).length;
  // Bursztyn Sp. z o.o.
  const isStop =
    /[.;]$/.test(text) &&
    !isLatinForm(lastOf(words)) &&
    !/\p{L}\.\p{L}\.$|(?:^| )\p{L}{1,4}\. ?\p{L}{1,3}\.$/u.test(text);
  if (isStop && words.length > 4 && lower > 1) return true;
  return words.length > 12 ? lower > words.length / 3 : little > 1 && lower > words.length / 2;
});
