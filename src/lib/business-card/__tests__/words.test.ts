import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { inEnglish } from '../english';
import { breakLines } from '../layout/breaks';
import { wordsOf, type Wording } from '../layout/words';
import { understand } from '../lines';
import { ROW, charsOf } from '../lines/pauses';
import type { PostalSlice } from '../postal/slices';
import { clean, clusters, scripts, textOf } from '../text';
import type { Char } from '../text';
import type { Field, Person, Side } from '../types';
import { PEOPLE } from './people';
import { around } from './postal';

/** What one side says, line by line, and what it marks. */
function said(person: Person, side: Side, wording: Wording = {}) {
  const { words, ...rest } = wordsOf(understand(person), side, wording);
  const lines = Object.entries(words).map(([field, chars]) => [field, textOf(chars)]);
  return { ...rest, lines: Object.fromEntries(lines) as Partial<Record<Field, string>> };
}

describe('tidying pasted text', () => {
  test.each([
    ['spaces of any kind become one', '\u3000佐藤\u3000\u3000健一\t\n', '佐藤 健一'],
    ['invisible characters go', '佐\u200B藤\uFEFF健\u00AD一', '佐藤健一'],
    ['accents join their letter', 'Jose\u0301', 'José'],
    ['voicing marks join their kana', 'タ\u3099', 'ダ'],
    ['also the ones with a square of their own', 'か゛き゛ ハ゜ン', 'がぎ パン'],
    ['but not where they mean nothing', 'が゛ み゜', 'が゛ み゜'],
    ['radicals copied from a PDF become kanji', '\u2F2D\u2F65 \u2ED1\u2ED8', '山田 長青'],
    ['two of them would become old forms', '\u2F3E\u2FCA', '戸黒'],
    ['letters pasted as one drawing come apart', 'Gri\uFB03th O\uFB03ce', 'Griffith Office'],
    ['so do two letters with one code', '\u01C5emal \u0132ssel', 'Džemal IJssel'],
    ['the slash of a fraction is a slash', '0\u20440 A\u2215B', '0/0 A/B'],
    ['words squeezed into one square are spelled out', '㈱みほん ℡', '(株)みほん TEL'],
    ['a variant selector stays', '辻\u{E0100}', '辻\u{E0100}'],
    ['old forms with their own code stay', '\uFA19\uFA11髙', '\uFA19\uFA11髙'],
  ])('%s', (_, pasted, tidy) => expect(clean(pasted)).toBe(tidy));

  test('a character counts with its accent or selector', () => {
    expect(clusters('葛\u{E0100}城𠮷e\u0301')).toEqual(['葛\u{E0100}', '城', '𠮷', 'e\u0301']);
  });
});

describe('the English side', () => {
  test.each([
    ['営業部', 'Sales Department'],
    ['第一営業部', 'Sales Department 1'],
    ['シニアソフトウェアエンジニア', 'Senior Software Engineer'],
    ['代表取締役社長', 'President & CEO'],
    ['代表', 'Representative'],
    ['営業部 課長', 'Sales Department, Manager'],
    ['UX デザイナー', 'UX Designer'],
    ['UI/UXデザイナー', 'UI/UX Designer'],
    ['営業部長', 'General Manager, Sales'],
    ['取締役 兼 CTO', 'Director & CTO'],
    ['Senior Software Engineer', 'Senior Software Engineer'],
    ['未来創造室', undefined],
    ['営業部 未来創造室', undefined],
  ])('%s: %s', (japanese, english) => expect(inEnglish(japanese)).toBe(english));

  test('what the word list made is marked, and what has no English is named', () => {
    const { lines, latin, guessed, untranslated } = said(
      { ...PEOPLE.sato, companyEn: undefined, title: '未来係', sns: 'インスタ みほん' },
      'back'
    );
    expect(lines).toMatchObject({ name: 'Kenichi Sato', dept: 'Sales Department' });
    expect(latin).toBe(true);
    expect(guessed).toEqual(['dept']);
    expect(untranslated).toEqual(['company', 'title', 'sns']);
  });
});

describe('what the English of an address leaves out', () => {
  const at = (addr: string, addrEn?: string): Person => ({
    ...{ name: '森 花子', roma: 'Hanako Mori', zip: '150-0041', addr, addrEn },
  });

  const known = (person: Person, side: Side) => wordsOf(understand(person, around('150')), side);

  test('a building is asked about, by its name', () => {
    const { words, left, unclear } = known(at('東京都渋谷区神南0-0-0 鶴亀屋敷 3F'), 'back');
    expect(textOf(words.addr!)).toBe('3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan');
    expect(left).toEqual(['鶴亀屋敷']);
    expect(unclear).toEqual([{ field: 'addr', ask: 'left', parts: ['鶴亀屋敷'] }]);
  });

  test('nothing is asked when nothing is missing, on the front, or in their own English', () => {
    expect(known(at('東京都渋谷区神南0-0-0 3F'), 'back').unclear).toEqual([]);
    expect(known(at('東京都渋谷区神南0-0-0 鶴亀屋敷 3F'), 'front').unclear).toEqual([]);
    const own = at('東京都渋谷区神南0-0-0 鶴亀屋敷', '0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041');
    expect(known(own, 'back')).toMatchObject({ left: [], unclear: [] });
  });
});

