/**
 * What stands on signatures and on no card: hours, licences, the way from the
 * station, parking, what a shop offers, who is away today. Known, and listed
 * for the person. All of a piece has to be such a thing; what stands in front
 * of it on the line, a company or an address, is another piece (./divide).
 */
import { remembered } from '../remember';
import { isJapanese } from '../text';
import { isEvent } from './events';
import { isHours } from './hours';
import { hasSeat, HONOUR } from './kinds';
import { isRegister } from './registers';
import { isSaying } from './sayings';

const words = (list: string): string => list.trim().split(/\s+/).join('|');

/** Opening hours, days off, dates. */
const WEEKDAY = '(?:(?:毎週?|隔週|第? ?\\d(?:[・,、&]第?\\d)*) ?)?[月火水木金土日祝](?:曜日?)?';
/** 月曜・第3火曜, 火・木・土, 毎週月曜 */
const WEEKDAYS = RegExp(
  `^${WEEKDAY}(?: ?[・,、/&〜~–-] ?${WEEKDAY})+$|^(?=毎週|隔週|第)${WEEKDAY}$`,
  'u'
);
const TIME =
  /\d{1,2}時間(?:受付|対応|営業|体制|OK|365日.*)?$|^365日|(?:営業|受付|診療|対応|勤務|開館|開店|定休|店休|休業|休診|休館)(?:時間|日)(?:$|[ :：])|^(?:電話)?(?:営業|受付|診療|開館|開店|定休|店休|休業|休診|休館)[ :：].*(?:\d|曜|休)|^(?:定休|店休|休業|休診|休館|お?休み|closed?)$|年中無休|不定休|土日祝|平日|曜(?:日|定休|休)|祝(?:日|休)|[月火水木金土日祝](?:定)?休み?$|(?<!\d)\d{1,2}(?::\d{2}|時)(?:\d{1,2}分?)?.{0,3}[〜~～\-–—から]+.{0,3}\d{1,2}(?::\d{2}|時)|^\d{4}[年/.-]\d{1,2}[月/.-]\d{1,2}日?/iu;
/** 受付：平日 10:00〜17:00, 営業　11:00〜19:00: in front of a time it is no reception and no department. */
const WHEN = '\\d{1,2}(?::\\d\\d|時)|平日|毎日|[月火水木金土日](?:曜|[〜~・-])';
const TIMED = RegExp(
  `^(?:電話|お?問い?合わせ|ご?予約|ご?相談)?(?:受付|営業|診療|窓口|対応|相談|予約)(?:時間|日)? ?(?::|[/|]? ?(?:${WHEN}))`,
  'u'
);
export const isTimed = (text: string): boolean => TIMED.test(text);

/** Numbers and papers a trade needs, and the offices they come from. */
const LICENCE = RegExp(
  `(?:${words(`
    登録 免許 許可 許可証 認可 認定 認証 届出 会員 社員 職員 学籍 受験 整理 管理 注文 伝票 顧客 お客様 法人 会社法人等 事業者 インボイス 証券 資格者証 営業許可 開設者
  `)})(?:番号|No\\.?|ナンバー|コード)|会員 ?第?\\d|登録(?:第|$)|免許(?! ?皆伝)|許可|認可(?!外?(?:保育|こども園))|届出|番号T?\\d|(?:No\\.?|№) ?\\d{3,}$|第 ?\\d[\\d-]*号(?!館|棟|室|店|車|線|公園)|^T\\d{13}$|適格請求書|インボイス|古物商|` +
    `^(?:宅地建物取引|金融商品取引|貸金|建設|旅行|古物営|運送|警備|労働者派遣事|有料職業紹介事|電気通信事|動物取扱|酒類販売)業(?:者)?|派\\d{2}-\\d|\\d{2}-ユ-\\d|(?:証券|銘柄)コード|東証|名証|札証|福証`,
  'iu'
);

/** What a company tells about itself: 資本金, 創業百年, 東証プライム上場, SDGs推進企業. */
const ABOUT_US =
  /^(?:資本金|年商|従業員数?|社員数|事業内容|業種|取引銀行|主要取引先|決算期|代表者)(?:$|[ :：\d約])|^(?:会社)?(?:設立|創業|創立|創設|開業|開園|開校)(?:$|[ :：\d百明大昭平令]|から)|(?:周年|上場|優良法人(?: ?\d+)?|(?:宣言|推進|認定|取得|参加|優良|登録|上場|協賛|加盟)企業|グッドデザイン賞|(?:認証|認定|マーク)(?:取得|済み?)?|受賞|入選|金賞|銀賞|銅賞|大賞)$/u;

