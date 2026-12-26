/**
 * The words people put before a phone number, in the languages signatures are
 * written in. They decide on which line the number stands, so a word that is
 * missing here can put a fax on the line of the phone.
 */
import { remembered } from '../remember';
import { ASIDE, BETWEEN, CLOSE, COUNTER, OPEN, WHOSE, withAsides } from './label';

export type PhoneField = 'tel' | 'mobile' | 'fax';

/** In these lists `_` is a space that may be missing, and `.` a dot that may be. */
const words = (list: string): string =>
  list
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/\./g, '\\.?').replace(/_/g, ' ?'))
    .join('|');

/** Words before a number that say more about it than TEL does, so they stay with it. */
const TELLING = '代表|代(?!理)|直通|直(?![线線])|本社|支店|支社|受付|自宅|事務所';

/**
 * 市場直通, 第1営業部直通: whose desk it is, and 事故受付, 予約専用ダイヤル, 総合案内: a
 * number for everybody. Only in front of one: by itself 会社案内 is a brochure.
 */
const IN_FRONT = '[\\p{Script=Han}ァ-ヶー\\d]{1,12}';
const ITS_OWN = `${IN_FRONT}直通(?:電話|番号)?`;
const FOR_ALL = `(?:(?!フリー(?:ダイヤル|コール))${IN_FRONT}(?:専用)?(?:受付|窓口|案内|ダイヤル|ホットライン|コールセンター)|(?:お客様|お客さま|ご)?相談(?:室|窓口|センター))`;

