/** Web addresses. The browser's own URL parser has the last word. */
import { fold, narrow } from '../text';
import { NAMES } from './handles';
import { BETWEEN, CLOSE, COUNTER, OPEN, withAsides } from './label';
import type { Found, Understood } from './types';

export interface Link extends Understood {
  /** Every address on the line with its https://, in order. */
  addresses: string[];
}

const DOMAINS =
  'com|net|org|jp|co|io|dev|me|app|info|biz|tokyo|osaka|kyoto|nagoya|yokohama|okinawa|design|studio|' +
  'page|site|online|website|xyz|cn|tw|hk|kr|vn|sg|th|id|in|au|ca|uk|de|fr|it|es|nl|ch|eu|us|ai|shop|' +
  'store|art|work|works|tech|cc|tv|fm|edu|gov|link|blog|photo|photography|media|news|cafe|gallery|' +
  'inc|ltd|company|agency|consulting|clinic|academy|school|life|world|love|fun|pro|law|tax|example|' +
  // towns, countries and languages
  'wales|cymru|scot|london|irish|nyc|boston|miami|vegas|quebec|berlin|hamburg|koeln|cologne|nrw|ruhr|bayern|saarland|wien|tirol|zuerich|swiss|paris|bzh|alsace|corsica|cat|gal|eus|madrid|barcelona|' +
  'amsterdam|frl|brussels|gent|vlaanderen|stockholm|helsinki|istanbul|ist|budapest|moscow|tatar|dubai|abudhabi|doha|capetown|durban|joburg|africa|sydney|melbourne|kiwi|rio|bar|lat|asia|taipei|' +
  'ryukyu|earth|global|international|' +
  // trades and other endings of people who work for themselves
  'architect|archi|build|builders|construction|contractors|garden|farm|house|home|homes|properties|realestate|estate|rentals|restaurant|coffee|kitchen|bakery|wine|beer|pizza|catering|hotel|travel|tours|holiday|' +
  'fashion|jewelry|clothing|beauty|salon|hair|yoga|fitness|health|healthcare|care|dental|dentist|doctor|hospital|vet|pet|dog|' +
  'graphics|graphic|digital|software|systems|cloud|computer|technology|solutions|services|engineering|engineer|ventures|capital|finance|financial|money|bank|insurance|legal|lawyer|attorney|accountants|' +
  'marketing|management|partners|group|team|works|productions|video|film|movie|pictures|music|band|theater|dance|games|camera|ink|press|report|review|guide|community|foundation|charity|church|education|university|college|institute|courses|training|coach|' +
  'expert|guru|center|zone|city|town|place|space|today|plus|best|top|one|run|bike|cab|taxi|surf|ski|golf|art|gallery|museum|studio|style|social|chat|email|network|tools|supply|supplies|parts|toys|gifts|gift|cards|flowers|florist|fish|menu|recipes|red|blue|green|black|pink|name|mobi|tel|int|ngo|ong|coop|aero|museum|travel|post|ninja|rocks|wtf|lol|moe|so|to|gg|im|is|la|ly|fyi|day|zip|new|how|ing|foo|bot|vip|win|club';
/** One for every country. */
const COUNTRIES =
  'ac|ad|ae|af|ag|al|am|ao|ar|at|az|ba|bb|bd|be|bg|bh|bm|bn|bo|br|bs|bt|bw|by|bz|cd|ci|cl|cm|cr|cu|cv|cy|cz|dj|dk|dm|do|dz|ec|ee|eg|et|fi|fj|fo|ga|ge|gg|gh|gi|gl|gm|gr|gt|gy|hn|hr|ht|hu|ie|il|im|iq|ir|is|je|jm|jo|' +
  'ke|kg|kh|kw|ky|kz|la|lb|li|lk|lt|lu|lv|ly|ma|mc|md|mg|mk|ml|mm|mn|mo|mr|mt|mu|mv|mx|my|mz|na|ng|ni|no|np|nu|nz|om|pa|pe|pf|pg|ph|pk|pl|pr|ps|pt|py|qa|re|ro|rs|ru|rw|sa|sc|se|sh|si|sk|sm|sn|so|st|sv|sy|tj|tm|tn|to|tr|tt|tz|ua|ug|uy|uz|vc|ve|vg|ye|za|zm|zw';
