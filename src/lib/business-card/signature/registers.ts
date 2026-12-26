/**
 * Numbers that offices give out: taxes, registers, licences, bank accounts,
 * customers. Every country has its own, and none of them is a phone number, a
 * department or a part of an address. What says so is the word in front of it,
 * or an abbreviation nobody uses for anything else on a signature.
 */
import { isSureCode, isStreet } from '../lines/address';
import { labelBefore } from '../lines/phone';
import { isJapanese } from '../text';
import { isArea, plainWord } from './kinds';

const words = (list: string): string => list.trim().split(/\s+/).join('|');

/** Whatever stands before the digits, one of these words says what they are. */
const REGISTER = words(`
  vat mwst ust ustid uid tva btw iva piva nif cif nie dni nipc gst hst pst qst gstin tin ein fein abn acn arbn neq rfc curp cuit cuil rut ruc nit cnpj cpf cui vkn mersis nzbn uen brn npwp nib
  steuernummer steuer-nr st\\.?-?nr partita codice c\\.?f p\\.?i i[čc]o? di[čc] ad[óo]sz[áa]m y-tunnus alv-tunnus momsreg contribuinte vergi v\\.?d
  hrb hra fn dvr zvr rcs siret siren ape naf rpps adeli orias agr[ée]ment kvk rsin cvr cro krs regon nip rea rpr rpm org\\.? orgnr y-tunnus foretaksregisteret c[ée]gjegyz[ée]ksz[áa]m j40 crn ssm npo
  registration registered register reg regd registry licen[cs]e licen[cs]ed licen[çc]a licencia lizenz lic lic\\. certificate cert permit charity
  dre caldre bre nmls cslb crd trec npi sbn bar cpa sra frn fca ico rera cea afsl acl qbcc vba ahpra reiv lrea lbp fsp reaa psra chy rcn ami bafin ihk weee nzcn
  gmc nmc hcpc gdc gphc goc hpr big agb riziv inami biv ipi ik bsnr lanr zsr gln mcr mci din pan fssai membership member provider
  crea cau crm cro crp creci cref oab cuil m\\.?n m\\.?p mat matr[íi]cula colegiad[oa] col\\. albo c[ée]d(?:ula)? iscr insc rgseaa rbq fsra lso bin
  iban bic swift blz kto konto(?:nr)? account acct acc a/c sort bsb bankgiro plusgiro postkonto swish vipps mobilepay clabe aba routing sdi
  duns ean cage usdot dot mc utr nicei?c gas pager bleep beep case claim policy ref reference badge staff employee student id cin fisc postcheckkonto
  toeic toefl ielts hsk jlpt iso
`);
/** Kundennummer, Mitglieds-Nr., Ondernemingsnummer: the word itself says that it is a number of something. */
const NUMBERED =
  '\\p{L}[\\p{L}.-]*(?:nummer|nummern|-nr|nr|numero|number|sz[áa]m)|' +
  "(?:n[°ºo]?|num[ée]ro) ?(?:d['’](?:agr[ée]ment|ordre|entreprise|identification|inscription|immatriculation|autorisation|enregistrement|adh[ée]rent|affiliation)|de (?:licence|dossier|client|compte|membre|permis|police|contrat|carte))";
/** No., Nº, n°, #, code: what follows is counted. */
const COUNTED =
  '(?:no|nr|nro|num|n[uú]m(?:ero)?|num[eé]ro|number|nummer|n[°º]|n\\.? ?[°º]|№|#|id|code)';

const BEFORE = RegExp(
  `(?:^|[ /.(-])(?:${REGISTER}|${NUMBERED})(?=$|[ .:#/()-])|\\p{L}{2}.*(?:^|[ .])${COUNTED}[ .:]*$|^${COUNTED}\\.? \\p{L}{3}`,
  'iu'
);
/** Telefonnummer, Hausnummer, PLZ, USA 000: these say something else. */
const NOT_BEFORE =
  /tel|fon|phone|ruf|fax|mobil(?!epay)|handy|cell|gsm|puh|durchwahl|zentrale|hot ?line|contact|kontakt|service|notfall|emergency|urgence|whats|zalo|viber|sms|signal|kakao|imo|s[đd]t|[đd]t|tlp|call|appel|b[üu]ro|bureau|office|praxis|dienst|priva|haus|house|zimmer|room|suite|unit|apt|flat|floor|plot|block|building|box|postfach|zip|post(?!konto|giro)|plz|\b(?:pin|cep|c\.?p|cedex|cap|npa|usa|uae|prc|roc|ksa|rsa|can|aus|gbr|jpn|kor|chn|twn|hkg|sgp|jp|us|uk)\b/iu;