describe('what a person changes', () => {
  test('a line left out is gone; a rewritten one is used as it is, on that side', () => {
    const wording: Wording = { hide: ['tel'], edits: { title: 'Head of Sales', dept: '' } };
    const { lines, guessed, untranslated } = said(PEOPLE.sato, 'back', wording);
    expect(lines).toMatchObject({ title: 'Head of Sales', mobile: '+81 90-0000-0000' });
    expect(lines).not.toHaveProperty('tel');
    expect(lines).not.toHaveProperty('dept');
    expect([guessed, untranslated]).toEqual([[], []]);
  });

  test('a rewritten address brings its own postal code', () => {
    const zipOf = (wording: Wording) => said(PEOPLE.sato, 'front', wording).lines.addr;
    expect(zipOf({})).toBe('〒150-0041 東京都渋谷区神南0-0-0 3F');
    expect(zipOf({ edits: { addr: '東京都港区0-0' } })).toBe('東京都港区0-0');
  });

  test('a front without any Japanese is set like an English card', () => {
    expect(said(PEOPLE.dubois, 'front').latin).toBe(true);
    expect(said(PEOPLE.mori, 'front').latin).toBe(false);
  });
});

describe('where a line breaks', () => {
  /** Kanji and kana count 2, everything else 1. */
  const measure = (part: readonly Char[]) =>
    [...textOf(part)].reduce((sum, c) => sum + (c.codePointAt(0)! < 0x3000 ? 1 : 2), 0);
  const rows = (field: Field, text: string, max: number) =>
    breakLines(charsOf(field, text), max, measure).map(textOf);

  test.each<[Field, number, string[]]>([
    ['addr', 30, ['東京都渋谷区神南0-0-0', 'サンプルタワー渋谷 12階']],
    ['addr', 28, ['〒100-0001 東京都千代田区', '千代田0-0-0 サンプルビル5F']],
    ['addr', 24, ['3F, 0-0-0 Jinnan,', 'Shibuya-ku,', 'Tokyo 150-0041']],
    ['company', 22, ['株式会社', 'インターナショナル・', 'コミュニケーションズ']],
    ['company', 24, ['International', 'Communications', 'Holdings Co., Ltd.']],
    ['name', 27, ['Jean-Christophe', 'de Montmorency-Bouteville']],
    ['name', 22, ['山﨑', 'マリア・フェルナンダ・']],
    ['mail', 26, ['mayumi.hasegawa@', 'communications.example.com']],
    ['mail', 30, ['k.sato@very-long-company-name', '.example.co.jp']],
    ['url', 20, ['example.co.jp/', 'about/people/sato']],
    ['tel', 14, ['03-0000-0000 /', '06-0000-0000']],
  ])('%s in %i', (field, max, lines) => {
    const text = lines.join(/^(mail|url)$|・$|社$/.test(field) ? '' : ' ');
    expect(rows(field, text, max)).toEqual(lines);
  });

  test('a phone number is never broken, and neither is a word', () => {
    expect(rows('tel', '03-0000-0000', 5)).toEqual(['03-0000-0000']);
    expect(rows('name', 'Montmorency', 5)).toEqual(['Montmorency']);
  });

  test('a mail address breaks after its @ or before a dot, and nowhere else', () => {
    const mail = 'mayumi.hasegawa-montgomery@international-holdings.marketing.example.co.jp';
    for (let max = 10; max < 74; max += 3) {
      const [first, ...others] = rows('mail', mail, max);
      let before = first;
      for (const row of others) {
        expect(before.endsWith('@') || row.startsWith('.')).toBe(true);
        before = row;
      }
    }
  });

  // whatever the width, as long as each part has room on a row of its own
  test.each<[Field, string]>([
    ['addr', '〒000-0000 |埼玉県|さいたま市|大宮区|見本町|0-0-0 |みほんタワー|11階'],
    ['addr', '千葉県|市川市|見本台|0丁目|0番|0号|みほんハイツ|202号室'],
    ['addr', '東京都|町田市|みほん町|一丁目|0番地0'],
    ['addr', '北海道|余市郡|余市町|見本町|00-0'],
    ['addr', '三重県|四日市市|霞ヶ浦町|0-0'],
    ['addr', '札幌市|中央区|北0条|西|0丁目|0番地'],
    ['addr', '京都市|中京区|見本通|二条上ル|見本町|00'],
    ['addr', '名古屋市|中村区|見本|0-0-0 |第3みほんビル|2階'],
    ['addr', '台北市|信義區|見本路|0號|0樓'],
    ['company', '県立|見本ヶ丘|高等学校'],
    ['company', '弁護士法人|あけがた|法律事務所'],
    ['company', '医療法人社団|みほん会 |みほん|病院'],
    ['company', '国立大学法人|みほん|大学'],
    ['company', 'NPO法人|みほんの|家族会'],
    ['company', '日の出|製作所|株式会社'],
    ['company', '見本科技|股份有限公司'],
    ['company', 'みほん県|人材|センター'],
    ['company', 'みほん|製薬|株式会社'],
    ['dept', '見本|大学|大学院|人文学|研究科'],
    ['dept', '営業本部|第二営業部|品質管理課'],
    ['dept', 'ITデザイン部|制作室'],
    ['title', '代表取締役|社長|兼CEO'],
    ['title', '取締役|副本部長|兼CTO'],
    ['title', 'ヘアメイク|アーティスト／|インテリア|コーディネーター'],
    ['title', 'フランス語|通訳案内士|（国家資格）'],
  ])('%s: %s, and never inside a word', (field, marked) => {
    const text = marked.replace(/\|/g, '');
    const parts = marked.split('|');
    const ends = parts.map((_, i) => parts.slice(0, i + 1).join('').length);
    for (let max = Math.max(...parts.map((part) => measure(charsOf(field, part)))); ; max++) {
      const lines = rows(field, text, max);
      let at = 0;
      for (const line of lines) {
        at = text.indexOf(line, at) + line.length;
        const isEnd = ends.includes(at) || ends.includes(at + 1);
        expect([max, lines.join('|'), isEnd]).toEqual([max, lines.join('|'), true]);
      }
      if (lines.length === 1) break;
    }
  });

  test('between the places of an address: every town, city, ward and village of Japan', () => {
    const folder = join(process.cwd(), 'public/card-postal');
    const wrong: string[] = [];
    let count = 0;
    for (const file of readdirSync(folder).filter((name) => /^\d{3}\.json$/.test(name))) {
      const slice = JSON.parse(readFileSync(join(folder, file), 'utf8')) as PostalSlice;
      const towns = new Map(
        Object.values(slice.codes).flatMap((all) => all.map(([c, t]) => [c, t]))
      );
      for (const [index, town] of towns) {
        if (/番地/.test(town)) continue; // no town, but a remark about the list
        const [prefecture, city] = slice.cities[index];
        const parts = [prefecture, ...city.split('\u3000')];
        // 三宅島三宅村 reads as one place
        const places = parts.map((part) => (part.endsWith('島') ? part : `${part}|`)).join('');
        const chars = charsOf('addr', `${places.replace(/\|/g, '')}${town}0-0`);
        const found = chars
          .map(({ text, pause }, i) => (i && pause < 2 ? `|${text}` : text))
          .join('');
        count++;
        if (found !== `${places}${town}0-0`) wrong.push(found);
      }
    }
    expect(wrong).toEqual([]);
    expect(count).toBeGreaterThan(1700);
  });

  test('a word that is longer than its row is cut, but nothing else is', () => {
    const inside = (field: Field, text: string) =>
      charsOf(field, text).map(({ pause }, i) => i > 0 && pause >= ROW);
    expect(inside('company', 'みほん商店')).toEqual([false, true, true, false, true]);
    expect(rows('company', 'みほんのもりのおうち', 8)).toHaveLength(3);
  });

  test('no line starts with a small kana, a long mark or a closing bracket', () => {
    const text = 'みほんショッピングセンター「まるや」事業推進グループ（第二）';
    for (let max = 8; max < 60; max += 2)
      for (const row of rows('dept', text, max))
        expect(row).not.toMatch(/^[ョッーィャュ」）、。]|[「（]$/);
  });
});

