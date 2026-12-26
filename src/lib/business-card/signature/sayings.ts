/**
 * What people say above and below their names, in the languages signatures are
 * written in: slogans, invitations, prizes, small print. They are all made
 * alike: they begin with one of a few words, or hold two that only meet in such
 * a sentence. Whatever is a company or a job is none of these.
 */
import { remembered } from '../remember';
import { isJapanese } from '../text';
import {
  hasForm,
  hasLegalForm,
  isCompany,
  isDepartment,
  isJob,
  plainWord,
  withAmerica,
} from './kinds';

/** Words with spaces between them; _ stands for a space inside of one. */
const any = (list: string): string =>
  `(?:${list.trim().split(/\s+/).join('|').replace(/_/g, ' ')})`;
const YEAR = '(?:1[4-9]|20)\\d\\d';
/** Vi van Dam and Do Thi Lan are somebody: only a small word that is no part of a name shows a sentence. */
const SMALL =
  '(?!(?:van|von|vom|zu|de|der|den|di|da|du|do|dos|le|la|el|al|ter|ten|bin|ben)\\b)\\p{Ll}';

// ---- asking for something

/** Follow us on Instagram, Følg oss på Facebook, Śledź nas na Instagramie. */
const NETWORK = any(`
  instagram facebook linkedin twitter x tiktok youtube pinterest bluesky threads mastodon spotify social_media redes_sociales redes_sociais reseaux_sociaux
`);
const ON_NETWORK = RegExp(
  `^(?:\\S+ ){1,5}${any('on auf bei sur en in su no na nas op pa i w v em din pe til uz')} (?:\\S+ )?${NETWORK}(?:ie|u|em|issa|ssa)?\\b`
);
/** Besuchen Sie uns …, Retrouvez-nous …, Volg ons …: come and see us. */
const COME = any(`
  follow visit join meet find discover explore see hear read watch try come drop contact call write support like share tag tell help
  besuchen besuche folgen folge entdecken entdecke treffen triff abonnieren kontaktieren finden unterstutzen unterstutze
  suivez retrouvez rejoignez decouvrez visitez venez contactez appelez sigue visita encuentra unete descubre conoce vieni venite scopri
  volg bezoek ontdek ontmoet siga sigam conheca folj besok folg besog mot seuraa sledz odwiedz sledujte navstivte takip ziyaret urmariti vizitati
`);
const US = any('us uns unser_team nous nos ci noi ons oss os nas nosotros meita minket bizi');
const INVITES = [
  RegExp(`^${COME}(?:-| (?:\\S+ )?)${US}(?: .*)?$`),
  RegExp(
    `^${any('siguenos visitanos encuentranos contactanos escribenos llamanos seguici visitaci contattaci scrivici chiamaci iscriviti suscribete suscribase siga-nos visite-nos inscreva-se kovessen urmareste-ne')}(?:$| .+)`
  ),
  /^(?:come|pop|drop|stop|swing) (?:and|in|by|on|over|along|round)\b.*/,
  // Inscrivez-vous à notre lettre, Bitte beachten Sie …
  /^\S+ez-(?:nous|vous|la?|les?|moi)(?:$| .+)/,
  /^(?:bitte )?\p{L}{3,}en sie (?!und )\S+/u,
  /^(?:jetzt|heute|gleich) (?:\S+ )*(?:bewerben|abonnieren|anmelden|entdecken|buchen|bestellen|informieren|mitmachen|spenden|testen|sichern)$/,
];
/** Think of the trees, Pensez à …, Antes de imprimir …: only in small letters. */
const THINK =
  /^(?:please|think|bitte|denken|denk|denkt|merci|pensez|pensa|pensate|piensa|piense|pense|prima|antes|avant|voordat|for|innan|tank|taenk|tenk|before) .+/;
/** Our new showroom is open, Watch our latest film, Au service de vos projets, Immer für Sie da. */
const OURS =
  /^(?:Our|Unsere?|Nos|Notre|Nuestr[oa]s?|I nostri|La nostra|Il nostro|Onze|Ons|Våra?|Vores|Våre) (?:\p{Ll}|\S+ \p{Ll})|^(?:\S+ ){1,2}our \p{Ll}|^(?:\S+ ){2,}(?:vos|votre|nos|notre|vuestr[oa]s?|vostr[aeio]|jouw|uw) \p{Ll}|^(?=(?:\S+ ){3}).* (?:Sie|Ihnen)(?: |$)/u;
