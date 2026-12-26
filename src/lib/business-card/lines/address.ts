/** Addresses and postcodes. Only an address in Japan carries the 〒. */
import { englishAddress, numberOf, type EnglishAddress } from '../postal/address';
import type { PostalSlice } from '../postal/slices';
import { fold, isJapanese, narrow } from '../text';
import type { Side } from '../types';
import { CODE_FIRST, COUNTRY, countryOf } from './countries';
import type { Understood } from './types';

export interface Address extends Understood {
  /** 150-0041, or as typed for another country. */
  code?: string;
  /** Which part of Japan Post's list knows this place: the first three digits of its code. */
  area?: string;
  /** The code and the town don't seem to belong together. */
  doubt?: EnglishAddress['doubt'];
  /** What the English address could not say, most often the building's name. */
  left?: string[];
}

export const PREFECTURE =
  '(?:北海道|東京都(?![知立庁])|京都府|大阪府|(?:神奈川|和歌山|鹿児島|[一-龯]{2})県(?![知立庁]))';
/** A Japanese postcode inside running text: 〒150-0041, 150-0041. */
export const POSTCODE = /〒 ?(\d{3})-?(\d{4})(?![\d-])|(?<![\d-])(\d{3})-(\d{4})(?![\d-])/;

/** What only a Japanese address has, and what one in China or Taiwan has. */
const IN_JAPAN = RegExp(`${PREFECTURE}|[ぁ-んァ-ヶ]|丁目|番`, 'u');
const ELSEWHERE = /[省路街弄巷區號段厦廈]|大道|\d ?号|\p{Script=Hangul}/u;

/** A Japanese code: seven digits, with or without the hyphen. */
const SEVEN = /^(\d{3})[- ]?(\d{4})$/;
/** Its place in an address: behind 〒, or by itself at the start. */
const IN_FRONT = /^(?:〒 ?(\d{3})[- ]?(\d{4})|(\d{3})-(\d{4})(?= |$))(?!\d)[ ,]*/;

/** …, Tokyo 150-0041, Japan */
const IN_ENGLISH = /(?<![\d-])\d{3}-\d{4}(?![\d-])/;

/** Whether the text says this code already, however it is grouped. */
const says = (text: string, code: string): boolean =>
  RegExp(`(?<![\\dA-Z])${[...code.replace(/\W/g, '')].join('\\W?')}(?![\\dA-Z])`, 'i').test(text);

/** Put a code into an address in Latin letters, where its country expects it. */
function withCode(text: string, code: string): string {
  if (says(text, code)) return text;
  const first = CODE_FIRST.exec(text);
  if (first) {
    const place = text.slice(0, first.index);
    const city = place.lastIndexOf(', ') + 1;
    return `${place.slice(0, city)}${city ? ' ' : ''}${code} ${place.slice(city).trim()}${first[0]}`;
  }
  const [country = ''] = COUNTRY.exec(text) ?? [];
  // Singapore is its own city, and the code follows it
  const end = text.length - (/singapore/i.test(country) ? 0 : country.length);
  return `${text.slice(0, end)} ${code}${text.slice(end)}`;
}

/** Every number in an address, in no order: 一丁目2番3号 and 1-2-3 have the same ones. */
const numbersIn = (text: string): string =>
  (
    fold(text)
      .replace(/[一二三四五六七八九十]+(?=丁目|番|号|条|階)/g, (n) => ` ${numberOf(n)} `)
      .match(/\d+/g) ?? []
  )
    .sort()
    .join();

export interface AddressSource {
  address?: string;
  code?: string;
  /** The person's own English. */
  inEnglish?: string;
  /** Which of the two is out of date, because the other names a new place. */
  old?: Side;
  /** Japan Post's list around the code. */
  postal?: PostalSlice | null;
}