/** 00 000 000, DE000000000, CHE-000.000.000, 00/000/00000, 000000x, 00AAAAA0000A0Z0, but not 000 Rue */
const ID =
  /^(?:[A-Z]{1,6}[-./ ]?)*(?:\d[\d./ –-]*(?:(?:[-/ ]? ?(?:[A-Z\d]{1,12}|[a-z])(?![a-z]))){0,3}|(?=.*\d)[A-Z\d]{5,24})$/u;
/** IBAN DE00 0000 …, BIC MUSTDEFFXXX: these may have no digit, or letters everywhere. */
const BANK =
  /^(?:iban ?:? ?[A-Z]{2} ?\d{2}[ A-Z\d]{8,34}|(?:bic|swift|sdi|cage|c\.?f\.?|cod\.? ?fisc\.?)(?:[/ ](?:bic|swift|code))? ?:? ?[A-Z\d]{5,16})$/iu;
/** CHE-000.000.000 and BE 0000.000.000 need no word in front. */
const BY_ITSELF =
  /^(?:[A-Z]{2,4}-?\d(?:[. /-]?\d){6,}[A-Z]{0,3}\d{0,3}|BE \d{4}\.\d{3}\.\d{3}|T\d{13}|J\d{2}\/\d+\/\d{4})(?: [A-Z]{2,5})?$/u;
