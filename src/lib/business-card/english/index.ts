/**
 * Departments and job titles in English, by a word list and plain rules.
 * Whatever comes from here is a guess and is marked as one.
 */
import { isJapanese } from '../text';
import { BARE, FIELDS, PREFIXES, TITLES, UNITS, WORK } from './words';

export { nameInEnglish } from './name';

const NUMERALS = '一二三四五六七八九';

/** 営業部 → Sales Department, 第二営業部 → Sales Department 2 */
function department(text: string): string | undefined {
  const parts = /^(?:第([一二三四五六七八九\d]))?(.+?)(\d)?(本部|部|課|室|チーム|グループ)$/.exec(
    text
  );
  const work = parts && WORK[parts[2]];
  if (!work) return undefined;
  const [, ordinal, name, digit, unit] = parts;
  const number = (ordinal && NUMERALS.indexOf(ordinal) + 1) || ordinal || digit;
  const said = unit === '部' && BARE.test(name) ? work : `${work} ${UNITS[unit]}`;
  return number ? `${said} ${number}` : said;
}

/** 営業部長 → General Manager, Sales. 営業部課長 → Manager, Sales Department. */
function rank(text: string): string | undefined {
  const parts = /^(.+?)((?:副?本?部長|課長|室長|係長)(?:代理|補佐)?|次長|主任)$/.exec(text);
  const title = parts && TITLES[parts[2]];
  const led = parts && (WORK[parts[1]] ?? department(parts[1]));
  return title && led ? `${title}, ${led}` : undefined;
}

/** 博士（工学） and 工学博士 → Doctor of Engineering */
function degree(text: string): string | undefined {
  const [, front, earned, behind] =
    /^(.{2,8}?)?(博士|修士|学士)(?: ?[（(](.{2,8})[)）])?$/u.exec(text) ?? [];
  const field = FIELDS[front ?? behind];
  const said = { 博士: 'Doctor', 修士: 'Master', 学士: 'Bachelor' }[earned];
  return field && !(front && behind) ? `${said} of ${field}` : undefined;
}

function word(text: string): string | undefined {
  if (!isJapanese(text)) return text;
  const known = TITLES[text] ?? department(text) ?? rank(text) ?? degree(text);
  if (known) return known;
  // UI/UXデザイナー, ITコンサルタント
  const [, letters, job] = /^([\w&/.+-]+)(.+)$/.exec(text) ?? [];
  const after = job && word(job);
  if (after) return `${letters} ${after}`;
  for (const [prefix, english] of Object.entries(PREFIXES)) {
    const rest = text.startsWith(prefix) && text !== prefix && word(text.slice(prefix.length));
    if (rest) return `${english} ${rest}`;
  }
  return undefined;
}

/** A department or job title in English, or undefined when any part of it is unknown. */
export function inEnglish(text: string): string | undefined {
  if (!text.includes(' ') && word(text)) return word(text);
  // デザイナー / ディレクター and 代表取締役 兼 CEO keep what joins them
  const parts = text.split(/( ?[/・／] ?| ?兼 ?| )/);
  let said = '';
  for (let i = 0; i < parts.length; i += 2) {
    const english = word(parts[i]);
    if (!english) return undefined;
    const joint = parts[i - 1];
    if (joint === undefined) said = english;
    else if (said.endsWith(`& ${english}`)) continue;
    else if (/兼/.test(joint)) said += ` & ${english}`;
    else if (joint !== ' ') said += ` / ${english}`;
    // 営業部 課長 are two things, UX デザイナー is one
    else said += `${isJapanese(parts[i - 2]) ? ',' : ''} ${english}`;
  }
  return said;
}