export function readAddress({
  address,
  code,
  inEnglish,
  old,
  postal,
}: AddressSource): Address | undefined {
  const typed = [code, address].filter(Boolean).join(' ');
  // an address that only the English side has
  if (!typed) return inEnglish ? { typed: inEnglish, front: '', back: inEnglish } : undefined;
  const text = narrow(address ?? '');
  // the code may stand in the address itself, though it has a line of its own
  const front = IN_FRONT.exec(fold(text));
  const isFront = front && (front[1] || isJapanese(text) || front[0].length === text.length);
  const place = isFront ? text.slice(front[0].length) : text;
  const ownCode = isFront
    ? `${front[1] ?? front[3]}-${front[2] ?? front[4]}`
    : IN_ENGLISH.exec(isJapanese(text) ? '' : text)?.[0];
  const beside = fold(code ?? '').replace(/^〒? ?/, '');
  // Israel and Chile have seven digits as well, without a hyphen
  const isAbroad = CODE_FIRST.test(place) || (COUNTRY.test(place) && !/Japan\.?$/i.test(place));
  const seven = isAbroad ? null : SEVEN.exec(beside);
  const given = seven ? `${seven[1]}-${seven[2]}` : beside || undefined;
  const all = ownCode || given;
  const isSeven = !!all && SEVEN.test(all);
  const isElsewhere = ELSEWHERE.test(place) || (countryOf(place) ?? 'JP') !== 'JP';
  const isJapan = isJapanese(place) && (isSeven || IN_JAPAN.test(place) || !isElsewhere);

  const line: Address = { typed, front: '', ...(all && { code: all }), ...(old && { old }) };
  if (!place) line.front = isSeven ? `〒${all}` : all!;
  else if (!all) line.front = place;
  else if (!isJapanese(place)) line.front = withCode(place, all);
  else line.front = `${isSeven ? '〒' : ''}${all} ${place}`;

  if (ownCode && given && ownCode !== given) line.ask = 'postcodes';
  // other countries have codes of other lengths, and all of them have digits in them
  else if (all && !(isSeven || (!isJapan && place && /^(?=.*\d)[A-Z\d -]{3,10}$/i.test(all))))
    line.ask = 'postcode';

  // ---- the English side
  const theirs = IN_ENGLISH.exec(inEnglish ?? '')?.[0];
  // English of another place: how to say this one is asked, and no more about the old
  const isOld = old === 'back';
  if (theirs && all && theirs !== all && !isOld) line.ask = 'postcodes';
  if (inEnglish) {
    line.back = all && !theirs && !isOld ? withCode(inEnglish, all) : inEnglish;
    const isOther = numbersIn(line.back) !== numbersIn(`${all ?? ''} ${place}`);
    if (isJapanese(place) && isOther && !old) line.ask ??= 'addresses';
  } else if (!place) line.back = isSeven ? `${all}, Japan` : all;
  else if (!isJapanese(place)) line.back = line.front;
  if (!isJapan || !isSeven) return line;
  line.area = all.slice(0, 3);
  if (!postal) return line;
  const found = englishAddress(place, all, postal, isOld ? undefined : inEnglish);
  if (found.doubt) line.doubt = found.doubt;
  if (found.doubt) line.ask ??= 'place';
  if (found.isElsewhere && !old) line.ask ??= 'addresses';
  if ((line.back && !isOld) || !found.text) return line;
  delete line.old;
  return { ...line, back: found.text, guessed: true, left: found.left };
}

// ---- an address in a longer text

const LETTERS = '[\\p{Script=Han}ぁ-んァ-ヶー々〆ヶヵ]';
/** 東京都渋谷区, 渋谷区, 札幌市; not 大阪市立…, and not 市村. */
const TOWN = `(?:${PREFECTURE}|${LETTERS}{1,7}(?:市|区|郡|町|村|區|县|縣|省|州)(?![立民議営役所場販況価電]|長(?:$|[ ・、,室公秘選])))`;
/** 福岡県弁護士会, 大阪府警察, 北海道庁: whoever is called after a prefecture, and no place in it. */
const BODY = RegExp(
  `^${PREFECTURE}(?!${LETTERS}{1,6}?[市区郡町村])[^ \\d]*(?:会|庁|警察|警|警察本部|警察署|消防局|連盟|組合|公社|機構|財団|基金|事務所|センター|大学|学校|高校|病院|銀行|新聞社?|放送|電力|ガス|鉄道|交通|交通局|水道局|企業局|支社|支店|支部|支局|本部|職員|議員|知事)$`,
  'u'
);
const TOWNS_ABROAD = '香港|九龍|九龙|新界|澳門|澳门|台灣|台湾|中国|中國';
const IN_TAIWAN =
  '(?:[臺台][北中南東]|新北|桃園|高雄|基隆|新竹|苗栗|彰化|南投|雲林|嘉義|屏東|宜蘭|花蓮|澎湖|金門)';