/** What there is, and on which terms: 要予約, 会員制, 全12席, カード可, 出張無料. */
const TERMS = RegExp(
  `(?:予約|予約優先|会員|紹介|時間|登録|招待|審査|定員|入替|月額|指名|貸切)制$|^(?:要|ご)?(?:お?電話|事前|Web|ネット)?(?:での)?予約(?:優先|可|不可|不要|必須|必要|受付中?|承ります)$|^要(?:お?電話|事前)?(?:予約|相談|問合せ)$|` +
    `^(?:ご|お)?(?:予約|注文|相談|問い?合わ?せ|来店|見学|見積もり?)(?:[・／/](?:ご|お)?[^ ]{2,6})?(?:は|も)[^ ].*$|` +
    `^完全(?:予約|個室|会員|紹介|禁煙)|^(?:全|カウンター|テーブル|座敷|席数|客席)? ?(?:全)?\\d+ ?席|(?:全席|全面|店内|終日)?(?:禁煙|喫煙可|分煙)$|^個室(?:あり|有|完備)|` +
    `^(?:各種)?(?:クレジット)?カード(?:可|利用|使え|OK|決済|各種|対応)|^(?:各種クレジット|PayPay|電子マネー|キャッシュレス|現金|QR決済|Suica|交通系)|` +
    `^[^ ]*(?:[A-Za-z\\dァ-ヶー名人台枚]|使用|電話|送信|受付|来客|見学|変更|駐車|喫煙|飲食|持込み?|貸切|撮影|同伴|入[場店会]|連絡|返信|応?相談|宿泊|在宅|出張|配達|配送|発送|返品|発行|分割|支?払い?|同席|転用|当日|即日|[土平休祝]日|夜間|深夜|早朝|[兼副]業|経験者?|見積り?|試[着食乗聴飲]|体験|契約|登録|加入|子連れ|個室|禁煙|喫煙|延長|指名|交渉|閲覧|購入|販売|製作|制作|加工|修理)可$|` +
    `^[^ ]{2,}(?:可能|不可|歓迎|お断り|禁止|厳守|無料|有料|のみ|完備|多数|不要|OK)$|^[^。、:：]{2,24} ?(?:対応|相談|利用|予約|参加|受講)(?:可|可能|OK|歓迎)$|^(?:日本語 ?[/|・] ?English|English ?[/|・] ?日本語)$|^(?:筆談|手話|多言語|外国語|深夜|早朝|当日|即日|休日|緊急|出張|訪問|オンライン|リモート)対応$|^(?:English|英語|日本語|中国語|韓国語)(?: ?[/・,、&] ?(?:English|英語|日本語|中国語|韓国語|中文|한국어))* ?(?:OK|対応|可|対応可)$`,
  'iu'
);

/** 対面・電話・オンライン: how one meets. */
const WAY =
  '(?:対面|オンライン|リモート|出張|訪問|来店|来所|店頭|郵送|現地|ご自宅|電話|メール|チャット|ビデオ通話|Zoom|Skype|LINE)';
const WAYS = RegExp(
  `^(?=.*(?:対面|オンライン|リモート|出張|訪問|来店|来所|店頭|郵送|現地|自宅))${WAY}(?: ?[・／/、,&] ?${WAY})+(?:鑑定|相談|指導|対応|受付|レッスン|セッション|カウンセリング|可|OK)*$`,
  'iu'
);
/** 鑑定歴20年, 指導実績300名: how much of it somebody has done. */
const HOW_MUCH =
  /^[^ \d]{0,8}(?:歴|経験|実績|キャリア) ?(?:約|のべ|延べ)?\d[\d,]*(?:年|件|本|名|人|回|組|棟|冊)(?:以上|超|余り?)?$/u;
/** 甲種4類, 乙種第4類: which licence it is. */
const CLASS = /^[甲乙丙]種(?: ?第?[\d一二三四五六七](?:[・,、][\d一二三四五六七])*類)?$/u;

/** 宅録環境あり, 送料無し. */
const THERE_IS = /^[^ 、。]{3,}[\p{Script=Han}ァ-ヶー](?:あり|有り|なし|無し)$/u;