describe('the kind of typeface of each character', () => {
  /** J for the Japanese face, a for the Latin one. */
  const kinds = (text: string) =>
    scripts(clusters(text))
      .map((s) => ({ cjk: 'J', latin: 'a', space: ' ' })[s])
      .join('');

  // signs both have: decided by the text around them, once for the whole line
  test.each([
    ['みほん × Tokyo', 'JJJ J aaaaa'],
    ['ABC × みほん', 'aaa a JJJ'],
    ['みほん’s Café', 'JJJaa aaaa'],
    ['“みほん”', 'JJJJJ'],
    ['Mihon — みほん', 'aaaaa a JJJ'],
    ['°C', 'aa'],
    ['5 ÷ 2', 'a a a'],
  ])('%s', (text, expected) => expect(kinds(text)).toBe(expected));

  test('a row that begins with such a sign keeps the typeface it had in the whole line', () => {
    const text = '株式会社みほんサンプルデザイン研究所 × Tokyo Branch';
    const whole = charsOf('company', text);
    const measure = (part: readonly Char[]) => part.length;
    for (let max = 6; max < whole.length; max++) {
      const rows = breakLines(whole, max, measure);
      // the very same characters come back, with what was decided about them
      const back = rows.flat();
      expect(back).toEqual(whole.filter((c) => c.script !== 'space' || back.includes(c)));
      expect(back.find((c) => c.text === '×')?.script).toBe('cjk');
    }
  });
});
