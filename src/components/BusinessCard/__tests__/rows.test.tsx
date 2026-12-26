/**
 * The list of step 3 against the finished cards themselves: whoever reads it has
 * read the card. And whatever the page asks stands in one place of it.
 */
import { FIELDS, type Card, type Side } from '@/lib/business-card';
import { MARKED } from '@/lib/business-card/__tests__/marked';
import { SIGNATURES } from '@/lib/business-card/__tests__/signatures';
import { EXAMPLES } from '../examples';
import type { Cell, Proof } from '../rows';
import { allMade, openPage, until, type Page } from './page';
import { asked, network } from './site';

const [SATO, HAYASHI, CHEN] = EXAMPLES.map(({ text }) => text);
const SIDES: Side[] = ['front', 'back'];

beforeEach(() => {
  sessionStorage.clear();
  asked.length = 0;
  delete network.fails;
});

const now = (page: Page) => page.useTool.getState();
const listOf = (page: Page): Proof => page.proofOf(now(page))!;
/** 会社 | 株式会社みほん | Mihon Inc., and メール | mail@example.jp | = mail@example.jp */
const said = (cell?: Cell) => {
  if (!cell) return '';
  return 'text' in cell ? (cell.is === 'same' ? `= ${cell.text}` : cell.text) : `(${cell.is})`;
};
const rows = (page: Page) =>
  listOf(page).rows.map(({ name, front, back }) => [name, said(front), said(back)].join(' | '));
const rowOf = (page: Page, at: string) => listOf(page).rows.find((row) => row.at === at);

async function pasted(text: string) {
  const page = await openPage();
  page.paste(text);
  await allMade(page);
  return page;
}

describe('it says what is drawn on the cards, letter by letter, and nothing else', () => {
  let page: Page;
  beforeAll(async () => (page = await openPage()));

  /** Read off the outlines that are printed, line by line. A label is not the person's. */
  const drawnOn = (card: Card, field: string): string =>
    card.shapes
      .filter((s) => (s.kind === 'seal' ? field === 'seal' : s.field === field && !s.isLabel))
      .flatMap((s) => (s.kind === 'text' || s.kind === 'seal' ? (s.letters ?? []) : []))
      .join('');
  const solid = (text: string) => text.replace(/\s/g, '');

  const everybody = [...EXAMPLES.map(({ name, text }) => ({ kind: name, text }))];
  test.each([...everybody, ...SIGNATURES, ...MARKED])('$kind', async ({ text }) => {
    page.paste(text);
    page.choosePages('both');
    page.chooseStyle('in'); // the one with a seal
    await until(() => SIDES.every((side) => page.isFresh(page.cardOf(now(page), side))));
    const cards = page.cardsOf(now(page));
    const { top, rows: list, restChecks } = listOf(page);

    /** Letters nobody can print are in the list, and what stops the file says so. The seal has them from the name. */
    const printable = (text: string, { problems }: Card, field: string): string => {
      const lost = problems.flatMap((one) =>
        one.kind === 'missing' &&
        (one.field === field || (field === 'seal' && one.field === 'name'))
          ? one.chars
          : []
      );
      return lost.reduce((rest, char) => rest.replaceAll(char, ''), solid(text));
    };
    for (const field of FIELDS) {
      const row = list.find(({ at }) => at === field);
      const [front, back] = [row?.front, row?.back].map((cell) =>
        cell && 'text' in cell ? cell.text : ''
      );
      // the comma between a title and its department is ours
      const [a, b] = SIDES.map((side) => {
        const letters = drawnOn(cards[side]!, field);
        return field === 'title' && drawnOn(cards[side]!, 'dept')
          ? letters.replace(/,$/, '')
          : letters;
      });
      expect([
        field,
        printable(front, cards.front!, field),
        printable(back, cards.back!, field),
      ]).toEqual([field, a, b]);
    }

    // everything that is asked or in the way stands in one place, and a gap where the line would be
    const inRows = list.flatMap(({ checks }) => checks);
    const checks = page.checksOf(now(page));
    const placed = [...top, ...inRows, ...restChecks];
    expect(placed.map(({ id }) => id).sort()).toEqual(
      checks
        .filter(({ at, isGap }) => at !== 'end' && !isGap)
        .map(({ id }) => id)
        .sort()
    );
    const gaps = SIDES.flatMap((side) => list.filter((row) => row[side]?.is === 'missing'));
    expect(gaps.map(({ at }) => at)).toEqual(
      checks.filter(({ isGap }) => isGap).map(({ at }) => at)
    );
  });
});