/** GISA 00000000, FSB NR 00000: an abbreviation in capitals, and more digits than a postcode has. */
const ABBREVIATED =
  /^(?:[A-Z][A-Z.&/-]{2,9} ?){1,3}[ .:#-]*(?=\D*(?:\d\D{0,2}){7})\d[\d./ -]*[A-Z]?$/u;
/** SAS au capital de 000 000 €, Stammkapital: 00.000 EUR */
const CAPITAL =
  /^(?:\p{L}+ (?:au|con|de) )?(?:cap(?:ital|itale)?\.?|stammkapital|grundkapital|kapital)(?: \p{L}+\.?){0,3} ?:? ?(?:€|eur|chf|usd|\$|£)? ?\d[\d.,' ]*(?:€|eur(?:os?)?|chf|usd|\$|£)?(?: i\.v\.)?$/iu;
/** Amtsgericht Musterstadt, RCS Paris, Reg. in England & Wales: where a firm is registered. */
const COURT =
  /^(?:(?:amts|landes|handels|register|firmenbuch)gericht(?: \p{L}[\p{L} .-]*)?|(?:rcs|rpm|rpr) \p{L}[\p{L} '’-]+|(?:company )?(?:reg(?:istered|'?d)?\.?|incorporated) in \p{L}+(?:(?: and| &|,) \p{L}+)*)$/iu;
/** Business Number 00000 0000 in Canada, and a Swiss post account: PC 00-00000-0 */
const ONLY_THERE =
  /^(?:business number:? \d{5} ?\d{4}(?: ?R[TCP] ?\d{4})?|pc ?:? ?\d{2}-\d{2,6}-\d)$/i;

/** Door No. 00-00-000, Plot No. 000: in India and elsewhere this is where somebody works. */
const DOOR_NUMBER =
  /^(?:door|plot|flat|shop|office|house|unit|room|block|lot|ward|gala|khasra|survey|godown|villa|street|road|way|building) (?:no|n[°º]|number)?\.? ?:?/i;

/** 事業所番号 0000000000, 口座番号：…: whatever it is, it is no way to reach somebody. */
const NUMBER_OF_SOMETHING =
  /^(?!.*(?:電話|携帯|FAX|ファ[ック]|直通|内線|代表|郵便|連絡|部屋|号室|緊急|問い?合わ?せ|受付|予約|フリー|呼出|番地))[\p{Script=Han}ァ-ヶー・]{1,14}(?:番号|No\.?|ナンバー|コード) ?[:：]? ?(?:第 ?)?[A-Z]{0,3}[-–]?\d[\d –-]*(?: ?号)?$/iu;

/** 統一編號 00000000, 统一社会信用代码：…, 粤ICP备00000000号 */
const IN_CHINESE =
  /^(?!.*(?:电话|電話|手机|手機|传真|傳真|邮编|郵編|郵遞|联系|聯絡|热线|熱線|QQ|微信|[房室栋棟楼樓]))(?:[\p{Script=Han}]{1,14}(?:編號|编号|代码|代碼|號碼|号码|注册号|註冊號|執照|执照|字號|字号) ?:? ?[A-Z\d][A-Z\d -]{4,}[号號]?|\p{Script=Han}?(?:ICP|公网安)备? ?\d{4,}号?(?:-\d+)?)$/u;

/** 古物商許可証 第000000000000号／東京都公安委員会: the licence, and who gave it. */
const WITH_GIVER =
  /第 ?\d[\d-]*号 ?[(/] ?\p{Script=Han}{1,8}(?:公安委員会|知事|労働局長?|保健所長?|大臣|税務署長?)\)?$/u;

/** 090-0000-0000, 03-0000-0000: behind MIKU or AKABANE GYM this is how to reach them. */
const PHONE_IN_JAPAN = /(?:^|[^\d-])0(?:[5789]0-\d{4}-\d{4}|\d{1,4}-\d{1,4}-\d{4})$/;

/** Bleep 0000 - 07700 900074: behind a sign with space around it stands another number. */
const HAS_ANOTHER = /\d (?:[•·|–—/-] )(?:\+|\()?\d[\d ()./-]{7,}$/;

/** VAT No., 登録番号: whether these words say what number follows. */
export const saysRegister = (label: string): boolean => BEFORE.test(label);

/** Whether all of this is such a number, with the word that says so. */
export function isRegister(typed: string): boolean {
  // R.C.S. Paris, C.I.F.
  const text = typed.replace(/\b(\p{L})\.(?=\p{L}\.)/gu, '$1').replace(/^P\. ?(?=IVA\b)/i, 'P.');
  const at = text.search(/\d/);
  const front = at < 0 ? text : text.slice(0, at);
  if (/^T\d{13}$/.test(text) || ONLY_THERE.test(text)) return true;
  // 募集人登録番号 00000000 019-000-0000: the second number is something else
  if (PHONE_IN_JAPAN.test(text) && (/\d [\d-]+$/.test(text) || !isJapanese(text))) return false;
  if (HAS_ANOTHER.test(text)) return false;
  // Harborview Realty Group • License #00000000 are two things, USt-IdNr. – DE000000000 is one
  const before = /^(.*?\p{L}.*?) [•·|–—/-] /u.exec(text)?.[1];
  if (before && !BEFORE.test(before) && !isRegister(before)) return false;
  // NSW 2000 0491 570 156: a postcode, and a number behind it
  const code = /^[A-Z]{2,3} \d{4,5}(?=[ ,])/.exec(text)?.[0];
  if (code && isSureCode(code)) return false;
  if ([NUMBER_OF_SOMETHING, IN_CHINESE, WITH_GIVER].some((sign) => sign.test(text))) return true;
  if (isJapanese(text) || labelBefore(front)?.from === 0) return false;
  if ([CAPITAL, COURT, BY_ITSELF, BANK].some((shape) => shape.test(text))) return true;
  // Amtsgericht Musterstadt, HRB 000000 B
  const [court, behind, more] = text.split(/, ?/);
  if (behind && !more && COURT.test(court)) return isRegister(behind);
  if (at < 0 || text.includes(',') || /[@|<>]|\+\d/.test(text)) return false;
  if (isSureCode(text) || isStreet(front) || DOOR_NUMBER.test(front)) return false;
  // the letters right in front of the digits are a part of the number: VAT No. GB 000 0000 00
  const label = front.replace(/(?:(?<=[ .:#-])|^)[A-Z]{1,3}[-. ]?$/u, '') || front;
  const value = text.slice(label.length).replace(/^[ .:#-]+/, '');
  const count = value.replace(/\D/g, '').length;
  const size = label.trim().split(' ').length;
  // No:000/0 is the number of a house
  if (/^(?:no|nr|n[°º]|#|d|k|kat|daire|apt|ap|bl)\.? ?:?$/i.test(label.trim())) return false;
  // Berlin: 00000 Berlin says where, and not what number it is
  const isSaid = size < 4 && /\p{L}.*:\s*$/u.test(label) && !isArea(plainWord(label).trim());
  const says = BEFORE.test(label.replace(/[ :]+$/, '')) || isSaid;
  if (!NOT_BEFORE.test(label) && says && size < 8) return count > 2 && ID.test(value);
  return ABBREVIATED.test(text) && !NOT_BEFORE.test(front) && !isArea(plainWord(front).trim());
}
