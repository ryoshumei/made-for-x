/**
 * Where a line of the card may be broken into rows. Decided at the entrance,
 * for the whole line, like the kind of typeface of each character: the layout
 * only adds up what the breaks cost.
 */
import { clusters, isJapanese, scripts, type Char } from '../text';
import type { Field } from '../types';

const NEVER = Infinity;
/** What one more row costs. */
export const ROW = 100;
/** Inside a word. One more row is better, and only a word too long for its row is cut. */
const INSIDE = 1.5 * ROW;
/** The same for katakana, which nobody can read in two pieces. */
const INSIDE_KATAKANA = 2 * ROW;
/** Little words that belong to the family name after them: de la Vega, van der Meer. */
const PARTICLE =
  /(^| )(d[aeiou]|d[ao]s|del|della|des|la|le|las|los|van|von|der|den|ter|ten|zu|bin|ibn|al|el|y) $/;

// ---- an address in Japanese

/**
 * 埼玉県｜さいたま市｜大宮区｜桜木町: where one place ends and the next one begins.
 * The names written out are the ones that have such an ending inside, like 四日市市
 * and 町田市, and the cities with wards. True for every place on Japan Post's list.
 */
const PLACES = RegExp(
  [
    '^((?:〒? ?\\d{3}-?\\d{4} ?)?',
    '(?:(?:北海道|東京都|京都府|大阪府|(?:神奈川|和歌山|鹿児島|[一-龯]{2})県(?!郡[^山上])) ?)?)(?:',
    '((?:四日市|廿日市|八日市場|野々市|市川|市原|町田|大町|十日町|田村|羽村|大村|村上|村山|東村山|武蔵村山|',
    '郡山|大和郡山|郡上|蒲郡|小郡)市)|',
    '((?:札幌|仙台|さいたま|千葉|横浜|川崎|相模原|新潟|静岡|浜松|名古屋|京都|大阪|堺|神戸|岡山|広島|',
    '北九州|福岡|熊本)市 ?)([^\\d 市]{1,4}?区)|',
    '((?:余市|高市|田村|[東西北]村山|[^\\d 市区町村郡]{1,4})郡 ?)((?:玉村|大町|[^\\d ]{1,5}?)[町村])|',
    '([^\\d 市区町村郡]{1,6}市)|([^\\d 市区町村郡]{1,5}[区町村]))?',
  ].join(''),
  'u'
);
function placesIn(text: string): Set<number> {
  let at = 0;
  return new Set((PLACES.exec(text) ?? []).slice(1).map((part = '') => (at += part.length)));
}
/** One in China or Taiwan: 台北市｜信義區｜松仁路. */
const ELSEWHERE = /^[^ぁ-んァ-ヶ]*(?:[區縣鄉鎮號县镇乡]|[路街道弄巷]\d+号)/;
const CODE = /^〒? ?\d{3}-?\d{4}(?!\d)/;
const DIGIT = '[一二三四五六七八九十]';
/** 1-2-3, 三丁目, but not the names 六番丁, 四条通 and 北2条. */
const NUMBER = `(?!\\d+条)\\d|${DIGIT}+(?:丁目|番地|番${DIGIT}|段)`;
const IS_NUMBER = RegExp(`^(?:${NUMBER})`);
const HAS_NUMBERS = RegExp(NUMBER);

function inAddress(before: string, after: string): number {
  // 3番地, 2号館, 5階, 第3
  if (/\d[番号]?$/.test(before) && /^(?:[丁番号階条線地室館棟区楼樓层層號FR]|の\d)/i.test(after))
    return NEVER;
  if (/第\d*$/.test(before)) return INSIDE;
  // a number stays with its town, and a floor with its building
  if (IS_NUMBER.test(after) && !RegExp(`${DIGIT}$`).test(before))
    return /丁目$/.test(before) ? 3 : 5;
  if (/(?:丁目|\d条|[上下入][るル])$/.test(before) || /^大字/.test(after)) return 2;
  // 烏丸通｜四条上ル
  if (/通$/.test(before) && /^\S{1,6}[上下入][るル]/.test(after)) return 2;
  // what stands behind the numbers is a building
  if (/(?:\d(?:番地?|号|號)?|番地)$/.test(before)) return 1;
  if (ELSEWHERE.test(before + after))
    return /[省市縣县區区鄉乡鎮镇路街段巷弄]$/.test(before) ? 2 : INSIDE;
  if (!HAS_NUMBERS.test(before.replace(CODE, ''))) return INSIDE;
  // the name of a building is one name, however many words it has
  return Math.max(INSIDE, ROW + inName(before, after));
}

