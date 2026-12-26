import { LONGEST_TEXT, readSignature, shorten } from '../signature';
import { clean, fold } from '../text';
import type { Person } from '../types';
import { dropped } from './dropped';
import { RARE_NAMES } from './people';
import { SIGNATURES } from './signatures';

describe('reading a signature', () => {
  test.each(SIGNATURES)('$kind', ({ text, reads, rest = [], asks = [] }) => {
    const reading = readSignature(text);
    expect(reading.person).toEqual(reads);
    expect(reading.rest.map((piece) => piece.text)).toEqual(rest);
    expect(reading.asks.map(({ kind, options }) => [kind, ...options])).toEqual(asks);
  });

  test.each(Object.values(RARE_NAMES))('%s keeps every character', (name) => {
    const { person } = readSignature(`株式会社みほん\n営業部 課長\n${name}\nmail@example.co.jp`);
    expect(person).toMatchObject({
      company: '株式会社みほん',
      dept: '営業部',
      title: '課長',
      name,
    });
  });

  // a remark belongs to one number, whichever side of it it stands on; the number of the house
  // and the one on somebody's own desk are both on the card
  test.each<[line: string, reads: Person, rest?: string[]]>([
    [
      '03-0000-0000（代表）　03-0000-0001（直通）',
      { tel: '03-0000-0000（代表） / 03-0000-0001（直通）' },
    ],
    [
      '（代表）03-0000-0000　（直通）03-0000-0001',
      { tel: '03-0000-0000（代表） / 03-0000-0001（直通）' },
    ],
    [
      'TEL（代表）03-0000-0000 （直通）03-0000-0001',
      { tel: '03-0000-0000（代表） / 03-0000-0001（直通）' },
    ],
    [
      '代表 03-0000-0000　直通 03-0000-0001',
      { tel: '03-0000-0000（代表） / 03-0000-0001（直通）' },
    ],
    [
      '（代）03-0000-0000（直）03-0000-0001',
      { tel: '03-0000-0000（代表） / 03-0000-0001（直通）' },
    ],
    ['電話（代表）：03-0000-0000', { tel: '03-0000-0000（代表）' }],
    // nobody knows this one, and it isn't a job title or a department
    ['TEL 03-0000-0000（休日担当）', { tel: '03-0000-0000' }, ['（休日担当）']],
    ['FAX 03-0000-0000（経理部）', { fax: '03-0000-0000' }, ['（経理部）']],
    ['本社 03-0000-0000 支店 06-0000-0000', { tel: '03-0000-0000（本社）' }, ['支店 06-0000-0000']],
    [
      '03-0000-0000（内線123）　直通 03-0000-0001',
      { tel: '03-0000-0000（内線123） / 03-0000-0001（直通）' },
    ],
    ['TEL 03-0000-0000 (代) FAX 03-0000-0001', { tel: '03-0000-0000 (代)', fax: '03-0000-0001' }],
    ['(携帯)090-0000-0000 (会社)03-0000-0000', { mobile: '090-0000-0000', tel: '03-0000-0000' }],
    [
      '直通ダイヤル：03-0000-0001 / 代表番号：03-0000-0000',
      { tel: '03-0000-0001（直通） / 03-0000-0000（代表）' },
    ],
    [
      'T +44 20 7946 0000 | D +44 20 7946 0001 | M +44 7700 900000',
      { tel: '+44 20 7946 0000 / +44 20 7946 0001 (Direct)', mobile: '+44 7700 900000' },
    ],
    [
      'Zentrale: +49 30 0000000, Durchwahl: +49 30 0000012',
      { tel: '+49 30 0000000 / +49 30 0000012 (Direct)' },
    ],
    [
      '总机：+86 21 0000 0000　直线：+86 21 0000 0001',
      { tel: '+86 21 0000 0000 / +86 21 0000 0001（直线）' },
    ],
    [
      '03-0000-0000（直通） 090-0000-0000（携帯）',
      { tel: '03-0000-0000（直通）', mobile: '090-0000-0000' },
    ],
  ])('%s', (line, reads, rest = []) => {
    const reading = readSignature(`佐藤 健一\n${line}\nk.sato@example.co.jp`);
    expect(reading.person).toEqual({ name: '佐藤 健一', mail: 'k.sato@example.co.jp', ...reads });
    expect(reading.rest.map(({ text }) => text)).toEqual(rest);
  });

  test.each(['', '   \n\n', '━━━━━━━━\n***\n--', '👋 🎉'])('nothing to read: %j', (text) => {
    expect(readSignature(text)).toEqual({ person: {}, at: {}, rest: [], asks: [], numbers: [] });
  });

  test('Windows line ends change nothing', () => {
    for (const { text, reads } of SIGNATURES)
      expect(readSignature(text.replace(/\n/g, '\r\n')).person).toEqual(reads);
  });

  // the page keeps this many characters at most, and reads them again with every letter typed
  test.each([
    'お世話になっております。みほんの佐藤 健一です TEL 03-0000-0000 ',
    ...[
      'a',
      'あ',
      '漢',
      '1',
      '1-',
      '0 ',
      '00 ',
      '() ',
      '(',
      '| ',
      'a.',
      'a@',
      'a, ',
      'Ab ',
      'アー',
    ],
    ...[
      '佐藤 ',
      '営業部 ',
      '株式会社 ',
      '東京都',
      'a1あ-／',
      'A1 B2 ',
      '〒',
      '-',
      '#',
      '\t',
      '1月 ',
    ],
  ])('the longest text is read in no time, even one of nothing but %j', (piece) => {
    const text = piece.repeat(LONGEST_TEXT / piece.length);
    const start = process.cpuUsage(); // not the clock, which also counts what else is running
    readSignature(text);
    // a third of that at most by itself; a pattern that goes back and forth takes many times as long
    expect(process.cpuUsage(start).user / 1000).toBeLessThan(1500);
  });
});