/** 著書『ふつうの日のごはん』, 連載「…」: what somebody made. */
const WORKS =
  /^(?:著書|共著|新著|近著|新刊|既刊|訳書|編著|監修|連載|出演|掲載|担当番組|代表作|作品)[ :：]*[『「《].+/u;

/** Who is away or at home today, and for whom somebody writes. */
const AWAY =
  /在宅勤務|テレワーク|リモートワーク|リモート勤務|時短(?:勤務)?|^(?:出社|出勤)日|(?:育|産|有)休|育児休業|休職中|(?:夏季|冬季|夏期|冬期|年末年始|臨時|お盆|GW)(?:の)?(?:休業|休暇|休み)|^代理(?:送信)?(?:$|[ :：])|^代筆$|不在(?:です|$)/iu;

/** Buttons and boards: 採用情報はこちら, 好評発売中, 駐車場あり, #work. */
const BOARD =
  /(?:はこちら|こちらから|こちらまで|はコチラ|お気軽に.*|どうぞ)$|(?:発売|開催|受付|募集|販売|公開|配信|送付|進呈|配布|掲載|放送|上映|営業|準備|展示|更新|実施|実践|推進|挑戦|奮闘|修業|修行|育児|子育て|執筆|稼働|増加|急増|強化|連載|予約|相談|制作|工事|改装)中(?: ?\(.+\))?$|^\d{1,2}月[〜～–-]\d{1,2}月$|駐車場|駐輪場|パーキング|^P ?(?:\d+台|有|無|あり|なし)|(?:社外秘|取扱注意|親展|至急|重要|会社案内|お知らせ|ご案内|ご挨拶|移転しました|(?:変|替)わりました)$|\d+ ?% ?(?:OFF|オフ|引き)|^confidential$|^[#＃]\p{L}[^ ]*(?: [#＃]\p{L}[^ ]*)*$/iu;

/** How to get there. */
const ACCESS =
  /(?:駅|停|IC|出口|空港|港|口)(?:より|から|を降りて|下車)?.{0,8}(?:徒歩|車で|バス|歩いて)|徒歩 ?\d+分|\d+分$|駅.{0,8}(?:直結|すぐ|下車|出口|[東西南北]口$)|バス停|(?:下車|出口)すぐ|^(?:地[铁鐵]|[轻輕][轨軌]|捷[运運]).*(?:直[达達]|步行|站)|^(?:アクセス|最寄り?駅?|地図|map$)/iu;

/** Tests and what they gave. */
const SCORE =
  /^(?:TOEIC|TOEFL|IELTS|HSK|JLPT|英検|漢検|(?:日商)?簿記|秘書検定|色彩検定).{0,12}$|検定 ?\d?級$/iu;

/** Licensed, Bonded & Insured; Equal Housing Opportunity; by appointment only. */
const PROMISES =
  /^fully (?:licen[cs]ed|bonded|insured|certified|vetted|qualified)$|^(?:fully )?(?:licen[cs]ed|bonded|insured|certified|vetted|qualified)(?:(?:,| &| and|,? &) ?(?:fully )?(?:licen[cs]ed|bonded|insured|certified|vetted|qualified))+$|^(?:an )?equal (?:housing|opportunity|employment)\b.*$|^(?:strictly |open )?by appointment(?: only)?$|^(?:\p{L}+ ){1,3}(?:strictly )?by (?:appointment|arrangement|request|reservation)(?: only)?$|^we(?:['’ ]a?re)? hiring\b.*$|^think (?:green|before)\b.*$|^(?:strictly )?private (?:&|and) confidential$|^(?:family|locally|woman|women|veteran|black|minority|employee|independently|proudly)[- ]owned\b.*$|^(?:\p{L}+ )(?:daily|weekly|monthly|on request|on demand)$|^(?:bi|tri|multi)lingual\b.*$|^(?:free|no obligation) (?:estimates?|quotes?|consultations?|delivery|parking).*$|^(?:(?:\p{L}+ )?(?:nur )?nach (?:telefonischer |vorheriger )?(?:vereinbarung|absprache)|sur rendez-vous(?: uniquement)?|(?:solo )?(?:su|previo|previa) (?:appuntamento|cita(?: previa)?)|con cita previa|op afspraak|alleen op afspraak|efter overenskommelse|etter avtale)$|^(?:currently |now )?(?:open for|taking|accepting) (?:commissions?|bookings?|new (?:clients|patients|projects))$|^commissions? (?:open|closed)$/iu;

/** Who answers for something the law wants. */
const DUTY =
  /^(?:食品衛生|防火|防災|動物取扱|個人情報保護|医薬品販売|特定商取引法?|販売|運営)(?:に関する)?(?:管理)?責任者|^(?:酒類販売|防火|衛生|安全運転|個人情報保護)管理者/u;

/** Tuesday, December 8, 2026; 8. Dezember 2026; since 1978. */
const DAY =
  /^(?:\p{L}+,? )?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?,?|\d{1,2}(?:\.|st|nd|rd|th)? (?:de )?\p{L}{3,}\.?(?: de)?) \d{4}$|^(?:since|est\.?|established(?: in)?|founded(?: in)?|seit|depuis|desde|dal|sinds|sedan|siden) \d{4}$/iu;
const OPENING_HOURS =
  /^(?:öffnungszeiten|sprechzeiten|geschäftszeiten|bürozeiten|horaires?(?: d'ouverture)?|horarios?|orari[oa]?(?: di apertura)?|openingstijden|öppettider|åpningstider|åbningstider|aukioloajat|godziny otwarcia|(?:opening |office |business |working )?hours|(?:working|office) days)(?: ?:| |$)/iu;

/** The small print of a company: who runs it is no news about who writes. */
const IMPRINT =
  /^(?:sitz(?: der gesellschaft)?|registergericht|handelsregister|firmenbuch(?:nummer)?|gerichtsstand|siège social|sede (?:legale|social)|registered office|capital social) ?:|\bregistered (?:in|office|no|number|company|charity|as)\b/i;
/** Geschäftsführer: Hans Vogel. Whoever stands behind these is somebody else, if anybody else is there. */
export const RUNS_IT =
  /^(?:gesch[äa]ftsf(?:ü|ue?)hr(?:er(?:in(?:nen)?)?|ung)|vorstand(?:svorsitzende[rn]?)?|vorsitzende[rn]?(?: des (?:vorstands|aufsichtsrats))?|aufsichtsrat(?:svorsitzende[rn]?)?|vertretungsberechtigte?r?(?: gesch[äa]ftsf(?:ü|ue?)hrer(?:in)?)?|inhaltlich verantwortlich|managing directors?|(?:board of )?directors?|chair(?:man|woman|person)?|directeur (?:général|de la publication)|amministratore(?: (?:unico|delegato))?|legale rappresentante|代表者(?:名)?|代表取締役(?:社長)?|発行責任者|運営責任者|法定代表人) ?:/i;

/** On leave until January 6; Im Urlaub; Out of office. */
const AWAY_ABROAD =
  /^(?:(?:i am|i['’]m|currently|now) )?(?:(?:on )?(?:annual|parental|maternity|paternity|sick|family|study) leave|on (?:leave|vacation|holiday|sabbatical)|out of (?:the )?office|ooo|away (?:until|from|on|for)|back (?:on|in)|working (?:from home|remotely)|wfh|remote(?:ly)? (?:on|until|from|today|this)|im urlaub|abwesend|in (?:elternzeit|mutterschutz)|en (?:cong[ée]s?|t[ée]l[ée]travail)|absente?|de (?:vacaciones|baja)|ausente|in ferie|assente|met vakantie|afwezig)(?=$|[ :,]).*$/iu;
/** Free parking, Delivery available, Dogs welcome, Shop now, Leave us a review. */
const OFFERS =
  /^(?:free|complimentary|gratis|kostenlos(?:e[rs]?)?) (?:wi-?fi|wlan|internet|parking|delivery|shipping|estimates?|quotes?|consultations?|trial|entry|admission|samples?|returns?|parkplätze)(?: .*)?$|^\p{L}.* (?:available|only|welcome|accepted|included|accessible|allowed|preferred|required|provided|guaranteed|availability|erhältlich|willkommen|möglich)[.!]?$|^\p{L}+(?: \p{Ll}+)? (?:available|accessible|possible) (?:on|at|upon|in|from|by|nearby)\b.*$|^now (?:hiring|open|booking|available|showing|playing|enrolling)\b.*$|^hiring ?: .+$|^(?:opening|coming) soon\b.*$|^(?:available|open) (?:for|to) (?!the )\p{Ll}.*$|^(?:book|shop|order|buy|reserve|apply|enquire|inquire|donate|register|enroll?|call|read|start|join|sign up|subscribe|learn|watch|listen|play|download|contact|follow|visit|discover|explore) (?:now|online|here|today|more|us|me)\b.*$|^leave (?:us |me )?(?:a|your) review\b.*$|\bwithin (?:\d+|one|two|three) (?:\p{L}+ )?(?:minutes?|hours?|days?)\b/iu;
const SHIPPING =
  /^(?:Worldwide|International|Nationwide|Same[- ]day|Next[- ]day|Express) (?:shipping|delivery)$/u;
/** Out now: Quiet Rooms; Next event: 12 March 2027; Hall 5, Booth B12. */
const NEWS =
  /^(?:save the date|next (?:event|show|exhibition|workshop|course|concert)|upcoming(?: events?| shows?)?|out now|new|news|latest(?: \p{L}+)?|coming up|now|soon|on (?:show|view)|current(?:ly)?(?: \p{L}+)?|neu|aktuell|nouveau(?:té)?|nuevo|novedad|nuovo|novità|nieuw|nytt|novo) ?: .+$|^(?:the )?(?:latest|news|updates?) (?:from|by|at) .+$|^meet us (?:at|in) .+$|^(?:hall|halle|booth|stand|stall|pavilion|pavillon|padiglione|pabell[óo]n)\b[^,]*, ?(?:booth|stand|stall|hall|halle)\b.*$|^(?:booth|stand|stall)(?: ?n[°o]\.?)? [A-Z]?\d[\w.-]*(?: [A-Z]?\d+)?$/iu;
/** Winner, Best Bakery 2025; B Corp Certified; Sponsor of … */
const PRIZE =
  /^(?:the )?(?:queen|king)['’]s awards? .+$|^(?:winners?|finalists?|runner-up|shortlisted|awarded|recipients?|nominees?|nominated|laureate)\b.*$|^(?:multi[- ])?award[- ]winning .+$|\bawards?(?: (?:19|20)\d{2})?$|\bcertified$|^(?:a |we are a )?certified b corp(?:oration)?$|^b corp\b.*$|^(?:a )?(?:proud |official |founding )?(?:members?|sponsors?|supporters?|affiliates?) of\b.*$/iu;
/** [image: Company logo], cid:image001.png@01D0: where a picture stood in the mail. */
const PICTURE =
  /^(?:(?:inline|embedded|attached) )?(?:image|img|photo|picture|logo|icon|banner|bild|immagine|imagen|imagem|cid|画像|写真|ロゴ|アイコン|图片|圖片|圖像)\d* ?: ?.+$|^[^ ]+\.(?:png|jpe?g|gif|svg|webp|bmp|heic)(?:@[\w.-]+)?$|^(?:(?:your |our |my )?(?:company|brand|business) )?logo$|^(?:company|brand|your) icon$|^(?:会社|企業|弊社|自社)?ロゴ(?:画像|マーク)?$/iu;
/** Tokyo, Japan (JST, UTC+9): when it is what time there. */
const ZONE = '(?:JST|GMT|UTC|CES?T|A[EWC][SD]T|NZ[SD]T|[ECMP][SD]T|EES?T|[HK]KT|KST|SGT|MSK)';
const TIME_ZONE = RegExp(
  `^(?:[Tt]ime ?zone ?:? ?)?(?:${ZONE}(?: ?[,/] ?${ZONE})*(?:[,/ ]+(?:UTC|GMT)(?: ?[+±-] ?\\d{1,2}(?::?\\d{2})?)?)?|(?:UTC|GMT) ?[+±-] ?\\d{1,2}(?::?\\d{2})?)(?: ?time ?zone| time)?$`
);
/** Glassdoor 4.6/5, Rated 4.9 stars, Great Place to Work 2025. */
const RATED =
  /(?:^|\s)\d(?:[.,]\d)? ?(?:\/ ?(?:5|10)|(?:out )?of 5|stars?)(?=$|[ ,.·|(])|^★+|^(?:best|great)(?:est)? (?:places?|company|companies) to work\b.*$|^(?:rated|voted) .+$|^top \d+ .+$/iu;
/** Use code: SPRING20, Offer ends June 30, Early bird 25% off, Claim offer, View open positions. */
const BANNER =
  /^(?:(?:use|enter|apply|with) (?:the |our )?)?(?:(?:promo|discount|coupon|voucher|referral|offer|gift) ?)?code ?: ?.+$|^(?:use|enter|apply) (?:the |our )?(?:(?:promo|discount|coupon|voucher|referral|offer) )?code .+$|^(?:the |this |our )?(?:offers?|sale|promotion|deal|discounts?|registration|applications?|early bird|tickets?) (?:ends?|expires?|closes?|opens?|starts?|valid|until|through|on sale|available)\b.*$|^(?:early bird|limited (?:time|offer|edition)|last (?:chance|call)|black friday|cyber monday|(?:spring|summer|autumn|fall|winter|flash|holiday|anniversary) sale)\b.*$|^(?:save|get|enjoy|take|claim) (?:up to |an? (?:extra )?)?(?:\d+ ?%|[$€£¥] ?\d+).*$/iu;
const THING = words(`
  offer quote demo call meeting appointment consultation brochure catalog catalogue newsletter position job opening career resume résumé cv portfolio profile card map menu website webinar video episode article blog story stories
  calendar review feedback interaction experience ticket report guide ebook whitepaper paper app update event seat spot place policy statement terms work page shop store gallery reel showreel trial sample discount listing property
`);
const ACTION = RegExp(
  `^(?:please )?(?:claim|request|rate|schedule|reserve|browse|download|view|see|get|book|read|check out|shop|visit|grab|start|try|order|leave|write|submit|send|open|access|join|meet|explore|discover|watch|listen to|find|save|share|learn|register for|sign up for|subscribe to|follow) (?:[\\p{L}\\d'’&-]+ ){0,4}(?:${THING})s?(?: (?:here|now|today|online|below))?[.!]?$`,
  'iu'
);
/** Registered: NY, NJ, CT; Bar Admissions: New York; Territory: West Coast. */
const WHERE_FOR =
  /^(?:(?:state |bar )?(?:registered|registrations?|licen[cs]ed|licen[cs]es?|admitted|admissions?|authori[sz]ed|accredited|memberships?|certifications?|accreditations?|territor(?:y|ies)|regions?|coverage(?: area)?|areas? (?:served|of (?:practice|expertise|focus))|service areas?|serving|markets?|sectors?|industries|practice areas?|speciali[sz]ing in|specialt(?:y|ies)|specialities|expertise|focus(?: areas?)?|availability|response time|reply time|working hours|office hours|time ?zone|languages?|education|interests|hobbies|currently reading|now playing)(?: (?:in|to|with|by))?) ?: ?.+$|^(?:registered|licen[cs]ed|admitted|qualified) (?:to practi[cs]e|in|as an?)\b.+$|^serving (?:the )?(?:greater )?\p{Lu}.*$|^(?:services|skills) ?: ?\p{L}.*$/iu;
/** HubSpot Partner, Authorized Reseller, Google Certified: a badge. */
const BADGE = RegExp(
  `^(?:(?:an? )?(?:official|authori[sz]ed|certified|accredited|preferred|proud|premier|registered) )+(?:[\\p{L}\\d.&-]+ ){0,4}(?:partners?|resellers?|dealers?|distributors?|retailers?|providers?|stockists?|centers?|centres?)$|` +
    `^(?:Salesforce|HubSpot|Google|Microsoft|AWS|Amazon|Shopify|Adobe|Oracle|SAP|Cisco|Meta|Facebook|Webflow|Xero|QuickBooks|Zoho|Atlassian|Stripe|Mailchimp|Klaviyo|WordPress|Wix|Squarespace|Odoo|NetSuite|IBM|Dell|HP|Lenovo|Apple|Autodesk|Intuit|Sage|Zendesk|Twilio|Figma|Notion|Airtable|Kintone|kintone|freee) (?:[\\p{L}\\d.&-]+ ){0,3}(?:Partner|Reseller|Certified|Agency Partner|Expert)$`,
  'u'
);
/** HIPAA NOTICE: …, EMERGENCY: …: the word in front of the colon says that it is for everybody. */
const WARNING =
  /^(?:(?:hipaa|privacy|legal|security|important|confidentiality|environmental|emergency|copyright|email|e-mail|data protection|gdpr|fraud|cyber|wire fraud|scam|phishing) )?(?:notice|warning|disclaimer|alert|statement|reminder|caution|attention|advisory|important|confidential(?:ity)?|non-reliance|gdpr|disclosure) ?: ?.{12,}$|^emergency ?: ?\p{Lu}.*(?: \p{L}+){4,}\.?$/iu;
const LANGUAGE = words(`
  english german french spanish italian portuguese dutch swedish danish norwegian finnish polish czech russian ukrainian chinese mandarin cantonese japanese korean arabic turkish greek hebrew hindi vietnamese thai
  deutsch englisch französisch spanisch italienisch portugiesisch niederländisch polnisch russisch türkisch arabisch français anglais allemand espagnol italien portugais néerlandais
  español inglés francés alemán portugués català português inglês francês espanhol italiano inglese francese tedesco spagnolo nederlands engels duits frans spaans
  svenska engelska tyska dansk engelsk tysk norsk suomi englanti saksa ruotsi polski angielski niemiecki čeština angličtina magyar angol türkçe ingilizce
`);
/** Languages: English, French; EN / FR / DE; Se habla español. */
const SPOKEN = RegExp(
  `^(?:languages?|sprachen|langues?|idiomas?|lingue|talen|språk|sprog|kielet|języki)(?: \\p{L}+)? ?:.*$|` +
    `^(?:${LANGUAGE})(?:(?: ?[/,|·•&+] ?| (?:and|und|et|y|e|en|og|och|ja|i) )(?:${LANGUAGE}))+$|` +
    `^(?:se habla|hablo|hablamos|on parle|je parle|nous parlons|ich spreche|wir sprechen|falo|falamos|parlo|parliamo|si parla|ik spreek|i speak|we speak) .+$|` +
    '^(?:my |preferred )?(?:pronouns?|pronomen|pronoms|pronombres|pronomi) ?:.*$',
  'iu'
);
/** 英語・フランス語: which languages somebody speaks, and nothing that anybody is called. */
const SPOKEN_HERE =
  /^(?:[ァ-ヶー]{2,7}|日本|英|中国|韓国|広東|北京|台湾|独|仏)語(?: ?[・、,/&] ?(?:[ァ-ヶー]{2,7}|日本|英|中国|韓国|広東|北京|台湾|独|仏)語)+$/u;
const CODES =
  /^(?:EN|DE|FR|ES|IT|PT|NL|SV|DA|NO|FI|PL|CS|JA|JP|ZH|CN|KO|KR|RU|AR|TR)(?: ?[/,|·•&+] ?(?:EN|DE|FR|ES|IT|PT|NL|SV|DA|NO|FI|PL|CS|JA|JP|ZH|CN|KO|KR|RU|AR|TR))+$/;
/** Whether these are languages: Translator (EN/RU/JA). */
export const isLanguages = (text: string): boolean =>
  [CODES, SPOKEN, SPOKEN_HERE].some((sign) => sign.test(text));

/** 新刊『石のことば』発売中: the name of a book and no company. */
export const isWork = (text: string): boolean => WORKS.test(text);

/** 日時：…, 会場：東京都…, 参加申込：https://…: the first word says that all of it is about an event. */
const OF_AN_EVENT =
  /^(?:日時|開催(?:日時?|場所|地)|会場|会期|期日|開場|開演|参加(?:申込|申し?込み|費|方法|対象)|(?:お)?申し?込み?(?:先|方法|期限|締め?切り?)?|定員|締め?切り?|期限|対象(?:者|商品)?|内容|詳細|テーマ|演題|講師|主催|共催|後援|協賛|会費|入場料?|特設(?:サイト|ページ)|キャンペーン(?:サイト|ページ)?) ?[:：]\s*.+$/u;
export const isOfEvent = (text: string): boolean =>
  (OF_AN_EVENT.test(text) || isEvent(text)) && !/\S@\S|\d-\d{3,4}-\d{3,4}/.test(text);
/** 無料オンラインセミナー開催: what a banner says of one. */
const EVENT =
  /^.{4,}(?:開催|開講|実施|募集|発売|登場)(?:決定|予定|開始)?$|(?:配信|公開|放送|受付|販売|開店|開業|上映|移転|リリース|オープン|スタート|発表)(?:決定|予定|開始|(?:いた)?しました)$|(?:\d{1,2}[月日]|近日|本日|いよいよ|好評|絶賛|(?:^|[ ・])NEW|新規) ?(?:オープン|リリース|スタート|開店|開業|発売|公開|配信|上映)$|(?:キャンペーン|セミナー|イベント|フェア|セール|ウェビナー|勉強会|説明会|講演会|相談会|見学会|内覧会|展示会|個展)(?:のお知らせ|のご案内|について|情報|特設サイト)$/u;

/** みなも雑貨店公式SNS, 公式Instagram: what the lines below it are. */
const OFFICIAL =
  /公式 ?(?:SNS|アカウント|サイト|HP|ホームページ|ブログ|LINE|ライン|X|Twitter|Instagram|Facebook|YouTube|TikTok|チャンネル|ショップ|ストア)(?:一覧)?$/iu;
/** 印刷のことなら, 引越しするなら, 車検なら: what an advertisement says in front of the name. */
const CATCHPHRASE =
  /^[^ ]{1,14}(?:のことなら|[うくすつぬぶむる]なら)$|^(?:車検|修理|買取|印刷|引っ?越し?|リフォーム|新築|注文住宅|保険|不動産|相続|離婚|税務|葬儀|結婚式|脱毛|整体|塗装|水漏れ|雨漏り|翻訳|通訳|デザイン|(?:Web|ホームページ)制作|留学|英会話|旅行|着物|写真)なら$|のことなら(?:何でも|なんでも|お任せ|おまかせ|ぜひ|当[社店院]|弊社|お気軽|まずは).{0,16}$/iu;
export const isCatchphrase = (text: string): boolean => CATCHPHRASE.test(text);
/** Ik werk niet op vrijdag, je ne travaille pas le mercredi: a day in small letters is no name. */
const DAY_OF_WEEK =
  /^(?=(?:\S+ ){2}).*(?:^| )(?:maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|lunes|martes|miércoles|jueves|viernes|sábados?|domingos?|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|segunda(?:-feira)?|terça(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|måndag|tisdag|onsdag|torsdag|fredag|lördag|söndag|mandag|tirsdag|lørdag|søndag|(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s|poniedziałk\p{L}*|wtork\p{L}*|środ\p{L}|czwartk\p{L}*|piątk\p{L}*)(?:s|en|ar|ene|er)?(?=$|[ .,])/u;

const JAPANESE = [
  ...[LICENCE, ABOUT_US, WORKS, AWAY, ACCESS, DUTY, WEEKDAYS, OF_AN_EVENT, EVENT, OFFICIAL],
  ...[CATCHPHRASE, SPOKEN_HERE, THERE_IS, WAYS, HOW_MUCH, CLASS],
];
const ABROAD = [
  ...[AWAY_ABROAD, OFFERS, SHIPPING, NEWS, PRIZE, SPOKEN, CODES],
  ...[TIME_ZONE, RATED, BANNER, ACTION, WHERE_FOR, BADGE, WARNING, DAY_OF_WEEK],
];
const EVERYWHERE = [
  ...[TIME, IMPRINT, HONOUR, BOARD, DAY, OPENING_HOURS, TERMS, SCORE, PROMISES, PICTURE],
];

/** Who gives out a licence or keeps a list of members: 東京都公安委員会, 関東財務局長(金商). */
const OFFICE =
  /(?:公安委員会|知事|大臣|長官|局長|運輸局|保健所|警察署|消防署|(?:弁護|税理|書|労務|会計|弁理|調査|建築)士(?:会|協会)(?:連合会)?|医師会)(?: ?\([^()]*\))?$/u;
export const isOffice = (text: string): boolean => OFFICE.test(text);

/** Known, and not for a card. */
export const isNotice: (text: string) => boolean = remembered((text: string): boolean => {
  // Maya Lind | Cash only are two things, 受付時間 | 9:00-18:00 is one
  const [, front] = /^([^|•]+?) ?[|•]/.exec(text) ?? [];
  if (front && !isNotice(front)) return false;
  if (hasSeat(text)) return false;
  const signs = isJapanese(text) ? JAPANESE : ABROAD;
  if ([...EVERYWHERE, ...signs].some((sign) => sign.test(text))) return true;
  // 生徒さん募集中♪, 受付中！
  const plain = text.replace(/[ !！♪♫☆★♡♥〜~]+$/u, '');
  if (plain && plain !== text && isNotice(plain)) return true;
  // Fully insured. Free quotes.
  const said = isJapanese(text) ? [] : text.split(/(?<=\p{L}{3})\.(?: |$)/u).filter(Boolean);
  if (said.length > 1 && said.every((one) => isNotice(one))) return true;
  return isHours(text) || isRegister(text) || isSaying(text) || isEvent(text);
});