const CODE = `(?:〒 ?\\d{3}-?\\d{4}|\\d{3}-\\d{4}|(?:邮编|郵編|邮政编码)? ?\\d{6}|\\d{3}(?:\\d{2})?(?= ?${IN_TAIWAN}))(?![\\d-])`;
const BEGINS_IN_JAPANESE = RegExp(
  `^(?:日本国?[ 、,]?)?(?:${CODE}[ ,]*)?(?:${TOWN}|${TOWNS_ABROAD}) ?`,
  'u'
);
const CODE_ONLY = RegExp(`^${CODE}$`, 'u');
const CODE_FIRST_TEXT = RegExp(`^${CODE} ?(?=\\S)`, 'u');
/** A number of the block: 1-2-3, 三丁目, 0番地, 大道0号. */
const BLOCK = /\d|[一二三四五六七八九十]+(?:丁目|番地?|号|條|条|段|巷|弄)/u;
/** What a building's name or a room in it ends with. */
const HOUSE =
  '(?:ビル(?:ディング|ヂング)?|BLDG\\.?|タワー|マンション|ハイツ|コーポ(?:ラス)?|レジデンス|プラザ|ヒルズ|スクエア|スクウェア|センター|パーク|テラス|ガーデン|' +
  'ハウス|アパート(?:メント)?|メゾン|シャトー|グランデ?|ドミトリー|カーサ|ヴィラ|ビラ|フラッツ|ステージ|パレス|コート|キャッスル|モール|ファースト|館|棟|荘|寮|会館|大[厦廈]|大楼|大樓|广场|廣場|中心|号楼)';
const ROOM =
  '(?:(?:地下|地上|B)?\\d{1,3}(?:階|F|楼|樓|层|層|号室|號室|号館|室)(?:[A-Z\\d-]{0,5})?|(?<![\\d.:])[A-Z]?-?\\d{2,4}(?:-?[A-Z\\d])?(?:号室|號室)?|[A-Z]\\d?棟|[A-Z]号?室|(?<![\\d.:-])\\d{1,4}-\\d{1,4}(?:号室)?)';
/** 法人番号 0000, 東京弁護士会 No.0000: these digits are on no door. */
const NO_ROOM =
  /(?:番号|内線|№|no\.?|ナンバー|コード|会員|社員|登録|免許|許可|証券|口座|検定|tel|fax|電話|携帯|ext\.?|id)[ :.]*\S*\d|[第派]\d|\d(?:号$|円|年|月|日|時|分|席|台|名|人|周年|%|%)/iu;
const IS_HOUSE = RegExp(
  `^(?:.*${HOUSE}(?: ?\\S*\\d\\S*)?|.*?${ROOM}|(?:コーポ|ハイツ|メゾン|シャトー|ヴィラ|グランド|パーク|レジデンス|プラザ|ヒルズ)\\S+|\\S+内)$`,
  'iu'
);
/** The rest of an address over two lines: 0-0-0 ネッコビル, 神南0-0-0. */
const IS_BLOCK = RegExp(
  `^${LETTERS}{0,8}(?:\\d{1,4}(?:-\\d{1,4}){1,3}|\\d{1,4}(?:丁目|番地?|号)\\S*)(?: .*)?$`,
  'u'
);
const KOREAN =
  /^(?:\(?\d{5}\)? )?(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청?[북남]|전라?[북남]|경상?[북남]|제주)[가-힣]*(?: [가-힣]+(?:시|구|군|동|읍|면|로|길))+/u;