/** oficina.example.com.br and kystlinje.no, but tel.no is an abbreviation. */
const ABROAD = RegExp(
  `^(?:(?:[a-z\\d][a-z\\d-]*\\.){2,}|[a-z\\d][a-z\\d-]{2,}[a-z\\d]\\.)(?:${COUNTRIES})(?:[/?#]\\S*)?$`
);
/** Behind a label it has any ending: web: fernway.museum */
const ANY_ENDING = /^(?:[a-z\d-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$/;
/** By itself in a longer text: only with a known ending. ASP.NET and Node.js are no addresses. */
const DOMAIN = RegExp(
  `^(?:[a-z\\d](?:[a-z\\d-]*[a-z\\d])?\\.)+(?:${DOMAINS})(?::\\d+)?(?:[/?#]\\S*)?$`
);
const LABEL = RegExp(
  `^(?:url|web(?: ?site)?|website|hp|ホームページ|サイト|公式サイト)${COUNTER}?(?: ?: ?|\\. )`,
  'iu'
);

/** The address with its scheme, or nothing when no browser would open it. */
function whole(typed: string, usual = 'https'): string | undefined {
  const [, scheme = usual, rest] = /^(?:(https?):\/\/)?(.*)$/i.exec(typed)!;
  if (!rest || /[\s<>"]|^[^/]*[,、;]/.test(rest)) return undefined;
  const address = `${scheme.toLowerCase()}://${rest}`;
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return undefined;
  }
  // a name with a dot and an ending in letters: not a word, not https://https://…
  const isName =
    /^(?:[^.]+\.)+(?!\d+$)[^.]{2,}$/.test(url.hostname) &&
    url.hostname.split('.').every((part) => !/^-|-$/.test(part));
  if (!isName || url.username || url.port === '0') return undefined;
  // names in Japanese go into the code the way every phone can read them
  return /^[!-~]+$/.test(rest)
    ? address.replace(/^[^/]+\/\/[^/?#]+/, (host) => host.toLowerCase())
    : url.href;
}

/** How a card shows it: without https:// and without a slash at the end. */
export const bare = (address: string): string =>
  address.replace(/^https?:\/\//i, '').replace(/\/$/, '');

const WORDS =
  'url|web(?: ?(?:site|サイト|page))?|website|hp|home ?page|ホームページ|公式(?:サイト|hp|ホームページ|web(?:サイト)?)|会社hp|' +
  'ウェブ(?:サイト)?|サイト|site(?: ?web)?|sitio(?: web)?|sito(?: web)?|internet|portfolio|ポートフォリオ|blog|ブログ|' +
  '(?:online|オンライン) ?(?:shop|store|ショップ|ストア)|shop|store|ショップ|ストア|网[址站]|網[址站]|홈페이지|웹사이트|www|w|h|\\p{Extended_Pictographic}|' +
  NAMES;
const IN_FRONT = RegExp(
  `^${OPEN}?${withAsides(WORDS)}(?:${CLOSE}(?:[ .]|${BETWEEN})*|\\.?(?: ?${BETWEEN})+ ?|\\.? (?=\\S+\\.)|(?=https?:))`,
  'iu'
);

/** Whether all of this is one web address, with a label or without one. */
export function linkIn(piece: string): (Found & { isUnclear?: true }) | undefined {
  const label = IN_FRONT.exec(piece)?.[0].length ?? 0;
  const address = piece.slice(label).replace(/[.,;:!?]+$/, '');
  if (!address || /\s/.test(address)) return undefined;
  const found = {
    from: label,
    to: label + address.replace(/\/$/, '').length,
    isLabelled: label > 0,
  };
  // what follows an address without a space is no ending of one: https://example.jpへ
  const end = /^(?:https?:\/\/)?[^/?#]*\.([^./?#:]+)/i.exec(address)?.[1] ?? '';
  const isEnding = /^(?:[a-z][a-z\d-]*|みんな|コム|中国|中國|香港|台湾|台灣|한국)$/i.test(end);
  if (/^https?:\/\//i.test(address)) {
    if (whole(address) && isEnding) return found;
    return /^https?:\/\/[^\s<>"]+$/i.test(address) && /^[!-~]+$/.test(address)
      ? { ...found, isUnclear: true }
      : undefined;
  }
  if (address.includes('@') || !isEnding || !whole(address)) return undefined;
  const isKnown = [/^www\./i, DOMAIN, ABROAD].some((shape) => shape.test(address));
  const isSaid = label > 0 && (DOMAIN.test(address.toLowerCase()) || ANY_ENDING.test(address));
  return isKnown || isSaid ? found : undefined;
}

/** @param before what stood here until it was typed over: a card doesn't show its http:// */
export function readLink(typed: string, before?: Link): Link {
  const scheme = before?.addresses[0]?.startsWith('http:') ? 'http' : 'https';
  const text = fold(typed).replace(LABEL, '');
  const one = whole(text.replace(/[.,;、。]$/, ''), scheme);
  const parts = one ? [text.replace(/[.,;、。]$/, '')] : text.split(/ ?[,、;|] ?| \/ | /);
  const addresses = one ? [one] : parts.map((part) => whole(part, scheme));
  if (addresses.every((address) => address !== undefined)) {
    const front = parts.map(bare).join(' / ');
    return { typed, front, back: front, addresses };
  }
  const front = narrow(typed);
  return { typed, front, back: front, addresses: [], ask: 'link' };
}
