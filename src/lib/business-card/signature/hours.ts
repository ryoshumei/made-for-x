/**
 * When somebody is there, in Latin letters: Mon–Fri 9–17, Di–Sa 10–18 Uhr,
 * Lun–Ven 9.00–18.00. Every word of it has to be a day, a time or a word that
 * goes with them, so that 0 Sun Street and Ven Sam stay what they are.
 */
import { plainWord } from './kinds';

const set = (list: string): Set<string> => new Set(list.trim().split(/\s+/));

/** Days as they are written out. */
const DAYS = set(`
  monday tuesday wednesday thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays weekday weekdays weekend weekends
  montag dienstag mittwoch donnerstag freitag samstag sonnabend sonntag montags dienstags mittwochs donnerstags freitags samstags sonntags werktags wochentags wochenende feiertag feiertage feiertags feiertagen
  lundi mardi mercredi jeudi vendredi samedi dimanche lundis mardis mercredis jeudis vendredis samedis dimanches lunes martes miercoles jueves viernes sabado sabados domingo domingos festivos
  lunedi martedi mercoledi giovedi venerdi sabato domenica festivi feriali segunda terca quarta quinta sexta segunda-feira terca-feira quarta-feira quinta-feira sexta-feira feriados uteis
  maandag dinsdag woensdag donderdag vrijdag zaterdag zondag werkdagen mandag tirsdag onsdag torsdag fredag lordag sondag hverdager hverdage vardagar helger lordagar sondagar
  maanantai tiistai keskiviikko torstai perjantai lauantai sunnuntai arkisin poniedzialek wtorek sroda czwartek piatek sobota niedziela
  pondeli utery streda ctvrtek patek nedele stvrtok piatok nedela hetfo kedd szerda csutortok pentek szombat vasarnap pazartesi sali carsamba persembe cuma cumartesi pazar
  senin selasa rabu kamis jumat sabtu minggu isnin khamis jumaat
`);
/** And their short forms. Many of them are words as well: they count beside a time or another day. */
const SHORT = set(`
  lu ve mon tue tues wed weds thu thur thurs fri sat sun mo di mi do fr sa so lun mar mer jeu ven sam dim mie jue vie sab dom gio l m x j v s d seg ter qua qui sex
  ma wo vr za zo man tir ons tor tors fre lor son tis ti ke to pe la su pn pon wt sr czw pt sob nd ndz niedz po ut st ct pa ne stv pia he k sze cs p szo v pzt sal car per cum cmt paz
`);
/** What stands between days and times, and what is said about them. */
const BETWEEN = set(`
  on to till til until and through thru from by between or bis und von ab oder zwischen a au aux de du des les le et ou jusqu y o e em as das dos do ate al dalle alle dal dai ore dalla alla
  t/m tot en van met och til fra kl og do od i az saat arasi sampai s/d hingga dan
  am pm a.m p.m noon midnight midday mittags
`);
/** One of these makes it certain, whatever days stand beside it. */
const SAYS = set(`
  open opened opening closed close closes hours daily everyday available availability working work business office remote reachable
  geoffnet offen geschlossen taglich durchgehend offnungszeiten sprechzeiten burozeiten geschaftszeiten ruhetag erreichbar anwesend buro
  ouvert ouverte ferme fermee horaires horaire abierto cerrado horario horarios aberto fechado aperto chiuso orari orario tutti giorni todos dias toute journee tous jours
  open geopend gesloten openingstijden aanwezig bereikbaar oppet stangt oppettider apent stengt apningstider abningstider aben lukket avoinna suljettu aukioloajat czynne otwarte zamkniete godziny otvoreno otevreno acik kapali buka tutup
  except excluding sauf ausser excepto escluso behalve apart holidays public bank only every nur each jours fermes
  days day week weeks weekly year round all long late early evenings mornings afternoons evening morning afternoon matin apres-midi soir manana tarde mattina pomeriggio vormittags nachmittags abends
`);
/** Behind a number: 24 hours, 10–18 Uhr. */
const UNITS = set('uhr stunden h hr hrs hour hours hora horas heure heures uren uur u hs ore');
const TIME = /^(?:[01]?\d|2[0-4])(?:[:.h][0-5]\d)?(?:h|am|pm|a\.m\.?|p\.m\.?|uhr|u|hs|hrs)?$/i;
/** 9:00, 9h, 9am: a time and nothing else. */
const CLEAR = /^(?:[01]?\d|2[0-4])(?:[:.h][0-5]\d(?:h|am|pm)?|h|am|pm)$/i;