describe('one row for each line', () => {
  test('both languages beside each other, and where they say the same', async () => {
    const page = await pasted(SATO);
    expect(rows(page)).toEqual([
      '会社 | 株式会社みほん | Mihon Inc.',
      '部署 | 営業部 | Sales Department',
      '肩書き | 課長 | Manager',
      '名前 | 佐藤 健一 | Kenichi Sato',
      '住所 | 〒150-0041 東京都渋谷区神南0-0-0 3F | 3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
      '電話 | 03-0000-0000 | +81 3-0000-0000',
      '携帯 | 090-0000-0000 | +81 90-0000-0000',
      'メール | k.sato@example.co.jp | = k.sato@example.co.jp',
      'サイト | example.co.jp | = example.co.jp',
    ]);
    expect(listOf(page).hasGuess).toBe(true);
    const isGuess = ({ back }: Proof['rows'][number]) => back?.is === 'said' && !!back.isGuess;
    expect(
      listOf(page)
        .rows.filter(isGuess)
        .map(({ name }) => name)
    ).toEqual(['部署', '肩書き', '住所']);
  });

  test('only the front: it has no second column, and no guess', async () => {
    const page = await pasted(SATO);
    page.choosePages('front');
    expect(rows(page).slice(0, 2)).toEqual(['会社 | 株式会社みほん | ', '部署 | 営業部 | ']);
    expect(listOf(page)).toMatchObject({ hasBack: false, hasGuess: false });
  });

  test('a reading is on the front, and the English name says it itself', async () => {
    const page = await pasted(CHEN);
    expect(rows(page)).toContain('よみ | チェン・メイリン | (nothing)');
  });

  test('the seal has a row in the shape that has one', async () => {
    const page = await pasted(HAYASHI);
    expect(rowOf(page, 'seal')).toBeUndefined();
    page.chooseStyle('in');
    await allMade(page);
    expect(rows(page)).toContain('印 | 林 | = 林');
  });

  test('what was left out keeps its place on that side, and what isn’t there says so', async () => {
    const page = await pasted('合同会社すずめ\n志村 花\n03-0000-0000');
    page.choosePages('both');
    page.leaveOut('front', ['tel']);
    await allMade(page);
    expect(rows(page)).toEqual([
      '会社 | 合同会社すずめ | (missing)',
      '名前 | 志村 花 | (missing)',
      '電話 | (hidden) | +81 3-0000-0000',
    ]);
    page.leaveOut('back', ['tel', 'company']);
    await allMade(page);
    expect(rows(page)).toEqual([
      '会社 | 合同会社すずめ | (hidden)',
      '名前 | 志村 花 | (missing)',
      '電話 | (hidden) | (hidden)',
    ]);
  });

  test('nothing is listed before both sides are there', async () => {
    const page = await openPage();
    page.paste(SATO);
    expect(page.proofOf(now(page))).toBeUndefined();
    await allMade(page);
    expect(listOf(page).rows).toHaveLength(9);
  });
});

describe('a card that names nobody', () => {
  const SHOP = '喫茶みほん\n東京都渋谷区神南0-0-0\n03-0000-0000';
  const stops = (page: Page) => page.checksOf(now(page)).filter(({ tone }) => tone === 'stop');

  test.each(['both', 'front'] as const)('says so where the name would be: %s', async (pages) => {
    const page = await pasted(SHOP);
    page.choosePages(pages);
    await allMade(page);
    expect(listOf(page).rows.map(({ name, front }) => [name, said(front)])).toEqual([
      ['会社', '喫茶みほん'],
      ['名前', '(missing)'],
      ['住所', '東京都渋谷区神南0-0-0'],
      ['電話', '03-0000-0000'],
    ]);
    // a remark, and nothing that is in the way of the file
    expect(stops(page)).toEqual([]);
    expect(page.printOf(now(page))).toMatch(/^91×55mm/);
    page.rewrite('front', 'name', '川瀬');
    await allMade(page);
    expect(said(rowOf(page, 'name')?.front)).toBe('川瀬');
    expect(page.texts()).not.toContain('名前がまだありません');
  });

  test('but not when somebody wanted it so', async () => {
    const page = await pasted(SATO);
    page.leaveOut('front', ['name']);
    await allMade(page);
    expect(said(rowOf(page, 'name')?.front)).toBe('(hidden)');
    expect(page.texts()).not.toContain('名前がまだありません');
  });

  test('nor beside the sentence that there is nothing on it at all', async () => {
    const page = await pasted('03-0000-0000');
    page.leaveOut('front', ['tel']);
    page.choosePages('front');
    await until(() => stops(page).length);
    expect(page.texts()).toEqual(['名刺にのせる行がありません']);
    expect(rows(page)).toEqual(['名前 | (nothing) | ', '電話 | (hidden) | ']);
  });
});