const STREET =
  'carrera|cra|kra|transversal|jir[óo]n|psje|street|st|avenue|ave|av|road|rd|lane|ln|drive|dr|boulevard|blvd|way|place|pl|court|ct|square|sq|highway|hwy|parkway|pkwy|terrace|close|crescent|row|quay|wharf|mews|grove|hill|gate|walk|alley|' +
  'rue|allee|allée|quai|chemin|impasse|cours|route|passage|faubourg|calle|avenida|avda|avd|avgda|plaza|pza|plza|pla[çc]a|paseo|pso|passeig|carrer|camino|carretera|ctra|ronda|rambla|rbla|glorieta|traves[íi]a|via|viale|piazza|piazzale|corso|vicolo|largo|strada|rua|praca|praça|travessa|' +
  'strasse|straße|str|gasse|weg|platz|ufer|damm|ring|markt|straat|laan|plein|gracht|kade|singel|gatan|gata|vagen|vägen|väg|torget|vej|gade|veien|katu|tie|ulica|ul|aleja|al|namesti|náměstí|utca|út|tér|cad|caddesi|sokak|sk|' +
  '(?:industrial|trading|business|retail|science|technology|office|commercial|housing) (?:estate|park|centre|center)|' +
  'duong|đường|pho|phố|jalan|jl|soi|thanon|marg|nagar|sector|' +
  'cadde|sok|sokağı|sokağ[ıi]|mah|mahallesi|bulvar[ıi]|bölgesi|gränd|torg|stigen|plads|stræde|torv|torvet|vei|gaten|plass|kuja|polku|plac|osiedle|náměstie|námestie|nám|třída|cesta|trg|' +
  'körút|krt|calea|bulevardul|bulevar|aleea|piața|șoseaua|gatvė|prospektas|alėja|iela|bulvāris|tänav|mnt|maantee|puiestee|leof|leoforos|odos|lebuh|lebuhraya|lorong|persiaran|' +
  'rruga|stræti|stígur|küçəsi|vulytsia|vul|khayaban|barangay|brgy|chowk';
const IS_STREET = RegExp(
  `(?:^|[ ,])(?:${STREET})\\.?(?=[ ,]|$)|(?:^|[ ,])c\\/ ?(?=\\p{Lu})|^r\\. \\p{Lu}\\p{L}+|\\p{L}{3,}(?:stra(?:ß|ss)e|str\\.|gasse|weg|platz|allee|ufer|damm|(?:[bdfghklmnrvz]|dt)ring|gatan|vägen|gränd|gata|gaten|vej|gade|stræde|veien|straat|laan|plein|gracht|kade|burgwal|katu|kuja|tie|utca|stræti|stígur|vegur)(?=[ ,]|$)|^(?:jr|psje|pje|bv|cra|kr|mz)\\. ?\\p{L}`,
  'iu'
);
/** Whether one of these words says that they are a street: Baker Street. */
export const isStreet = (text: string): boolean => IS_STREET.test(text);
/** 0 bis, rue des lilas: the number, and the word for the street right behind it. */
const STREET_FIRST =
  /^\d+[a-z]?(?: bis| ter)?,? (?:rue|avenue|av\.?|boulevard|bd|place|quai|cours|impasse|chemin|all[ée]e|route|passage) /i;
/** Chiyoda-ku, Kanda-Jimbocho 1-chome; Insadong-gil, Jongno-gu. */
const JAPANESE_PART =
  /\p{L}-(?:ku|shi|cho|chō|chome|machi|gun|mura|son|to|fu|ken|dori|dōri|gil|daero|ro|dong|gu)(?=[ ,.]|$)/iu;