describe('sentences around and inside a signature', () => {
  const HANAKO = '株式会社みほん\n営業部\n山田 花子';
  const FACTS = 'TEL 03-0000-0000\nhanako@example.jp';
  const all = {
    ...{ company: '株式会社みほん', dept: '営業部', name: '山田 花子' },
    ...{ tel: '03-0000-0000', mail: 'hanako@example.jp' },
  };
  test.each<[what: string, text: string, reads: Person]>([
    ['a slogan below the name', `${HANAKO}\nお気軽にご相談ください！\n${FACTS}`, all],
    ['a slogan with space around it', `${HANAKO}\n\n新店舗ができました。\n\n${FACTS}`, all],
    [
      'two of them',
      `${HANAKO}\n毎週水曜日はお休みです\nご予約はお早めに\n移転しました\n${FACTS}`,
      all,
    ],
    [
      'opening hours between the numbers',
      `${HANAKO}\nhanako@example.jp\nhttps://example.jp\n10時から18時までです\nTEL 03-0000-0000`,
      { ...all, url: 'https://example.jp' },
    ],
    [
      'the person who gets the mail is not the one who sends it',
      `株式会社サンプル\n田中 太郎 様\nお世話になっております。\n${FACTS}`,
      { tel: all.tel, mail: all.mail },
    ],
    [
      'a mail without a name at its end',
      `田中 太郎\nお世話になっております。\n資料をお送りします。\nご確認ください。\n${FACTS}`,
      { tel: all.tel, mail: all.mail },
    ],
    [
      'the signature of somebody else below a short answer',
      `${HANAKO}\n${FACTS}\n\n了解です。\n\n田中 太郎\n携帯 090-0000-0000`,
      all,
    ],
    [
      'a label for names in front of something else',
      `${HANAKO}\n担当：法人のお客様\n${FACTS}`,
      all,
    ],
    ['a quoted mail', `${HANAKO}\n${FACTS}\n> 了解です\n携帯 090-0000-0000`, all],
  ])('%s', (_, text, reads) => {
    expect(readSignature(text).person).toEqual(reads);
  });
});

describe('nothing a person wrote disappears', () => {
  test.each(SIGNATURES)('$kind', ({ text }) => {
    expect(dropped(text, readSignature(text))).toEqual([]);
  });

  test('two thousand signatures shuffled from all these lines', () => {
    const lines = SIGNATURES.flatMap(({ text }) => text.split('\n')).filter((l) => l.trim());
    let seed = 1;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 2000; i++) {
      const text = Array.from({ length: 1 + random(9) }, () => lines[random(lines.length)]).join(
        '\n'
      );
      expect({ text, dropped: dropped(text, readSignature(text)) }).toEqual({ text, dropped: [] });
    }
  });

  test('a mark stands on the words it was read from', () => {
    for (const { text } of SIGNATURES) {
      const { person, at, rest } = readSignature(text);
      for (const piece of rest) expect(text.slice(...piece.at)).toBe(piece.text);
      const { mail, name = '' } = person;
      const said = (part: 'mail' | 'name') =>
        at[part]?.map((span) => clean(fold(text.slice(...span)))).join(' ');
      if (mail) expect(said('mail')).toBe(mail);
      if (name) expect(said('name')?.replace(/ /g, '')).toBe(name.replace(/ /g, ''));
    }
  });
});

describe('a text that is too long', () => {
  const signature = SIGNATURES[0].text;
  const letter = 'お世話になっております。先日のお打ち合わせの件でご連絡いたしました。\n'.repeat(
    90
  );

  test('the lines around the signature stay, whole', () => {
    for (const text of [letter + signature, signature + '\n' + letter]) {
      const short = shorten(text);
      expect(short.length).toBeLessThanOrEqual(LONGEST_TEXT);
      expect(short).toContain(signature);
      expect(text.split('\n')).toEqual(expect.arrayContaining(short.split('\n')));
      expect(readSignature(short).person).toEqual(SIGNATURES[0].reads);
    }
  });

  test('a short text stays as it is, and one endless line is cut', () => {
    expect(shorten(signature)).toBe(signature);
    expect(shorten('あ'.repeat(5000))).toBe('あ'.repeat(LONGEST_TEXT));
  });

  test('a whole archive of mails is done in a moment', () => {
    const start = process.cpuUsage();
    const short = shorten((letter + signature + '\n').repeat(300));
    expect(process.cpuUsage(start).user / 1000).toBeLessThan(500);
    expect(short).toContain(signature);
  });
});