describe('the code has a row that says in words what it holds', () => {
  test('a site', async () => {
    const page = await pasted(SATO);
    expect(rowOf(page, 'qr')).toBeUndefined();
    page.toggleQr();
    await allMade(page);
    expect(rows(page)).toContain('QRコード | サイト：example.co.jp | = サイト：example.co.jp');
  });

  test('a contact, with the number as a phone dials it', async () => {
    const page = await pasted('佐藤 健一 (Kenichi Sato)\n03-0000-0000 内線12\nsato@example.jp');
    page.toggleQr();
    await allMade(page);
    const facts = '+81 3-0000-0000（内線12）、sato@example.jp';
    expect(rows(page)).toContain(
      `QRコード | 連絡先：佐藤 健一、${facts} | 連絡先：Kenichi Sato、${facts}`
    );
  });

  test('signs that have a meaning in the code are read back', async () => {
    const { codeInWords } = await openPage();
    expect(codeInWords('MECARD:N:Bell\\; Nora\\\\;EMAIL:n\\:b@example.com;;')).toBe(
      '連絡先：Bell; Nora\\、n:b@example.com'
    );
  });
});

describe('what is asked stands in the row it is about', () => {
  const at = (page: Page, place: string) => rowOf(page, place)?.checks.map(({ text }) => text);

  test('who or where: above all of them', async () => {
    const page = await pasted(
      '小野寺 志保\n090-0000-0001\nshiho@example.jp\n\n長谷川 太一\n090-0000-0002\ntaichi@example.jp'
    );
    expect(listOf(page).top.map(({ text }) => text)).toEqual(['どちらの名刺を作りますか？']);
    // what is about the other person is in the question, and not in the list of what is left out
    expect(listOf(page).rest).toEqual([]);
  });

  test('a piece nobody knows: in the line it stands in now, or with what is on none', async () => {
    const page = await pasted('ほしぞら\n小野寺 志保\n080-0000-0000');
    const question = '「ほしぞら」は何ですか？';
    expect(at(page, 'company')).toEqual([question]);
    const [ask] = now(page).resolved.asks;
    page.answer(ask, 'none');
    await allMade(page);
    expect(listOf(page)).toMatchObject({ rest: [{ text: 'ほしぞら' }], restChecks: [] });
  });

  test('a number without a country: at the first one', async () => {
    const page = await pasted('Nora Lind\nHibari Studio\n(503) 555-0131\nnora@example.com');
    expect(at(page, 'tel')).toEqual(['どの国の電話番号ですか？']);
  });

  test('a building the English leaves out, on a back that is printed by itself', async () => {
    const page = await pasted(
      `株式会社みほん\n佐藤 健一 (Kenichi Sato)\n〒150-0041 東京都渋谷区神南0-0-0 鶴亀屋敷\nsato@example.jp`
    );
    expect(at(page, 'addr')).toEqual(['うらの英語に、建物の名前（鶴亀屋敷）がありません。']);
    page.confirm('back', 'addr');
    await allMade(page);
    expect(at(page, 'addr')).toEqual([]);
  });

  test('Japanese letters in a line of the English side', async () => {
    const page = await pasted(SATO);
    page.select('company', 'back');
    page.beginLine();
    page.writeLine('companyEn', '株式会社みほん');
    page.select(null);
    await allMade(page);
    expect(at(page, 'company')).toEqual(['うらの会社が日本語のままです。']);
    const [{ ways }] = rowOf(page, 'company')!.checks;
    expect(ways!.map(({ label }) => label)).toEqual(['直す', 'このままでいい']);
    page.confirm('back', 'company');
    await allMade(page);
    expect(at(page, 'company')).toEqual([]);
  });

  test('without a network there is no list, and it is said below', async () => {
    const page = await openPage();
    network.fails = () => true;
    page.paste(SATO);
    await until(() => now(page).trouble);
    expect(page.proofOf(now(page))).toBeUndefined();
    expect(page.checksOf(now(page)).map(({ at: place }) => place)).toEqual(['end']);
  });
});