// ---- the name of a company, an office or a post

/** What a part of such a name ends with. */
const ENDS =
  /(?:大学[院校]?|学部|学科|研究[科所院]|専攻|部門?|課|室|局|係|科|支[店社所]|本[店社]|[営事]業所|事務所|出張所|製作所|工場|法人|組合|協会|連合会|委員会|機構|[国県都道府市区町村私]立|取締役|役員|語|[ぁ-んァ-ヶー]会)$/;
/** Unless the word goes on: 大学院, 部長, 歯科医. */
const GOES_ON =
  /^(?:[長員院校門署付材程医技館議場]|社(?!長)|会(?![計長])|品(?!質)|生(?![産活])|内(?![部科])|学(?![生校園会術])|法人|[社財]団)/;
/** What a part begins with. */
const BEGINS =
  /^(?:高等学校|[小中]学校|専門学校|幼稚園|保育園|大学|病院|医院|診療所|(?:法律|会計|特許|設計|[建社税行司弁]\S{2,4}士)事務所|研究[科所室院開]|製作所|製造所|工業|商[店会事]|産業|建設|印刷|支[店社所部]|本[店社部]|営業所|事業[部所]|出張所|第[一二三四五六七八九十\d]|(?:株式|有限|合同|(?:股份)?有限)[会公][社司])/;
/** What long words in katakana are put together from: インテリア｜コーディネーター. */
const LOANS =
  /^(?:アーティスト|アカデミー|アシスタント|アドバイザー|アナリスト|インストラクター|エージェン|エンジニア|オフィス|オペレーター|カウンセラー|カンパニー|クリエイ|クリニック|グループ|コーディネー|コミュニケーション|コンサルタント|コンサルティング|サービス|サポート|システム|スクール|スタジオ|スタッフ|スペシャリスト|セラピスト|センター|ソフトウェア|ソリューション|チーム|ツーリスト|ディレク|テクノロジー|デザイ|トレーナー|ネットワーク|パートナー|ファクトリー|プラン[ナニ]|プログラマー|プロダクション|プロデュー|プロモーション|ホールディングス|マーケティング|マネー?ジ|メディカル|ライター|リーダー|ロジスティクス)/;

/** What belongs to the kana in front of it: フランス語, みほん県. 人材 and 流通 are words of their own. */
const SUFFIX =
  /^(?:[県市区町村](?!場)|語(?!学)|人(?![材事形])|会(?![計館議員社場])|社(?!会)|用(?![品地])|流(?!通)|系(?!列)|[型式風])/;

const [KATAKANA, HIRAGANA, OTHER] = [1, 2, 3];
/** The kind of one letter. ヶ in 美咲ヶ丘 is one of the kanji there. */
function kindOf(text: string, at: number): number {
  if (/[ぁ-ん]/.test(text[at])) return HIRAGANA;
  if (!/[ァ-ヶー]/.test(text[at])) return OTHER;
  const isJoint = /^\p{Script=Han}[ヶヵケカノツニハ]\p{Script=Han}/u.test(text.slice(at - 1));
  return isJoint ? OTHER : KATAKANA;
}