/** Vi hjälper dig, Wir bauen Ihre Ideen, We acknowledge …: whoever speaks of us says something. */
const WE_ARE = /^(?:We|I)['’](?:re|ve|ll|m|d) \p{Ll}/u;
/** Holz ist unser Leben, Small is beautiful. */
const SAYS_IS =
  /^\S+(?: \S+){0,3} (?:ist|sind|is|are|est|sont|è|sono|är|isn['’]t|aren['’]t) (?:\p{Ll}|\S+ \S+)/u;
const WE_DO = RegExp(
  `^(?:We|Wir|Nous|Noi|Nosotr[oa]s|Nosaltres|Nós|Vi|Wij|Me|My|I|Ich|Je|Jag|Jeg|Ik) ${SMALL}{2}`,
  'u'
);
/** Your partner in print, Tu casa, nuestra pasión; in German whatever is ours has a capital. */
const IS_YOURS =
  /^(?:your|ihre?|votre|su|tu|il (?:tuo|vostro)|uw|din|seu|twoj) (?:\S+ ){0,3}(?:partner|partenaire|socio|aliado|begleiter|experten?|experts?|specialist|spezialist)(?: (?:for|in|fur|pour|para|per|voor)\b.*)?$/;
const YOURS = RegExp(
  `^(?:(?:Your|Votre|Vos|Su|Tu|Vuestr[oa]|Il (?:tuo|vostro|suo)|La (?:tua|vostra|sua)|Uw|Jouw|Din|Ditt|Deres|Jeres|Seu|Sua|Teu|Twój|Twoja|Váš|Vaše|Sizin) ${SMALL}|(?:Ihre?|Euer|Eure|Dein|Deine) (?!Ansprechpartner|Kontakt|Team\\b)\\S+ \\p{Ll}).*`,
  'u'
);

// ---- how it is made, and for how long

const MADE = [
  /^(?:(?:proudly|lovingly|100 ?%) )?(?:hand[- ]?(?:made|crafted|sewn|built|knitted|printed|poured|painted|thrown|woven|stitched)|made|built|designed|baked|brewed|grown|roasted) (?:in|with|from|for|to|at|on|over|since|under) .+/,
  /^(?:hand-?(?:gemacht|gefertigt|gemaakt|gjort|gjord|laget|lavet)|fait(?:e?s?)? (?:a la )?main|hech[oa]s? a mano|fatt[oi] a mano|feit[oa]s? a mao|recznie robione|rucne vyrobene|kasityota|kasin tehty|el yapimi|kezzel keszult)(?! (?:by|par|von|por|door|av|af|da) )(?:$| .+)/,
  /^(?:met (?:liefde|zorg)|mit (?:liebe|herz)|avec (?:amour|passion)|con (?:amor|amore|carino|passione)|com (?:amor|carinho)|med (?:karlek|kjaerlighet|kaerlighed)) .+/,
];
/** Seit 1952 Ihr Partner …, Dal 1960 al vostro servizio; Handwerk mit Herz seit 1952. */
const SINCE = any(
  'since seit depuis desde dal sinds sedan siden od vuodesta est\\.? established_in founded_in gegrundet fondee?_en fundad[oa]_en'
);
const FROM_YEAR = RegExp(`^${SINCE} ${YEAR} .+`);
const WITH_YEAR = RegExp(`^(.+?),? ${SINCE} (?:der |the |le |el |roku )?${YEAR}$`);
/** Serving the Dales for three generations, Seit drei Generationen in Familienhand. */
const FOR_LONG =
  /(?:^| )(?:two|three|four|five|zwei|drei|vier|funf|deux|trois|quatre|dos|tres|cuatro|due|tre|quattro|duas|twee|drie|\d+|for|seit|desde|depuis|over)(?: \p{L}+)? (?:generations?|generationen|generaciones|generazioni|generaties|generationer|geracoes)\b/u;
/** Imprimé sur papier recyclé, Klimaneutral drucken. */
const PRINTED =
  /^(?:imprimee?|gedruckt|printed|stampat[oa]|impres[oa]|gedrukt|tryckt|trykt) (?:sur|auf|on|su|en|em|op|pa) .+|^(?:klimaneutral|umweltfreundlich)\b.*/;
/** Fabrication artisanale, Tradición familiar, Envíos a toda España, Aperto tutto l'anno. */
const THEIR_WAY =
  /^(?:(?:fabrication|produccion|produzione|producao|production|elaboracion|lavorazione) (?:artisanale|artesanal|artigianale|propre|propria|propia)|(?:tradicion|tradition|tradizione|tradicao) (?:familiar|familiale|familiare|di famiglia|de famille)|(?:envios?|livraison|versand|spedizion[ei]|shipping|delivery|we ship|lieferung|verzending|leverans) (?:a|en|nach|in|to|dans|partout|i|over|across|weltweit|worldwide|deutschlandweit|europaweit)(?:[ ,].*)?|(?:abierto|aberto|aperto|ouvert|geoffnet|oppet|apent|abent|avoinna|otwarte|otevreno|nyitva|acik|deschis) .+|alles aus einer hand)$/;
/** Artisan depuis 1987, Familienbetrieb seit 1901; but Bäckerei Kern seit 1952 is a company and its age. */
const KIND_OF_FIRM = RegExp(
  `^${any(`
    artisans? artesan[oi]s? artigian[oi] handwerk familienbetrieb meisterbetrieb traditionsbetrieb familjeforetag familiebedrijf entreprise_familiale empresa_familiar azienda_familiare
    maison entreprise empresa azienda firma betrieb bottega family handmade hand-made proudly independent trusted serving quality qualitat qualite calidad qualita made fatto hecho fait kasityota recznie handgjort tradition tradicion tradizione tradice tradycja kvalitet kvalita jakosc laatua passion hantverk ambacht
  `)}\\b`
);
/** Celebrating 40 years of service, Over 30 years' experience, 25 Jahre Erfahrung. */
const YEARS =
  /^(?:\S+ ){0,4}\d+\+? ?(?:years?|jahre?n?|ans|anos|anni|jaar|vuotta|lat)(?:'|\b)(?: \S+){0,6}$/;

// ---- what others think of them

/** Supporting Shelter since 2015. */
const DOES_SINCE = RegExp(`^\\p{L}{3,}ing \\S.* ${SINCE} ${YEAR}$`, 'u');
/** Parkplätze hinter dem Haus, Wednesdays: working from Leeds. */
const WHERE_AND_WHEN =
  /^(?:park(?:ing|platze?|plaatsen|plassering)|aparcamiento|parcheggio|estacionamento|stationnement|eingang|einfahrt|ingang|entree par|entrance|enter) (?:\S+ )*(?:hinter|neben|vor|im|am|an|auf|uber|in|via|on|at|behind|from|through|devant|derriere|dietro|davanti|detras|achter|bij|naast)\b.*|^(?:mon|tues|wednes|thurs|fri|satur|sun)days?(?:(?: ?[&,–-] ?| and | to )(?:mon|tues|wednes|thurs|fri|satur|sun)days?)* ?: .+$/;
/** Mitglied im Bund …, Membre de l'ordre …: true, and no title. Whoever sits on a board has one. */
const MEMBER =
  /^(?:associate |full |honorary |life |student )?members?, .+$|^(?:(?:stolzes?|fier|orgulloso|trots|proud|associate|full|honorary|life|student) )?(?:mitglied|membre|miembro|membro|lid|medlem|czlonek|czlonkini|jasen|clen|clenka|uye|member) (?:im|in|bei|beim|der|des|von|vom|de|du|des|del|della|dell'\S+|dello|di|da|do|dos|van|av|i|af|of)\b(?!.*(?:vorstand|leitung|fuhrung|aufsichtsrat|prasidium|conseil|directoire|comite|bureau|consejo|junta|consiglio|direzione|comitato|conselho|diretoria|direcao|raad|bestuur|directie|styrelse|styre|direktion|zarzadu|rady|board|executive|management|council|committee|parliament|bundestag|landtag|parlament|staff|team)).*/;
const PRAISED = [
  /^(?:an? |the |our )?(?:(?:proud|official|exclusive|main|title|headline|gold|silver|leading|trusted) )+(?:suppliers?|sponsors?|partners?|stockists?|distributors?|dealers?|retailers?|providers?|carriers?) (?:to|of|for|in|the)\b.*/,
  /^(?:offizielle[rs]? \S+|fournisseur officiel|partenaire officiel|proveedor oficial|patrocinador oficial|fornitore ufficiale|fornecedor oficial) .+/,
  /^(?:ausgezeichnet|zertifiziert|anerkannt|empfohlen|certifiee?s?|labellisee?s?|certificad[oa]s?|certificat[oa]|gecertificeerd|erkend|certifierad|sertifisert|certificeret|recommande) (?:als|nach|par|por|da|door|av|af|von|durch|comme|como|come|enligt|etter)\b.*/,
  /^(?:.* )?employer(?: of the year)?(?: \d{4})?$/,
  /^(?:investors? in people|cyber essentials|disability confident|armed forces covenant|carbon (?:neutral|negative)|climate (?:neutral|positive)|fair ?trade|great place to work|reconciliation action plan)\b.*/,
  /^(?:(?:voted|rated|named|winner|best|top)\b.* )?(?:best|top|favou?rite) .*\b20\d\d$/,
  /^(?:\S+ )?(?:voted|rated|awarded|recommended|approved|trusted|loved|as seen) (?:the|as|by|in|on|best|top|no\.? ?1)\b.*/,
  /^(?:authori[sz]ed|regulated|licen[cs]ed|supervised|accredited)(?:,? (?:and|&) (?:authori[sz]ed|regulated|supervised|licen[cs]ed))* by\b.*/,
  // dog-friendly, family-run and independent, 100% recycled
  /^(?:proudly |fully |100 ?% )?(?:dog|pet|child|kid|family|eco|earth|planet|climate|budget|vegan|vegetarian|woman|women|veteran|black|minority|employee|community|carbon|plastic|gluten|dairy|cruelty|sugar|nut|waste|locally|independently|sustainably)[- ](?:friendly|owned|run|led|free|neutral|made|approved|sourced)(?:(?:,| and| &) .+)?$/,
];

// ---- closed, and for nobody else

/** Closed for the holidays, Fermé du 3 au 17 août, Im Urlaub bis 15. August. */
const CLOSED = [
  RegExp(
    `^(?:\\S+ ){0,3}${any('closed geschlossen betriebsferien betriebsurlaub fermeture cerrad[oa]s? cerramos chius[oaie] chiusura gesloten fechad[oa]s? encerrad[oa]s? encerramos stangt lukket stengt suljettu zamkniete nieczynne zavreno zatvorene zarva kapali inchis')} .+`
  ),
  RegExp(
    `^(?=.*\\d).*\\b${any('urlaub betriebsferien ferien vacances conges vacaciones ferie vakantie de_ferias lomalla urlop urlopie dovolena dovolene szabadsag tatil on_holidays? vacation annual_leave')}\\b`
  ),
];
/** This message is confidential; think of the trees before you print it. */
const MAIL = any(`
  e-?mails? mails? messages? nachrichten? mitteilung courriel mensaje correo messaggio mensagem berichte? meddelande meddelelse melding besked wiadomosc zprava sprava uzenet uzenetet viesti viestin mesaj ileti mesajul attachments? transmission
`);
const WITH_MAIL = RegExp(`(?:^| |')${MAIL}(?=$|[ .,;:!])`);
const SECRET = RegExp(
  any(`
    confiden vertraulich riservat vertrouwelijk konfident fortrolig luottamuksell poufn duvern dovern bizalmas gizli privileged imprim printing \\bprint\\b druck stampa skriver_ut tulosta drukow \\btisk nyomtat yazdir
    umwelt environnement medio_ambiente ambiente milieu miljo ymparisto srodowisk prostredi kornyezet environment virus unauthori[sz]ed disclos recipient addressee empfanger destinatair destinatari intended liability in_error
    versehentlich par_erreur por_error per_errore scanned
  `)
);

/** Calidad y confianza, Qualität aus Tradition: two words of praise, and no department. */
const PRAISE = any(`
  qualitat qualite calidad qualita qualidade kwaliteit kvalitet kvalita jakosc minoseg laatu laatua tradition tradicion tradizione tradicao tradice tradycja traditie tradisjon passion pasion passione paixao leidenschaft passie
  vakmanschap ambacht handwerk hantverk handvaerk savoir-faire confiance confianza confianca fiducia vertrauen vertrouwen precision precisione prazision compromiso compromisso impegno engagement seriedad serieta erfahrung experiencia esperienza ervaring
`);
const PRAISES = RegExp(
  `^(?:la |l'|de |die |a |o |el |il )?${PRAISE}(?:,| (?:y|e|et|en|und|og|och|i|a|ja|&|aus|avant|sans|mit|con|com|met|med)) (?:la |l'|de |die |a |o |el |il )?(?:${PRAISE}|tout|todo|tutto|alles)$`
);
/** Small batches, big flavour; Tea, not coffee. */
const IN_HALVES =
  /^\p{Lu}\S* \p{Ll}\S*(?: \p{Ll}\S*)?, \p{Ll}\S* \p{Ll}\S*(?: \p{Ll}\S*)?[.!]?$|^\p{Lu}\S*(?: \p{Ll}\S*)*, (?:not|no|never|always|which|that|who|where|die|der|das|wo|qui|que|che|dat|som) \p{Ll}/u;
/** Honest advice. Fair prices. */
const IN_SENTENCES = /^(?:\p{Lu}\p{L}+(?: [^.]+)?\.(?: |$)){2,}$/u;
const areSentences = (text: string): boolean =>
  IN_SENTENCES.test(text) && text.split(/(?<=\.) /).every((one) => isEnding(one));

/** Privileged and confidential, Without prejudice, Unsubscribe: what programs and lawyers write. */
const LEGAL_WORDS =
  /^(?:(?:strictly |legally )?(?:privileged|confidential|private|confidentiel|confidencial|riservato|vertraulich)(?: (?:and|&|et|und|y|e) (?:privileged|confidential|private))*|without prejudice|subject to contract|(?:for )?internal use only|attorney[- ]client.*|not for (?:distribution|publication|resale)|(?:all )?rights reserved|alle rechte vorbehalten|tous droits reserves|copyright .+|unsubscribe|abmelden|abbestellen|(?:se )?desabonner|darse de baja|uitschrijven|view in browser|(?:privacy|cookie) policy|disclaimer|impressum|datenschutz(?:erklarung)?|mentions legales|beware of .+|ne pas diffuser|nur fur (?:den|die) .+|solo para .+|reserve aux? .+|e ?& ?oe|terms (?:and|&) conditions.*|prices? (?:exclude|include|excl|incl|ex|inc)\b.*|registered office as above)$/;
/** A division of Fernway Holdings, Trustpilot: Excellent, Entreprise du patrimoine vivant, Meisterbetrieb. */
const ABOUT_THEM =
  /^(?:(?:an? |the )?(?:proud )?(?:division|subsidiary|part|brand|trading (?:name|style)|affiliate) of (?:the )?.+|trading (?:as|name) .+|(?:trustpilot|ofsted|yelp|tripadvisor|checkatrade|feefo|glassdoor|cqc|google (?:reviews?|rating))\b ?:? .+|entreprise du patrimoine vivant|(?:nominiert|nomine|nominad[oa]|nominat[oa]|genomineerd|nominerad) (?:fur|pour|para|per|al|voor|till|til) .+|maitre artisan|(?:ausbildungs|innungs|meister|familien|fach|traditions)betrieb|(?:gold|silver|bronze) medal\b.*|1% for the planet.*|.+ (?:accredited|zertifiziert|certifie|certificad[oa]|certificat[oa]|gecertificeerd)|bio-zertifiziert.*|(?:(?:same|next)-day|24-hour|24\/7) .+|(?:free|gratis|kostenlose[rs]?|livraison|envio|spedizione|fri|ilmainen|darmowa) (?:gratuite?|gratis|gratuit[oa]|frakt|fragt|verzending|versand|lieferung|toimitus|dostawa)\b.*|(?:hobbies|interests|motto|fun fact|(?:currently |now )?(?:reading|playing|listening to)|my days) ?: .+|(?:not in|off|away|out|closed)(?: on)? (?:mon|tues|wednes|thurs|fri|satur|sun)days?\b.*|(?:\S+ ){1,3}open(?: daily)?(?: from)? \d.*|100 ?% .+)$/;

/** Tag der offenen Tür am 14. Juni, Portes ouvertes le 14 juin; but Rue du 8 mai and 12 March Street are streets. */
const MONTH = any(`
  january february march april may june july august september october november december januar februar marz april mai juni juli oktober dezember janvier fevrier mars avril juin juillet aout septembre octobre novembre decembre
  enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre gennaio febbraio aprile maggio giugno luglio settembre ottobre dicembre januari februari maart mei augustus
  janeiro fevereiro marco maio junho julho setembro outubro novembro dezembro maj marts
`);
const ROAD = any(
  'st street rd road ave avenue ln lane close way drive court place square row hill'
);
const DATED = RegExp(
  `(?:^| )\\d{1,2}(?:\\.|er|st|nd|rd|th|º)? (?:de |of )?${MONTH}(?! ${ROAD}\\b)(?: (?:de )?\\d{4})?(?: .*)?$`
);
const IS_STREET =
  /^(?:\d+[a-z]?,? )?(?:rue|calle|via|piazza|plaza|avenida|av|rua|place|square|boulevard|bd|strada|str|ulica|ul|viale|corso|largo|praca|quai|carrera|paseo|avenue|ave|street|platz|plac|aleja|al|impasse|allee|chemin|camino|passeig|carrer|esplanade|ulitsa)\b/;

// ---- slogans

/** Always near you, Immer für Sie da, Altijd in de buurt; Currently booking projects for spring. */
const ALWAYS =
  /^(?:Currently|Presently|Now (?:booking|taking|accepting|hiring|open|available|enrolling|offering|serving|shipping)|Always|Immer|Stets|Toujours|Siempre|Sempre|Altijd|Alltid|Altid|Aina|Zawsze|Vždy|Mindig|Mereu) \p{Ll}/u;

/** Making small spaces feel big, Better together, Not intended as an offer. */
const SPEAKS = RegExp(
  `^(?:Not|No|Never|Nothing|Always|Simply|Because|Where|When|Better|Less|More|Good|Great|Every|Everything|Everyone|Keep|Stay|Be|Do|Make|Think|Live|Love|Dream|Create|Believe|Imagine|Start|Celebrating|Serving|Helping|Making|Building|Creating|Bringing|Connecting|Designing|Crafting|Delivering|Empowering|Inspiring|Supporting|Protecting|Growing|Baking|Brewing|Cooking|Turning|Putting|Giving|Working|Changing|Transforming|Shaping|Powering|Driving|Leading|Moving|Feeding|Caring|Teaching|Saving|Sharing|Telling|Keeping|Proudly|Carefully|Lovingly|Locally|Here|From|For|With|By|Proud|Happy|Delighted|Pleased|Committed|Dedicated|Passionate|Ready|Eat|Read|Plant|Click|Scan|Ask|Want|Need|Got|Life['’]s|It['’]s|That['’]s|There['’]s|Let['’]s|Don['’]t|Can['’]t|Won['’]t) ${SMALL}`,
  'u'
);
/** Design for Everyone. */
const FOR_ALL =
  /^\S+(?: \S+){0,3} for (?:everyone|everybody|all|you|life|people|tomorrow|good|change|the future)$/;
const ORDER =
  /^(?:be|keep|stay|think|make|live|love|eat|drink|work|play|create|start|act|dream|move|give|share|smile|breathe|always|never|just|good|better|less|more|simply|plant|read|enjoy|save|respect|choose|trust|cook) \S+(?: \S+){0,4}[.!]$/;
/** Good bread takes time. Dr. med. dent. is no sentence. */
const SHORTENED = any(`
  inc ltda? co corp bros assoc dept depto univ mfg intl srl gmbh cie etc jr sr esq med dent vet nat phil jur rer oec publ habil pol ing arch tech techn agr theol psych sci hum paed troph cult mont dipl mag psy lic ped pharm biol chem math phys inf hort silv mult env edu hon cand stud ass iur mgr agg spol ges mbh bhd sdn pty pte pvt dba llc llp plc soc coop est gen
  prof asst dott avv geom rag sig cert min max approx www hrs reg tel mob fax ext app?t bldg flr ste
  str ave? blvd blv road rd st sq jln? ul al pl plz cad mah sok cd bul no nr num tr strada calle calz col urb dcha izda izqda? pral ent bjo
  mon tues? wed thurs? fri sat sun jan feb mar apr jun jul aug sept? oct nov dec
`);
const IS_STOPPED = RegExp(`^[^,]* \\p{Ll}{3,}(?: [^,]*)? (?!${SHORTENED}\\.)\\p{Ll}{3,}[.!]$`, 'u');
const IS_SHORTENED = RegExp(`(?:^|[^\\p{L}])${SHORTENED}\\.$`, 'iu');
/** The last word of a sentence, or the sign behind it. HCPC reg. PH000000 and Str. Lungă end nothing. */
export const isEnding = (text: string): boolean =>
  /[。！!？?]$|\p{L}{3}\.$/u.test(text) && !IS_SHORTENED.test(plainWord(text));

/** 感谢 and the like are greetings; these words stand in no Chinese name. */
const SAID_IN_CHINESE =
  /[我您]们|[我您]們|欢迎|歡迎|关注|關注|敬请|敬請|诚邀|誠邀|如有|如需|如果|仅供|僅供|不得(?!手)|切勿|正在|已经|已經|了解更多|扫码|掃碼|扫一扫|掃一掃|(?:本|此|该|該)(?:邮件|郵件|信件|电邮|電郵)|(?:保密|机密|機密)(?:信息|資訊|资料|資料|文件)|放假|每一|用心(?!棒)|(?:为|為)您|致力[于於]|[週周]休[一二]日/u;
const MAY_BE_SAID_IN_CHINESE =
  /(?:展位|攤位|摊位)|(?:为|為)[本先]$|至上|专注|專注|一站式|招聘|公众号|公眾號/u;
/** 让生活更美好, 免費諮詢, 全国包邮, 未經授權請勿轉載 */
const ALSO_SAID_IN_CHINESE =
  /^[让讓]|^(?:免费|免費)|包[邮郵]$|[请請]勿|未[经經]|[无無]休$|公休$|^新品|改[变變]|[创創]造(?!力)[^ ]+|[铸鑄]就|保[证證]$|^(?:仅|僅)限|[为為]了|[与與]您|[携攜]手|共[创創]|[进進]行中|[买買].[送赠贈]|限量|照常|[坚堅]持|本店|[说說]故事|[欢歡]迎|[谢謝]您/u;
/** 手作的溫度, 更好的生活; but 知的財産部 is Japanese, and 我的書店 a shop. */
const OF_IN_CHINESE =
  /^(?!.*(?:知|公|私|法|総合|社会|文化|国際|専門|技術|心理|教育|戦略|先進|伝統|学術|総括|一般|機能|科学|医学|経済|政治|地域|目)的)[\p{Script=Han},]{1,8}的[\p{Script=Han}]{1,7}[^\P{Script=Han}店館馆室坊屋舍社所院园園房行记記]$/u;
const FOUR_AND_FOUR = /^(\p{Script=Han}{4}),(\p{Script=Han}{4})$/u;

/** 創業五十年, 地元密着, お客様満足度98％, よくあるご質問, 次回個展：…: said here, and nobody's name. */
const VIRTUE =
  '(?:誠実|迅速|丁寧|安心|安全|確実|親切|信頼|正確|快適|清潔|真心|まごころ|笑顔|健康|挑戦|創造|感謝|情熱|技術|品質|信用|責任|誠意|努力|協調|調和|革新|伝統|明るく|元気|元気に|楽しく|正直|正確)';
const SAID_HERE = [
  /^(?:創業|設立|開業|おかげさまで|お陰様で|祝|地元|地域)[^ ]{0,6}[\d一二三四五六七八九十百]+(?:周)?年/u,
  /^(?:地元|地域)に?密着/u,
  /(?:満足度|口コミ|クチコミ|顧客評価|リピート率|実績|累計)(?!管理|分析)[^ ]{0,6}\d|(?:売上|シェア|人気|業界)[^ ]{0,3}(?:第?[1一]位|No\.? ?1)/iu,
  /^(?:よくある(?:ご)?質問|お客様の声|(?:会社|事業|製品|商品|サービス|店舗)(?:案内|情報|紹介|概要|一覧|内容)|(?:導入|施工|制作|解決)(?:事例|実績)(?:一覧|集)?|(?:採用|求人|最新|新着|イベント|キャンペーン)情報|お?問い?合わ?せ(?:フォーム|先)?|プライバシーポリシー|個人情報保護方針|利用規約|ニュース(?:リリース)?|プレスリリース|スタッフ(?:紹介|ブログ)|(?:料金|価格)(?:表|案内)|アクセス(?:マップ)?|(?:資料|カタログ)(?:請求|ダウンロード)|オンライン(?:ショップ|ストア)|(?:公式)?(?:通販|ネット)(?:サイト|ショップ))(?: ?\((?:PDF|動画|外部サイト|無料)[^()]*\))?$/iu,
  // 笑顔あふれる毎日のために, 安心・快適な住まいづくり, 小さな会社の大きな味方, あなたの暮らしに花を
  /[^ ]{2}(?:のために|とともに|と共に|のそばに|のとなりに|のかたちに)$|[なしい][^ ]{1,6}づくり$/u,
  /[ぁ-ん]な[^ ぁ-ん][^ ]*[のと・、][^ ]*[ぁ-ん][ない][^ぁ-ん ][^ ]*$/u,
  /(?:あなた|みなさま|皆さま|皆様|お客様|みんな)(?:の|に|と|へ|を)[^ ]{2,}(?:を|に|へ)$/u,
  // 変わらない味、変わらない笑顔; 秋の味覚フェア 10/1〜10/31
  /^(?=[^、,]*[ぁ-ん])([^ 、,]{2,})[^ 、,]+(?:、|,(?! ))\1[^、,]+$/u,
  /(?:フェア|セール|キャンペーン|まつり|祭り?|ウィーク|マルシェ|コンサート|発表会|展示会|展|市) ?\(?(?:\d{4}年)?\d{1,2}[/月]\d{1,2}日?.*$/u,
  // 未来へつなぐ、確かな技術; 全国対応・即日発送
  /^[^ 、]+[うくぐすつぬぶむるいをにでとへ]、[^ 、。]*[ぁ-ん][^ 、。]*(?<!です|ます|ました|でした|ません|さい|下さい)$/u,
  /^(?:全国|県内|都内|市内|関東|関西|首都圏|近隣|地域|当日|即日|翌日|短納期|小ロット)(?:対応|発送|配送|出張|納品|出荷|配達|OK)(?:[・、/].*)?$/u,
  // 誠実・迅速・丁寧, 品質第一, 半世紀
  RegExp(`^${VIRTUE}(?:[・、 ,/]${VIRTUE})+(?:な.*|を.*|に.*|がモットー.*)?$`, 'u'),
  /(?:策定|取得|認証|認定|導入|加入|登録|契約|検査|消毒|接種|宣言|申請|届出)済み?$|^[^ ]{2,}採択(?:企業|事業者?)?$|^百年老[店號号]$/u,
  /^(?:品質|安全|顧客|お客様|信用|健康|環境|家族|患者|生徒|利用者|現場)(?:第一|本位|至上)(?:主義|宣言)?$/u,
  /(?:半|[\d一二三四五六七八九十]+)世紀$|^(?:見学|体験|相談|予約|入会|入塾|入園|面談)(?:は)?(?:随時|いつでも|常時)|^(?:雨天|小雨|荒天|少雨)(?:決行|中止|順延|時)|(?:予約|注文|申込み?)(?:を)?(?:承|うけたまわ)(?:り中|っております)$/u,
  /^(?:電源|Wi-?Fi|個室|座敷|授乳室|喫煙所|託児所|キッズスペース|駐車場)(?:[・、/][^ ]+)*(?:あり|有り?|完備|OK)$/iu,
  // 新サービス「みほんクラウド」をリリースしました, みほん新聞（11月3日付）に記事が掲載されました
  /[」』)](?:を|に|で|が|は|へ|と|も|から)[^ ]*(?:ました|ます|です|した|中|予定|決定)$/u,
];
/** 次回個展：…, 趣味：登山, 小間番号 A-12, 春节放假通知：…: the first word says what all of it is. */
const LABELLED_HERE = [
  /^(?:(?:次回|今後|近日|直近)の?(?:教室|講座|イベント|ライブ|出展|セミナー|ワークショップ)|(?:次回|今後|近日|直近)?の?(?:個展|展示会?|展覧会|グループ展|二人展|公演|上映会|発表会))(?:予定|情報|案内)? ?: ?.+$/u,
  /^(?:.{2,20} )?(?:小間|(?:展示)?ブース)(?:番号|No\.?|№)? ?:? ?[A-Z]?-?\d.{0,12}$/iu,
  /^今[月週日年]の[^ ]{1,8} ?: ?.+$|^[^ ]{2,12}(?:のご案内|のお知らせ|について|のご紹介) ?: ?.+$/u,
  /^血液型 ?(?:A|B|O|AB)型?$/u,
  /^(?:趣味|特技|座右の銘|モットー|信条|血液型|星座|出身(?:地|校)?|愛読書|マイブーム|今日の一言|ひとこと|自己紹介|好きな[^ ]{1,6})(?:は|が|:| ).+$/u,
  /^(?:\p{Script=Han}{2,8}(?:通知|公告|安排)|[展攤摊]位[号號]?) ?:? ?[^ ].*$/u,
];
const SAID_IN_KOREAN = /\p{Script=Hangul}(?:니다|세요|습니까|해요|예요|에요|까요|시오)[.!~]?$/u;

/** Handwerk mit Herz seit 1952, and not Kern & Söhne seit 1952. */
function isOfAYear(text: string, plain: string): boolean {
  const [, front] = WITH_YEAR.exec(plain) ?? [];
  if (!front) return false;
  const said = text.slice(0, front.length);
  return KIND_OF_FIRM.test(front) || (/ \p{Ll}{4,}/u.test(said) && isCompany(said) !== 'sure');
}

/** Teaching assistant at …, Building manager: a job, however it begins. */
function isWork(text: string): boolean {
  const words = text.split(' ');
  return (
    [1, 2, 3, 4].some(
      (length) => length <= words.length && isJob(words.slice(0, length).join(' ')) === 'sure'
    ) || isJob(words.slice(-2).join(' ').replace(/[.!]$/, '')) === 'sure'
  );
}

function isSaidHere(text: string): boolean {
  if ([...LABELLED_HERE, ...SAID_HERE].some((sign) => sign.test(text))) return true;
  if (/[ぁ-んァ-ヶ \d]/u.test(text)) return false;
  const four = FOUR_AND_FOUR.exec(text)?.slice(1);
  const isTwice = !!four?.every((part) => !isJob(part) && !isDepartment(part));
  if (SAID_IN_CHINESE.test(text)) return !hasLegalForm(text);
  const isSaid =
    isTwice ||
    [MAY_BE_SAID_IN_CHINESE, ALSO_SAID_IN_CHINESE, OF_IN_CHINESE].some((sign) => sign.test(text));
  return isSaid && !hasLegalForm(text) && !isJob(text) && !isDepartment(text);
}

/** Besuchen Sie uns auf der Messe, Halle 5; but みほん商事　お客様満足度98％ are two things. */
export const isAllSaid = (text: string): boolean =>
  isSaying(text) &&
  (!isJapanese(text) ||
    !text.includes(' ') ||
    SAID_IN_KOREAN.test(text) ||
    LABELLED_HERE.some((sign) => sign.test(text)));

/**
 * Member, Society of Northern Printers; Trading as Lindgren & Daughters; Two
 * brothers, one workshop: this belongs together, whatever its halves may be.
 */
export const isOneSaying = (text: string): boolean => {
  const plain = plainWord(text).trim();
  const isSaid = MEMBER.test(plain) || IN_HALVES.test(text);
  return !isJapanese(text) && ((isSaid && !hasForm(text)) || ABOUT_THEM.test(plain));
};

/** Whether this is only said, whatever stands in it. */
export const isSaying = remembered((text: string): boolean => {
  if (SAID_IN_KOREAN.test(text)) return true;
  if (isJapanese(text)) return isSaidHere(text);
  const plain = plainWord(withAmerica(text)).trim();
  const length = plain.split(' ').length;
  const isOneOf = (...signs: RegExp[]) => signs.some((sign) => sign.test(plain));
  const isKnown =
    isOneOf(...INVITES, ...PRAISED, MEMBER, IS_YOURS) ||
    LEGAL_WORDS.test(plain) ||
    ABOUT_THEM.test(plain) ||
    isOneOf(PRAISES, PRINTED, FOR_LONG, THEIR_WAY, DOES_SINCE, WHERE_AND_WHEN) ||
    /^(?:Proud|Happy|Delighted|Pleased|Committed|Dedicated|Passionate|Ready|Here) (?:to|about) |^\S+ first$/u.test(
      text
    ) ||
    (length > 2 && isOneOf(DATED) && !IS_STREET.test(plain)) ||
    IN_HALVES.test(text) ||
    (length > 2 && (WE_ARE.test(text) || SAYS_IS.test(text))) ||
    (length > 2 && (YOURS.test(text) || OURS.test(text) || ALWAYS.test(text))) ||
    (length > 3 && isOneOf(YEARS) && / \p{Ll}/u.test(text)) ||
    isOfAYear(text, plain);
  if (isKnown) return true;
  const isFirm = isCompany(text) === 'sure';
  const isClosed =
    isOneOf(...CLOSED) ||
    areSentences(text) ||
    /^(?:La |Le |L['’])?(?:Bureaux? |Magasin |Boutique |Atelier )?[Ff]erm(?:é|ée|és|ées) .+/u.test(
      text
    ) ||
    (length > 2 && isOneOf(ON_NETWORK)) ||
    (length > 3 && SECRET.test(plain) && WITH_MAIL.test(plain));
  if (isClosed) return !isFirm;
  // a word in small letters, as in a sentence and not as in a name
  const isSmall = / \p{Ll}{3,}/u.test(text);
  const isSaid =
    isOneOf(...MADE, FROM_YEAR) ||
    (length > 2 && WE_DO.test(text)) ||
    (length > 1 && isSmall && (SPEAKS.test(text) || isOneOf(THINK))) ||
    (length > 2 && IS_STOPPED.test(text)) ||
    isOneOf(ORDER, FOR_ALL);
  return isSaid && !isFirm && !isWork(text);
});