/** Where somebody can be reached at work: by itself in front of a number, or beside a word for the phone. */
const AT_WORK = words(`
  office work main business direct reception switchboard desk
  büro buero praxis kanzlei zentrale geschäftlich dienstlich sekretariat empfang gesch dienst direkt
  bureau fixe accueil standard secrétariat secretariat cabinet pro professionnel
  oficina despacho centralita recepción recepcion trabajo fijo directo ufficio studio centralino segreteria fisso diretto lavoro
  escritório escritorio comercial receção recepção fixo geral directo direto kantoor zakelijk werk vast algemeen receptie rechtstreeks
  kontor arbete arbejde jobb jobbet växel vaxel sentralbord direkte omstilling toimisto työ vaihde skrifstofa vinna
  biuro stacjonarny stacjonarne praca kancelář kancelária pevná_linka pevný ústředna iroda központ vezetékes birou fix ured pisarna kancelarija fiksni birojs biuras
  ofis iş İş işyeri sabit santral kantor pejabat văn_phòng cơ_quan γραφείο σταθερό офис раб рабочий рабочая городской стационарный робочий офіс
  사무실 회사 직통 대표 유선 办公室 辦公室 公司 直线 直線 总机 總機 משרד مكتب
`);
/** The same for a number that is not the one of the office: at home, or for bookings only. */
const ELSEWHERE = words(`
  home private privat priv domicile perso personnel prive privé casa residencial thuis hem hjem reservas reservaciones reservations? bookings? réservations?
  reservierung(?:en)? buchung(?:en)? tischreservierung(?:en)? prenotazion[ei] reservering(?:en)? bokning(?:ar)? bordsbokning booking varaukset ajanvaraus rezerwacj[ea]
  rezervace rezervacije rezervasyon marcações agendamentos citas
`);
const WHERE = `${AT_WORK}|${ELSEWHERE}`;
/** They say phone, whatever stands beside them. */
const PHONE = words(`
  tel tele telephone telephon telefon telef teléf telf teléfono telefono telefone telefón telèfon telefoon telepon telp telefonas telefoninis tálefón
  telefonnummer telefoonnummer telefonnr telefonszám telefonszam tel_nr tél tph téléphone telphone fon fón fone phone ph landline hotline hot_line toll[-_]free tollfree call call_us call_me voice did ddi
  direct_dial direct_line direct_number ligne_directe línea_directa linea_directa linea_diretta linha_direta directa diretta direta
  festnetz durchwahl direktwahl direkttelefon direktnummer rufnummer doorkies doorkiesnummer hovednummer hovedtelefon aðalnúmer central centrala
  tfno tfn tlf tlfn puh puhelin puhelinnumero sími s(?=[_.]?:) guthán ffôn rhif_ffôn waea waea_mahi simu telefonoa telepono
  numer_telefonu številka číslo τηλ τηλέφωνο тел телефон телефонен tālrunis tālr
  điện_thoại điện_thoại_bàn số_điện_thoại sđt đt đ.t đ/t โทร โทรศัพท์ טל'? טלפון هاتف تلفون الهاتف تلفن फ़ोन फोन ফোন
  [電电][話话] 联系电话 聯絡電話 联络电话 办公电话 公司電話 公司电话 客服电话 服务热线 服務熱線 热线 熱線 座机 固话 市话 市話 전화 대표전화 회사전화 사무실전화
  (?:ip|緊急|夜間)?お?電話 固定(?:電話)? [tpdo] [wh](?=[_.]?:) [℡☎☏✆📞🕿]
`);
/** They only say where somebody can be reached: 代表FAX is a fax and nothing else. */
const ABOUT = words(`
  (?:緊急)?連絡先(?:電話)? 会社 フリーダイヤル フリーコール お問い?合わせ(?:先|窓口|電話)? (?:サポート|お客様|お客さま|ご?相談|受付|ご?予約|総合|ご?注文|資料請求|お申し?込み)?窓口
  预约 預約 预订 預訂 订位 訂位 订座 訂座 예약(?:_?문의)? 예약_?전화
  (?:サポート|ヘルプ)(?:デスク|センター) (?:ご)?予約(?:専用|電話)? (?:${TELLING})_(?:電話(?:番号)?|番号|ダイヤル|tel)? ダイヤルイン
`);
const MOBILE = words(`
  mobile mobile_phone cell cell_phone cellphone cellular mob mobil mobile_nummer mobiltelefon mobilnummer mobilnr handy handynummer funk funktelefon natel portable port cellulaire
  móvil movil móv celular cellulare cel telemóvel telemovel telem tlm tm móvel movel mobiel mobiel_nummer mobiele_telefoon gsm gsm_nummer
  matkapuhelin matkapuh kännykkä mobiili farsími komórka komorka komórkowy komorkowy kom mobilní mobilny mobilný mobilni mobitel prenosni mobilais mobilus mobilusis mobiiltelefon mobiil
  cep cep_telefonu ponsel seluler hp h/p h.p wa(?=:) bimbit di_động dđ đtdđ κιν κινητό моб мобильный мобільний мобилен сот сотовый מובייל נייד סלולרי جوال موبايل محمول نقال موبایل همراه
  fón_póca soghluaiste symudol ffôn_symudol waea_pūkoro pūkoro sel selfoon simu_ya_mkononi rununu mòbil mòb мобилни mvl whats_?app मोबाइल মোবাইল มือถือ
  手机 手機 行動電話 行动电话 移动电话 流動電話 手提電話 手提电话 手提 휴대폰 휴대전화 휴대 핸드폰 携帯(?:電話)? ケータイ スマホ [mc] 📱
`);
const FAX = words(`
  fax telefax facsimile telefacsimile faxnummer faxnr faks telefaks faksi faksas faksz fakss facs ffacs waea_whakaahua t[ée]l[ée]copie t[ée]l[ée]copieur telecopia fax_no belgegeçer belgegecer
  φαξ факс แฟกซ์ โทรสาร 传真 傳真 팩스 פקס فاكس فکس فاکس ファックス ファクス ファクシミリ f 📠
`);
/** Tel no., Mobil-Nr., 携帯番号; and in front of the word: No. HP, nr tel. */
const COUNTED = '(?:[ .-]{0,2}(?:number|no\\.?|nr\\.?|番号|번호|号码|號碼)(?!\\p{L}))?';
const COUNTED_FIRST = '(?:(?:no|nr|n[°º]|numer|n[úu]mero|num[ée]ro)\\.? ?(?:de )?)?';
const [PHONES, TELS, MOBILES, FAXES] = [PHONE, `${PHONE}|${ABOUT}`, MOBILE, FAX].map(
  (list) => `${COUNTED_FIRST}(?:${list})${COUNTED}`
);
/** Büro, Tel. ufficio, Office Tel: where it is, with a word for the phone or without one. */
const PLACED = `(?:${WHERE})${COUNTED}(?:[ .-]{0,2}(?:${PHONE}|line|dial)${COUNTED})?|(?:${PHONE})(?:[ .-]{1,2}| ?\\()(?:${WHERE})`;
/** Any of these words, by itself: TEL, Mobil-Nr., Fax. */
export const ANY = `(?:${PLACED}|${TELS}|${MOBILES}|${FAXES})`;
const JAPANESE = '[\\p{Script=Han}ぁ-んァ-ヶー]';
/** TEL/FAX, 電話（代表）, Tel. mobile, 代表FAX: two of them. */
const JOINT = `(?: ?[/&・･([兼+] ?|[ .]{1,2}|(?<=${JAPANESE}))`;
const WORDS = `(?:(?:${ANY})(?:${JOINT}${ANY})?|${ITS_OWN}|${FOR_ALL})`;
/** The word right before a number: TEL:, 電話, (代), TEL/FAX, 電話（代表）, M., FAX｜, or TEL- when it is no single letter. */
const LABEL = RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}])(${WHOSE}?${WORDS})${ASIDE}?${COUNTER}?(?:[ ._]|${CLOSE}|${BETWEEN})*` +
    `(?:(?<=[\\p{L}]{3}|\\p{Script=Han}|[ァ-ヶー]) ?[-–—―~〜] ?|[ .][-–—] )?$`,
  'iu'
);
/** TEL1:03-…, 電話② 03-…; but Tel 1 215 … and TEL 1-800-… are in America. */
const WITH_COUNTER = RegExp(
  `^${OPEN}?${WHOSE}?(?:${WORDS})${ASIDE}?${COUNTER}(?: ?${BETWEEN} ?|${CLOSE} ?|[ .] ?(?=\\+|\\(?0))(?=(?:[^\\d]?\\d){8})`,
  'iu'
);
/** Where the number begins behind a label that counts the numbers. */
export const behindCounter = (text: string): number => WITH_COUNTER.exec(text)?.[0].length ?? 0;

const EDGE = `(?:[/&・･([ .:+兼]|${JAPANESE})`;
const KINDS: [RegExp, PhoneField][] = (
  [
    [FAXES, 'fax'],
    [MOBILES, 'mobile'],
    [`${PLACED}|${TELS}|${ITS_OWN}|${FOR_ALL}`, 'tel'],
  ] as const
).map(([list, kind]) => [RegExp(`(?<=^|${EDGE})(?:${list})(?=${EDGE})`, 'iu'), kind]);
const SAYS_PHONE = RegExp(`(?<=^|${EDGE})(?:${PHONES})(?=${EDGE})`, 'iu');

/** Büro, Office, Zentrale: where a number is, and no word for the phone. */
const IS_WHERE = RegExp(`^(?:${WHERE})$`, 'iu');
export const isWhere = (word: string): boolean => IS_WHERE.test(word);

/** TEL/FAX is one number for both. 携帯電話 and Tel. portable are a mobile and nothing else. */
export function kindsOf(label: string): PhoneField[] {
  // Tel (WhatsApp): the app is in the pocket, but the number is the one of the phone
  const [, before, after] = /^(.*)whats ?app(.*)$/i.exec(label) ?? [];
  const other = before === undefined ? '' : `${before} ${after}`;
  if (/\p{L}/u.test(other) && kindsOf(other).length) return kindsOf(other);
  let rest = `${label}:`;
  const kinds = KINDS.flatMap(([pattern, kind]) => {
    if (!pattern.test(rest)) return [];
    rest = rest.replace(pattern, ' ');
    return [kind];
  });
  if (kinds.includes('mobile')) return ['mobile'];
  // FAX（本社）, Office fax
  if (kinds.includes('fax') && !SAYS_PHONE.test(`${label}:`)) return ['fax'];
  return kinds.reverse();
}

/** TEL/FAX, TEL・携帯・FAX: what each of several numbers behind one label is. */
export function kindsListed(label: string): PhoneField[] {
  const each = label.split(/[/・･&]/).map(kindsOf);
  return each.length > 1 && each.every((kinds) => kinds.length === 1) ? each.flat() : [];
}

/** What words that are no label say about the number behind them: 夜間専用のFAX, Fax (nights). */
const IN_WORDS: [RegExp, PhoneField][] = [
  [
    /(?<!\p{Script=Latin})(?:tele)?fax(?!\p{Script=Latin})|ファ(?:ックス|クス|クシミリ)|传真|傳真|팩스|факс/iu,
    'fax',
  ],
  [
    /(?<!\p{Script=Latin})(?:mobile?|cell(?:phone)?|handy|m[óo]vil)(?!\p{Script=Latin})|携帯|スマホ|ケータイ|手机|手機|휴대폰/iu,
    'mobile',
  ],
  [
    /(?<!\p{Script=Latin})(?:tel|phone|telefon|t[ée]l[ée]phone|tel[ée]fono)(?!\p{Script=Latin})|電話|电话|전화/iu,
    'tel',
  ],
];
export function kindsIn(text: string): PhoneField[] {
  const kinds = IN_WORDS.filter(([word]) => word.test(text)).map(([, kind]) => kind);
  return kinds.includes('mobile') ? ['mobile'] : kinds.reverse();
}

const IS_PHONE_WORD = RegExp(
  `^${withAsides(`(?:${TELS}|${MOBILES}|${FAXES})(?:(?: ?[/&・･+] ?|[ .]{1,2}|(?<=${JAPANESE}))(?:${TELS}|${MOBILES}|${FAXES}))?`)}\\.?$`,
  'iu'
);
/** Whether a word speaks of phones, whatever stands beside it. Studio, Praxis and Office need a number. */
export const isPhoneWord = (text: string): boolean => IS_PHONE_WORD.test(text);

/** Whether a remark says nothing but which kind of number it is: （携帯）, (TEL/FAX). */
export const isKind = (note: string): boolean =>
  isPhoneWord(note) && !RegExp(`${TELLING}|会社|フリー|office|direct`, 'i').test(note);

const IS_ONLY_KIND = RegExp(
  `^${WHOSE}?(?:${PHONES}|${MOBILES}|${FAXES}|${AT_WORK})(?:${JOINT}(?:${PHONES}|${MOBILES}|${FAXES}))?\\.?$`,
  'iu'
);
/** TEL, 携帯, Fax, office: on the card TEL, Mobile or FAX says the same. ダイヤルイン and 予約専用 say more. */
export const saysKind = (word: string): boolean => IS_ONLY_KIND.test(word);

const IS_FOR_ALL = RegExp(
  `^(?:${FOR_ALL}|(?:ご)?(?:予約|注文)(?:専用|電話)|(?:サポート|ヘルプ)(?:デスク|センター))$`,
  'iu'
);
/** 予約専用ダイヤル, お客様相談室: whom the number is for, and no kind of number. */
export const isForAll = (word: string): boolean => IS_FOR_ALL.test(word);

/** 直通, Direct line, Durchwahl: the phone on somebody's own desk. */
const IS_DIRECT =
  /直通|^直$|ダイヤルイン|^d$|direct|direkt|dirett|diret[oa]|rechtstreeks|durchwahl|doorkies|^dd?i$|^did$|直[线線]|직통/iu;
const bare = (label: string): string => label.replace(/^[ (]+|[ .:|)]+$/g, '');
export const isDirect = (label: string): boolean => IS_DIRECT.test(bare(label));
/** What the card says behind such a number: Direct, or the word itself in Chinese and Korean. */
export const directIn = (label: string): string =>
  /[\p{Script=Han}\p{Script=Hangul}]+/u.exec(bare(label))?.[0] ?? 'Direct';

/** Words that say nothing but which kind of number stands beside them: TEL, and not 第1営業部直通. */
export function saysOnly(words: string, field: PhoneField): boolean {
  const label = labelBefore(words);
  return (
    !!label &&
    !label.note &&
    label.kinds.join() === field &&
    !/\p{L}/u.test(words.slice(0, label.from))
  );
}

const SAYS_MORE = RegExp(`(?:${WHOSE}|${IN_FRONT}?)?(?:${TELLING})`, 'iu');

export interface Label {
  kinds: PhoneField[];
  isDirect: boolean;
  /** 代表, 直通, 本社: a remark that stands in front of its number. */
  note?: string;
  /** Where it begins. */
  from: number;
}

/** The label at the end of the folded text in front of a number. */
export const labelBefore = remembered((text: string): Readonly<Label> | undefined => {
  const found = LABEL.exec(text);
  if (!found) return undefined;
  // 夜間受付, 営業部直通: all of the words, and not only the last of them
  const [word = ''] = SAYS_MORE.exec(found[1]) ?? [];
  const note = { 代: '代表', 直: '直通', '': undefined }[word] ?? (word || undefined);
  return { kinds: kindsOf(found[1]), isDirect: isDirect(found[1]), note, from: found.index };
});