function inName(before: string, after: string): number {
  const text = before + after;
  const [last, next] = [text[before.length - 1], text[before.length]];
  const [isSign, isOpening] = [/[^\p{L}\p{N}\p{M}]/u, /[（「『【(]/];
  // a sign ends a row and begins none
  if (isOpening.test(next)) return 3;
  if (isSign.test(next)) return INSIDE;
  if (isSign.test(last)) return 4;
  if (/^兼/.test(after)) return 3;
  // デザイン部, 木の実, 副本部長: one kanji by itself is no word. 国立大学法人, 股份有限公司
  if (/^\p{Script=Han}(?!\p{Script=Han})/u.test(after)) return INSIDE;
  if (/(?<!\p{L})\p{Script=Han}$|[副兼]$/u.test(before)) return INSIDE;
  if (/[ぁ-んァ-ヶー]$/.test(before) && SUFFIX.test(after)) return INSIDE;
  if (/立$/.test(before) && /^\p{Script=Han}{0,4}法人/u.test(after)) return INSIDE;
  if (/股份$/.test(before)) return INSIDE;
  if (ENDS.test(before) && !GOES_ON.test(after)) return 2;
  if (BEGINS.test(after)) return 3;

  const [a, b] = [kindOf(text, before.length - 1), kindOf(text, before.length)];
  if (a === KATAKANA && b === KATAKANA)
    return /[ァ-ヶー]{2}$/.test(before) && LOANS.test(after) ? 6 : INSIDE_KATAKANA;
  // ABC｜商事, but not 第3｜課
  if (a === b) return /[A-Za-z]/.test(last) || /[A-Za-z]/.test(next) ? 5 : INSIDE;
  // みほん｜商店 and 海辺の｜家, but not 暮｜らし, 買い｜物, お｜茶 and 日の｜出
  if (a === HIRAGANA) return /\S{2}[のと]$|[ぁ-ん]{3}$/.test(before) ? 5 : INSIDE;
  if (b === HIRAGANA)
    return a === KATAKANA && !/^[のをがはにへとでやも](?![ぁ-ん])/.test(after) ? 5 : INSIDE;
  return 5;
}

/** What a break between two halves of the text costs: 0 is a natural pause. */
function cost(field: Field, before: string, after: string, places?: Set<number>): number {
  if (after[0] === ' ') return NEVER;
  const spaced = before.endsWith(' ');
  switch (field) {
    case 'mail':
      if (spaced) return 0;
      // the @ ends a row, a dot starts one, so neither is lost or read as a full stop
      return before.endsWith('@') ? 0.5 : before.includes('@') && after[0] === '.' ? 2 : NEVER;
    case 'url':
      if (spaced) return 0;
      if (before.includes('/')) return before.endsWith('/') ? 4 : NEVER;
      return after[0] === '.' ? 2 : NEVER;
    case 'tel':
    case 'mobile':
    case 'fax':
      // between two numbers, or before a remark, but never inside a number
      if (/[/|、,・] ?$/.test(before)) return 0;
      return /^[（(]\D/.test(after) && /\d ?$/.test(before) ? 4 : NEVER;
    case 'name':
      if (spaced) return PARTICLE.test(before) ? NEVER : 1;
      return before.endsWith('・') ? 3 : NEVER;
  }
  if (!isJapanese(before + after)) {
    if (!spaced) return NEVER;
    if (/^(Ltd|LLC|Inc|K\.K|G\.K|Corp)\b/.test(after)) return 6;
    // a dash ends a row and begins none: 0, quai de la Fosse - | 44000 Nantes
    if (/^[-–—·|/] /.test(after)) return 6;
    if (/ [-–—·|/] $/.test(before)) return 0;
    // and the number stays with its street
    if (field === 'addr' && /^\S{1,5}, $/.test(before)) return 5;
    if (/, $/.test(before)) return 0;
    return /\d/.test(after[0]) || /\d $/.test(before) ? 5 : 2;
  }
  // a floor or room number stays with its building
  if (spaced) return field === 'addr' && /^\S{1,5}$/.test(after) ? 4 : 0;
  if (/[\d-]$/.test(before) && /^[\d-]/.test(after)) return NEVER;
  if (/[A-Za-z]&?$/.test(before) && /^&?[A-Za-z]/.test(after)) return NEVER;
  // small kana, long marks and closing brackets don't start a row, opening ones don't end it
  if (/^[ーぁぃぅぇぉっゃゅょァィゥェォッャュョヶ々、。，．・）」』】)]/.test(after)) return NEVER;
  if (/[（「『【(〒]$/.test(before)) return NEVER;
  if (/・$/.test(before)) return 0.5;
  if (field === 'company') {
    if (/^法人/.test(after)) return INSIDE;
    if (/^(?:株式|有限|合同|合資|合名)会社$/.test(before)) return 0.3;
    if (/法人(?:[社財]団)?$/.test(before) && !/^[社財]団/.test(after)) return 0.3;
    if (/^(?:株式|有限|合同|合資|合名)会社$/.test(after)) return 0.3;
  }
  if (places?.has(before.length)) return /[都道府県]$/.test(before) ? 1.5 : 1;
  return places ? inAddress(before, after) : inName(before, after);
}

/** A line of the card, character by character, with everything the layout has to know. */
export function charsOf(field: Field, text: string): Char[] {
  const list = clusters(text);
  const kinds = scripts(list);
  const places = field === 'addr' ? placesIn(text) : undefined;
  let at = 0;
  return list.map((c, i) => {
    const pause = i ? cost(field, text.slice(0, at), text.slice(at), places) : NEVER;
    at += c.length;
    return { text: c, script: kinds[i], pause };
  });
}