/** L-V, X–J: the days of a week in one letter each. */
const LETTERS = /(?:^|[ ,;(])[LMXJVSDHKP] ?[-–—a] ?[LMXJVSDHKP](?=$|[ ,;:)])/;
/** Mon-Fri 9-17 is one word for people who write it without spaces. */
const SIGN = /[\s,;/&+|()–—~―-]+/;
const wordsIn = (text: string): string[] =>
  text
    .replace(
      /\b(t\/m|s\/d|segunda-feira|terça-feira|quarta-feira|quinta-feira|sexta-feira)\b/gi,
      (w) => w.replace(/[/-]/, '')
    )
    .split(SIGN)
    .map((word) => word.replace(/^[.:]+|[.:,]+$/g, ''))
    .filter(Boolean);
const JOINED = new Map([
  ['tm', 'to'],
  ['sd', 'to'],
]);

/** Whether all of this says when, and nothing else. */
export function isHours(text: string): boolean {
  if (/^\W*24 ?\/ ?7\W*$/.test(text)) return true;
  // M 06 - 00 00 00 12, T: +1 …: a phone
  if (
    text.length > 90 ||
    /\+ ?\d|\d{2} \d{2} \d{2}|\d{3}/.test(text.replace(/\d{1,2}[:.h]\d{2}/g, 't'))
  )
    return false;
  // 24/7
  const all = wordsIn(text.replace(/\b24 ?\/ ?7\b/g, 'daily'));
  if (!all.length || all.length > 16) return false;
  let [days, short, times, clear, says, units, links] = [0, 0, 0, 0, 0, 0, 0];
  for (const [i, typed] of all.entries()) {
    if (TIME.test(typed)) {
      times++;
      if (CLEAR.test(typed)) clear++;
      continue;
    }
    const word = plainWord(typed)
      .replace(/[.’']/g, '')
      .replace(/^(?:lunven)$/, 'lun');
    const known = JOINED.get(word) ?? word;
    if (DAYS.has(known) || /^(?:segunda|terca|quarta|quinta|sexta)feira$/.test(known)) days++;
    else if (typed.length === 1 ? LETTERS.test(text) && SHORT.has(known) : SHORT.has(known))
      short++;
    // 10–18 u, but Kárász u. 0. is a street
    else if (UNITS.has(known) && (known.length > 1 || TIME.test(all[i - 1] ?? ''))) units++;
    else if (SAYS.has(known)) says++;
    else if (BETWEEN.has(known)) links++;
    else if (!/^\d+(?:st|nd|rd|th)?$/.test(known)) return false;
  }
  const isJoined = links > 0 || /\p{L}\.? ?[-–—/,&+] ?\p{L}/u.test(text);
  // 0 ter, impasse des Exemples: a short day needs more than one number beside it
  const isTimed = clear + units > 0 || times > 1 || (days > 0 && times > 0);
  if (days || short)
    return (
      isTimed || says > 0 || days > 1 || (days + short > 1 && isJoined) || (days > 0 && links > 0)
    );
  // 9:00–17:30, 24 hours, every day; but not 9-17 alone, nor Office 12
  if (clear > 1 || (units > 0 && times > 0)) return true;
  return says > 0 && (clear > 0 || (says > 1 && /\d|daily|every|tutti|todos|tous/i.test(text)));
}