/** A door, by its number: Flat 0, Office 0000, Bât. B, Shop 0/000. */
const DOOR =
  /(?:^|[ ,])(?:flat|office|shop|door|plot|lot|warehouse|villa|phase|ward|kat|daire|bureau|b[âa]t(?:iment)?|appt?|appartement|lok(?:al)?|byt|local|oficina|of|sala|conj|bloco|loja|int(?:erno)?|palazzina|whg|wohnung|top|t[üu]r|bus|bte|bo[îi]te|lgh|l[äa]genhet)\.? ?(?:n[°ºo]\.? ?|#)?(?:[a-z]|[a-z]?-?\d[\w/-]*)(?=[ ,]|$)/iu;
const FLOOR =
  /(?:^|[ ,])(?:suite|ste\.?|floor|fl\.?|level|unit|apt\.?|apartment|room|rm\.?|building|bldg\.?|block|tower|house|mail ?stop|m\/s|c\/o|stiege|hinterhaus|attn)(?=[ ,.\d]|$)|(?:^|[ ,])\d{1,2}(?:\.|[ºª°oa]|e|er|[eè]me)? ?(?:og|eg|ug|stock|étage|etage|piso|planta|piano|andar|sal|krs|emelet)(?=[ ,]|$)|(?:^|[ ,])(?:étage|etage|piso|planta|piano|andar) ?\d|(?:^|[ ,])(?:\d{1,3}(?:st|nd|rd|th)?|b\d) ?\/?f(?=[ ,]|$)/iu;
/** Where others have a street: Postfach 00, P.O. Box 0. */
const POST_BOX =
  /(?:^|[ ,])(?:p\.? ?o\.? ?box|postfach|postbus|postboks|postilokero|b\.?p\.?|bo[iî]te postale|apartado(?: de correos)?|casilla(?: de correo)?|caixa postal|skr(?:ytka|\.)? poczt(?:owa|\.)?|box)(?= ?:? ?(?:[A-Z]{1,3} ?)?\d)/iu;
const CODES_ABROAD =
  /(?:^|[ ,])(?:(?:[A-Z]{1,2}-)?\d{4,7}(?:-\d{3,4})?|\d{3}-\d{4}|(?:[A-Z]{1,2}-)?\d{3} \d{2,3}|\d{2}-\d{3}|\d{4} ?[A-Z]{2}|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d|[A-Z]\d{4}[A-Z]{3}|[A-Z]\d[\dW] [A-Z\d]{4})(?=[ ,]|$)/u;
const NUMBER =
  /(?:^|[ ,])(?:no\.? ?|nr\.? ?|n° ?|#)?\d{1,5}(?:[-/]\d{1,4}){0,3} ?[a-z]?(?=[ ,]|$)/iu;
/** Four digits are a postcode in front of a town or behind a state, and else a year: Since 1998. */
const YEAR = /(?:^|[ ,])(?:19|20)\d{2}(?=[ ,]|$)/;
const FOUR =
  /(?:^|, ?)(?:[A-Z]{1,2}-)?\d{4} \p{Lu}\p{L}|\b(?:NSW|VIC|QLD|WA|SA|TAS|ACT|NT) \d{4}\b/u;
/** Codes that nothing else looks like: Cardiff CF10 0AA, Toronto M5V 0A0, San Diego, CA 92101, Dublin D00 X000. */
const CODE_WORDS =
  '[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2}|[A-Z]\\d[A-Z] ?\\d[A-Z]\\d|[AC-FHKNPRTV-Y]\\d[\\dW] ?[\\dAC-FHKNPRTV-Y]{4}|' +
  '(?:A[LKZR]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY]),? \\d{5}(?:-\\d{4})?|' +
  '(?:NSW|VIC|QLD|SA|TAS|ACT|NT) \\d{4}';
const SURE_CODE = RegExp(`(?:^|[ ,])(?:${CODE_WORDS})(?=[ ,]|$)`);
const IS_CODE = RegExp(`^(?:${CODE_WORDS})$`);
/** TX 78701, NSW 2000: a state and its code, and no licence. */
export const isSureCode = (text: string): boolean => IS_CODE.test(text);
/** Butler, PA 16001; Bishop Auckland DL14 0AA: what stands in front of such a code is a town. */
const TOWN_IN_FRONT = RegExp(`(?:^|, ?)([^,\\d]+?),? (?:${CODE_WORDS})(?:, ?[^,\\d]+)?$`);
/** Wellington 0000, Mumbai - 400 051: a city that everybody knows, and behind it the code. */
const TOWN_AND_CODE = /^(\p{Lu}[^\d,]+?)(?: city)?(?:,? | ?[-–] ?)(?:\d{4,6}|\d{3} \d{3})$/iu;
/** Vietnam says what each part is: Quận Hoàn Kiếm, Phường 0. */
const IN_VIETNAM =
  /(?:^|[ ,])(?:quận|phường|huyện|đường|phố|tỉnh|thành phố|tp|thị xã|ngõ|ngách|số|hà nội|đà nẵng|hồ chí minh|sài gòn)(?=[ ,.]|$)/iu;
/** PO Box 000, Whanganui: a box, and the town it is in. */
const BOX_AND_TOWN = RegExp(`${POST_BOX.source} ?:? ?[A-Z\\d][A-Z\\d -]*,.*\\p{Lu}\\p{L}{2}`, 'iu');
/** Hafnarstræti 00, 600 Akureyri: a name with a number, and a code with a town, are a street and a town in any language. */
const STREET_AND_TOWN =
  /^(?:\p{Lu}|\p{Ll}{1,4}\.? ?\p{Lu})[\p{L} .'’-]* \d{1,5} ?[a-z]?(?:[-/]\w+)?,(?: [^,]+,)? (?:[A-Z]{1,3}-|[A-Z])?\d{3}(?:\d{0,3}| \d{2,3}) \p{Lu}[\p{L} .'’-]+(?:,[^\d]*)?$/u;
/** Prince Sultan Street, Al Rawdah, Jeddah; Main Street, Kinsale: it begins with a street, and nothing else is called like that. */
const IS_ROAD =
  /^(?:\d+\w?,? )?(?:\p{Lu}[\p{L}'’.-]* ){1,3}(?:street|st\.?|avenue|ave\.?|road|rd\.?|lane|drive|boulevard|blvd\.?|highway|square|quay|terrace|crescent),/iu;
/** No address has these. */
const NO_PLACE =
  /[@?!%€$£¥=:]|www\.|(?:…|\.\.\.)$|(?:^|\s)\d[.,]\d(?:\/|\s|$)|\bto (?:work|be|live|eat|stay)\b|\d ?(?:[ap]m|[ap]\.m\.|uhr)(?=$|[^\p{L}])/iu;

/**
 * Whether all of this is an address. `whole`: it names a town, or a street with
 * its number. `rest`: a floor, a building, a block, a country, which belong to
 * an address in the line above or below, and by themselves say nothing.
 */
export function placeIn(piece: string): 'whole' | 'code' | 'rest' | undefined {
  // No:00, D:0, P.O. Box: 00000, CEP: 00000-000
  const text = piece.replace(
    /(?<=^|[ ,/])(No|Nr|Box|C\.?P|CEP|PIN|ZIP|PLZ|Kat|Daire|K|D|Bl|Ap|Et|Sc) ?: ?(?=\w?\d)/gi,
    '$1. '
  );
  if (NO_PLACE.test(text) || /^[-–—,.]/.test(text)) return undefined;
  if (CODE_ONLY.test(text)) return 'code';
  if (/\p{Script=Hangul}/u.test(text))
    return KOREAN.test(text) && /\d/.test(text) ? 'whole' : undefined;
  if (isJapanese(text)) {
    if (BODY.test(text)) return undefined;
    const begins = BEGINS_IN_JAPANESE.exec(text)?.[0];
    if (begins) {
      const isSure =
        BLOCK.test(text.slice(begins.length)) ||
        RegExp(
          `^(?:${CODE} ?)?(?:${PREFECTURE}|${LETTERS}{1,5}市${LETTERS}{1,4}区${LETTERS}{1,8}[町通]$)`,
          'u'
        ).test(text);
      if (isSure) return 'whole';
    }
    const code = CODE_FIRST_TEXT.exec(text)?.[0];
    if (code && BLOCK.test(text.slice(code.length))) return 'whole';
    const isInside = IS_HOUSE.test(text) && !NO_ROOM.test(text);
    return isInside || IS_BLOCK.test(text) ? 'rest' : undefined;
  }
  // Dr. Elaine Foster is no drive
  if (/^(?:prof\.? ?)?dr\.? \p{Lu}\p{L}/iu.test(text) && !/\d/.test(text)) return undefined;
  if (!/\p{L}/u.test(text)) return /^\d{1,4}(?:-\d{1,4}){2,3}$/.test(text) ? 'rest' : undefined;
  const words = text.split(/[ ,]+/).filter(Boolean);
  const isLong = /\d{7}/.test(text.replace(/\p{L} \d{7}(?=, ?(?:Israel|Chile)|$)/u, ''));
  if (words.length > 24 || isLong || /^(?:tel(?! ?aviv)|fax|phone|mobil)/i.test(text))
    return undefined;
  const isEnd = COUNTRY.test(` ${text}`) || CODE_FIRST.test(` ${text}`);
  const [street, japanese, box, code, number] = [
    IS_STREET,
    JAPANESE_PART,
    POST_BOX,
    CODES_ABROAD,
    NUMBER,
  ].map((sign) => sign.test(text));
  const floor = box || FLOOR.test(text) || DOOR.test(text);
  const isCode =
    code && (!/(?:^|[ ,])\d{4}(?=[ ,]|$)/.test(text) || FOUR.test(text) || /\d{5}/.test(text));
  if (YEAR.test(text) && !street && !isCode) return undefined;
  const named = words.some((word) => /^(?:[dDlL]['’])?\p{Lu}[\p{L}.'’-]+$/u.test(word));
  // Cardiff, and below it CF10 0AA; but 0 rue des lilas is a street without any capital
  if (!named && !STREET_FIRST.test(text)) return floor || SURE_CODE.test(text) ? 'rest' : undefined;
  if ((street && number) || (japanese && (number || code)) || (street && isCode)) return 'whole';
  if (SURE_CODE.test(text) || (IN_VIETNAM.test(text) && number)) return 'whole';
  if (isCode && (isEnd || box || words.length < 7)) return 'whole';
  if (countryOf(TOWN_AND_CODE.exec(text)?.[1] ?? '')) return 'whole';
  // PO Box 000, Whanganui 0000; Hafnarstræti 00, 600 Akureyri; Plot 0, Phase 0, DHA, Karachi
  if (BOX_AND_TOWN.test(text) || STREET_AND_TOWN.test(text)) return 'whole';
  if ((floor || street) && number && text.includes(',') && countryOf(text)) return 'whole';
  if (street && IS_ROAD.test(text) && countryOf(text)) return 'whole';
  if (isTown(text)) return 'rest';
  if ((isEnd && (number || floor)) || (floor && isCode)) return 'whole';
  // Mihon Towers, 0th Floor, Ngong Road, Nairobi
  if (street && floor && countryOf(text)) return 'whole';
  // 0-0-0 Jinnan
  if (/(?:^|[ ,])\d{1,4}(?:-\d{1,4}){1,3}(?=[ ,]|$)/.test(text))
    return words.length > 3 ? 'whole' : 'rest';
  // Dorf 0, 1200 Broadway; but Kundennummer 000 000 000 and Albo n. 0000 are in no street
  const isHouseNumber = /^\d{1,5}[a-z]? \p{Lu}|(?:^|[ ,])\d{1,3}(?:\/\d{1,3})? ?[a-z]?$/iu.test(
    text
  );
  const isNumbered = number && isHouseNumber && text.replace(/\D/g, '').length < 6;
  const isShort = words.length < 6;
  return floor ||
    street ||
    japanese ||
    IN_VIETNAM.test(text) ||
    (isEnd && words.length < 5) ||
    (isNumbered && isShort)
    ? 'rest'
    : undefined;
}

/** Numbers of rooms, boxes and floors, and the one of the house: none of them says which town it is. */
const ROOM_NUMBER =
  /(?:suite|ste|unit|apt|room|rm|flat|office|shop|floor|level|box|postfach|postbus|postboks|b\.?p|n[ro°º]|#)\.? ?#?\d[\d -]*/giu;
const HOUSE_NUMBER = /^\d+[a-z]?(?: ?[-–/] ?\d+[a-z]?)*(?=[ ,])/i;

/**
 * Whether a postcode in it says the town: then what follows is another address.
 * 1200 Main Street, Suite 1402 has four digits as well, and the town is on the
 * next line.
 */
export function hasTown(address: string): boolean {
  if (SURE_CODE.test(address)) return true;
  const text = address.replace(ROOM_NUMBER, ' ').replace(/^[ ,]+/, '');
  const [front] = text.split(',');
  const isNumbered = HOUSE_NUMBER.test(text) && isStreet(front);
  const isRoad =
    !isNumbered && isStreet(front) && /^[^\d,]+$/.test(front.replace(/ \d+[a-z]?$/i, ''));
  const rest = isNumbered
    ? text.replace(HOUSE_NUMBER, ' ')
    : isRoad
      ? text.replace(/^[^\d,]+,? \d+[a-z]?(?=[ ,]|$)/i, ' ')
      : text;
  return /\d{4,}|(?:^|[ ,])(?:\d{3} \d{2}|\d{2}-\d{3})(?=[ ,]|$)/.test(rest);
}

/** Where the name of a town stands that has its code behind it, as positions in the text. */
export function townIn(address: string): readonly [from: number, to: number] | undefined {
  const found = TOWN_IN_FRONT.exec(address);
  if (!found) return undefined;
  const from = found.index + found[0].indexOf(found[1]);
  return [from, from + found[1].length];
}

/** Santiago, Chile; Austin, TX; Rio de Janeiro, RJ: a city that everybody knows, and where it is. */
export function isTown(text: string): boolean {
  const [city, land, more] = text.split(/, ?/);
  if (!land || more || /\d/.test(text) || isJapanese(text)) return false;
  return (/^[A-Z]{2,3}$/.test(land) && !!countryOf(city)) || !!countryOf(`x, ${land}`);
}

/** What the name of a building or of a part of a town has in it: The Old Mill, Haus Linde, Immeuble Horizon. */
const HOUSE_ABROAD =
  /^(?:the old|haus|hof|geb[äa]ude|immeuble|r[ée]sidence|b[âa]timent|zone|z\.?[ai]\.?c?\.?|parc|domaine|ferme|moulin|hameau|lieu-?dit|quartier|villa|edificio|palazzo|torre|centro|pol[íi]gono|parque|urbanizaci[óo]n|residencial|conjunto|galer[íi]a|cascina|masia|cortijo|quinta|pr[ée]dio|gebouw|toren|huis|menara|wisma|gedung|t[òo]a nh[àa]|khu) |(?:^| )(?:house|building|bldg|towers?|centre|center|plaza|court|mansions?|residences?|residency|villas?|cottage|lodge|hall|manor|barn|mills?|dairy|farm|farmhouse|rectory|vicarage|granary|stables|yard|wharf|chambers|arcade|mall|complex|society|enclave|heights|apartments|flats|park|estate|campus|block|wing|annexe?|pavilion|hangar|warehouse|hospital|studios|exchange|terminal|gewerbepark|technologiepark|industriepark|gewerbegebiet|hinterhof|hochhaus|zentrum|bedrijvenpark)$|^the (?:studio|workshop|loft|pier|quay|harbour|maltings|courtyard|gatehouse|boathouse|coach house|forge|foundry|print ?works|gallery|basement|garage|boathouse|courtyard|hub|annex|smithy|brewery|bakery|chapel|schoolhouse|old .+)$/iu;
export const isHouse = (text: string): boolean => HOUSE_ABROAD.test(text);
