import { EXAMPLES } from '../examples';
import type { Way } from '../checks';
import { allMade, drawn, openPage, until, type Page } from './page';
import { asked, network } from './site';

const [SATO, HAYASHI] = EXAMPLES.map(({ text }) => text);

beforeEach(() => {
  sessionStorage.clear();
  asked.length = 0;
  delete network.fails;
});

const list = (page: Page) => page.checksOf(page.useTool.getState());
/** The checks of one kind, each with its buttons. */
const of = (page: Page, tone: string) =>
  list(page)
    .filter((check) => check.tone === tone)
    .map(({ text, ways }) => [text, ...(ways ?? []).map(({ label }) => label)].join(' | '));
/** What the line about print says, without the places where it may be broken. */
const print = (page: Page) => page.printOf(page.useTool.getState())?.replaceAll('\u200B', '');
const guesses = (page: Page) => page.guessesOf(page.useTool.getState());
/** What is asked right under the card. */
const next = (page: Page) => page.nextOn(page.useTool.getState());

/** Press a button beside a check, as the page does. */
function press(page: Page, label: string, from = list(page)) {
  const way = from.flatMap(({ ways = [] }) => ways).find((one: Way) => one.label === label);
  if (!way) throw new Error(`No button „${label}“`);
  const { act } = way;
  if (act.do === 'answer') page.answer(act.ask, act.option);
  else if (act.do === 'locate') page.locate(act.country);
  else if (act.do === 'respell') page.respell(act.part);
  else if (act.do === 'confirm') page.confirm(act.side, act.field);
  else if (act.do === 'write') page.rewrite(act.side, act.part, act.text);
  else if (act.do === 'style') page.chooseStyle(act.style);
  else if (act.do === 'leave-out') page.leaveOut(act.side, act.fields);
  else if (act.do === 'correct') page.select(act.field, act.side);
  else throw new Error(`Nobody presses ${act.do} here`);
}
const who = (page: Page) => page.useTool.getState().resolved.person;

async function pasted(text: string) {
  const page = await openPage();
  page.paste(text);
  await allMade(page);
  return page;
}

test('a card that is ready: nothing is asked, and the print shop’s numbers are there', async () => {
  const page = await pasted(SATO);
  expect(list(page)).toEqual([]);
  // that the reading is right nobody but the person can say
  expect(print(page)).toBe('91×55mm・塗り足し3mm・文字は7.5pt以上・切れない位置');
  page.toggleQr();
  await allMade(page);
  expect(print(page)).toMatch(/・切れない位置・QRコードは13mm$/);
});

test('letters are never said to be larger than they are', async () => {
  const page = await pasted(SATO);
  const state = page.useTool.getState();
  const smallest = (size: number) => {
    const cards = Object.entries(state.cards).map(([key, made]) => {
      const shapes = made!.card.shapes.map((s) => (s.kind === 'text' ? { ...s, size } : s));
      return [key, { ...made!, card: { ...made!.card, shapes } }];
    });
    return /文字は(.+?)以上/.exec(
      page.printOf({ ...state, cards: Object.fromEntries(cards) })!
    )![1];
  };
  expect([7.25, 7.3, 7.99, 8, 8.2].map(smallest)).toEqual([
    ...['7.2pt', '7.3pt', '7.9pt', '8pt', '8.2pt'],
  ]);
});

test('an upright card has its own size', async () => {
  const page = await pasted(SATO);
  page.chooseStyle('tate');
  await until(() => print(page)?.startsWith('55×91mm・'));
});

test('guesses are gone one by one as the person looks at them', async () => {
  const page = await pasted(SATO);
  const all = guesses(page);
  expect(all).toEqual(['dept', 'title', 'addr']);
  for (const [i, field] of all.entries()) {
    page.confirm('back', field);
    await allMade(page);
    expect(guesses(page)).toEqual(all.slice(i + 1));
  }
});

test('an answer counts at once, not only when the next card is there', async () => {
  const page = await pasted(SATO);
  const before = page.useTool.getState().cards;
  page.confirm('back', 'dept');
  page.confirm('back', 'title');
  expect(page.useTool.getState().cards).toBe(before);
  expect(guesses(page)).toEqual(['addr']);
  page.leaveOut('back', ['addr']);
  expect(guesses(page)).toEqual([]);
});

describe('the back is printed when it has something to say', () => {
  test.each([
    ['a name in English', SATO, 'both'],
    ['no name in English', '佐藤 健一\n03-0000-0000', 'front'],
    ['everything in English already', 'Ann Lee\nann@example.com', 'front'],
    ['nothing that says who it is', '株式会社みほん\n03-0000-0000', 'front'],
    [
      'a company in English, and nobody’s name',
      '株式会社みほん / Mihon Inc.\n03-0000-0000',
      'both',
    ],
  ])('%s', async (_, text, pages) => {
    const page = await openPage();
    page.paste(text);
    // it follows from the text: nobody has to wait for the back to know it
    expect(page.cardOf(page.useTool.getState(), 'back')).toBeUndefined();
    expect(page.pagesOf(page.useTool.getState())).toBe(pages);
    await allMade(page);
    expect(page.pagesOf(page.useTool.getState())).toBe(pages);
  });
});

describe('English that isn’t there yet', () => {
  const HANA = '合同会社すずめ\n志村 花\n東京都渋谷区神南0-0-0\n03-0000-0000';

  test('only the front: one word would bring the back, and it is said which', async () => {
    const page = await pasted(HANA);
    expect(of(page, 'ask')).toEqual([]);
    expect(of(page, 'tip')).toEqual(['英語のうら面もつけられます | よみを入れる']);
    press(page, 'よみを入れる');
    expect(page.useTool.getState()).toMatchObject({ side: 'back', line: 'name' });
    const [reading] = page.inputs();
    expect(reading).toEqual({ part: 'yomi', text: '' });
    page.beginLine();
    page.writeLine('yomi', 'しむら はな');
    await until(() => drawn(page, 'name', 'back')?.replace(' ', '') === 'HanaShimura');
    expect(page.pagesOf(page.useTool.getState())).toBe('both');
    expect(of(page, 'tip')).toEqual([]);
  });

  test('both sides: each line that is missing says why, and where to write', async () => {
    const page = await pasted(HANA);
    page.choosePages('both');
    const rows = list(page).filter(({ tone }) => tone === 'ask');
    expect(rows.map(({ text, detail, ways }) => [text, detail, ways![0].label])).toEqual([
      ['うらの会社がまだありません', '自動では英語にできません', '入れる'],
      ['うらの名前がまだありません', 'よみがあれば、英語にできます', '入れる'],
      ['うらの住所がまだありません', '郵便番号があれば、英語にできます', '入れる'],
    ]);
    // the empty place on the card has the same three, as buttons
    const { back } = page.cardsOf(page.useTool.getState());
    expect(page.gapsOn(page.useTool.getState(), back!)).toEqual([
      { field: 'company', text: '会社：英語を入れる' },
      { field: 'name', text: '名前：よみを入れると英語になります' },
      { field: 'addr', text: '住所：郵便番号を入れると英語になります' },
    ]);
  });

  test('a postcode brings the address, and the front has it too', async () => {
    const page = await pasted(HANA);
    page.select('addr', 'back');
    expect(page.inputs().map(({ part }) => part)).toEqual(['zip', 'addrEn']);
    page.beginLine();
    page.writeLine('zip', '150-0041');
    await until(() => drawn(page, 'addr', 'back')?.includes('Jinnan'));
    await until(() => drawn(page, 'addr')?.includes('150-0041'));
  });

  test('what was left out on purpose is not missing', async () => {
    const page = await pasted(HANA);
    page.choosePages('both');
    page.leaveOut('back', ['company', 'addr']);
    await allMade(page);
    expect(of(page, 'ask')).toEqual(['うらの名前がまだありません | 入れる']);
  });
});

describe('questions about the text', () => {
  const TWO = `株式会社みほん
営業部 小野寺 志保
携帯 090-0000-0001 onodera@example.jp
開発部 長谷川 太一
携帯 090-0000-0002 hasegawa@example.jp`;
  const OFFICES = `有限会社ひばり印刷所
小野寺 志保
【本社】〒530-0001 大阪府大阪市北区梅田0-0-0
TEL 06-0000-0000
【京都支店】〒604-8001 京都府京都市中京区上大阪町0-0-0
TEL 075-000-0000`;

  test('two people: one card, and none of the other one’s numbers', async () => {
    const page = await pasted(TWO);
    const question = 'どちらの名刺を作りますか？ | 小野寺 志保 | 長谷川 太一';
    expect(of(page, 'ask')).toEqual([question]);
    // the same is asked right under the card, and which one the card shows now
    expect(next(page)).toMatchObject({ text: 'どちらの名刺を作りますか？' });
    expect(next(page)!.ways!.map(({ isNow }) => !!isNow)).toEqual([true, false]);
    press(page, '長谷川 太一');
    expect(who(page)).toEqual({
      ...{ company: '株式会社みほん', dept: '開発部', name: '長谷川 太一' },
      ...{ mobile: '090-0000-0002', mail: 'hasegawa@example.jp' },
    });
    await allMade(page);
    expect(of(page, 'ask')).toEqual([]);
    // it can be changed later all the same
    const [ask] = page.useTool.getState().resolved.asks;
    page.answer(ask, '小野寺 志保');
    expect(who(page).mobile).toBe('090-0000-0001');
  });

  test('two offices: the address and its number go together', async () => {
    const page = await pasted(OFFICES);
    const [, , other] = of(page, 'ask')[0].split(' | ');
    expect(of(page, 'ask')[0]).toMatch(/^どちらの住所をのせますか？ \| 本社 〒530-0001/);
    press(page, other);
    expect(who(page)).toMatchObject({ zip: '604-8001', tel: '075-000-0000' });
    await allMade(page);
    expect(of(page, 'ask')).toEqual([]);
  });

  test('a name nothing speaks for: which piece, or none of them', async () => {
    const page = await pasted('こもれび\nあかり\n080-0000-0000');
    expect(of(page, 'ask')[0]).toBe('お名前はどれですか？ | こもれび | あかり | どれでもない');
    press(page, 'あかり');
    expect(who(page).name).toBe('あかり');
    // and then the other one
    await allMade(page);
    expect(of(page, 'ask')[0]).toMatch(/^「こもれび」は何ですか？ \| 会社・お店/);
  });

  test('a piece no list knows, beside the name', async () => {
    const page = await pasted('ほしぞら\n小野寺 志保\n080-0000-0000');
    expect(of(page, 'ask')).toEqual([
      '「ほしぞら」は何ですか？ | 会社・お店 | 肩書き | 部署 | のせない',
    ]);
    press(page, 'のせない');
    expect(who(page)).toEqual({ name: '小野寺 志保', mobile: '080-0000-0000' });
    expect(page.useTool.getState().resolved.rest.map(({ text }) => text)).toEqual(['ほしぞら']);
  });

  test('a number that says no country', async () => {
    const page = await pasted('Nora Lind\nHibari Studio\n(503) 555-0131\nnora@example.com');
    expect(of(page, 'ask')).toEqual(['どの国の電話番号ですか？ | アメリカ・カナダ（+1）']);
    expect(list(page).find(({ id }) => id === 'country')).toMatchObject({ isCountry: true });
    page.locate('DE');
    await allMade(page);
    expect(of(page, 'ask')).toEqual([]);
  });
});

describe('questions about a line', () => {
  test('are asked once for both sides, until they are answered', async () => {
    const page = await pasted(SATO.replace('150-0041', '150-0043'));
    const question =
      'この郵便番号は「東京都渋谷区道玄坂」の番号です。住所と合っていますか？ | これでOK | 直す';
    expect(of(page, 'ask')).toEqual([question]);
    page.confirm('front', 'addr');
    await allMade(page);
    expect(of(page, 'ask')).toEqual([]);
    // another code brings the question back
    page.select('addr');
    page.writeLine('zip', '150-0042');
    await until(() => of(page, 'ask').some((text) => text.startsWith('この郵便番号は')));
  });

  test.each([
    ['a digit too many', '佐藤 健一\nTEL 03-0000-00000', '「03-0000-00000」は電話番号として'],
    ['no area code', '佐藤 健一\nTEL 555-0000', '「555-0000」には市外局番か国番号が'],
  ])('%s', async (_, text, start) => {
    const page = await pasted(text);
    expect(of(page, 'ask')[0]).toContain(start);
    press(page, 'これでOK');
    await allMade(page);
    expect(of(page, 'ask')).toEqual([]);
  });

  test('where a family name ends matters to its seal, and to nothing else', async () => {
    const page = await pasted('氏名：久木留兎衣\n03-0000-0000');
    expect(of(page, 'ask')).toEqual([]);
    page.chooseStyle('in');
    await allMade(page);
    expect(of(page, 'ask')).toEqual(['名字はどこまでですか？ | 久 | 久木 | 久木留']);
    press(page, '久木留');
    expect(who(page).name).toBe('久木留 兎衣');
    await allMade(page);
    expect(of(page, 'ask')).toEqual([]);
  });

  test('what was changed on one side is asked about on the other', async () => {
    const page = await pasted(SATO);
    page.select('name');
    page.beginLine();
    page.writeLine('name', '佐藤 健二');
    page.select(null);
    await allMade(page);
    const question = 'おもての名前を変えました。うらは「Kenichi Sato」のままでいいですか？';
    expect(of(page, 'ask')[0]).toBe(`${question} | これでOK | 直す`);
    // it is asked right where somebody is, and not only on the side it is about
    expect(page.useTool.getState().side).toBe('front');
    expect(next(page)!.text).toBe(question);
    press(page, 'これでOK');
    expect(page.texts()).not.toContain(question);
  });
});

describe('what is in the way', () => {
  const LONG = `株式会社インターナショナル・コミュニケーションズ・ホールディングス
経営企画本部 グローバル戦略室 室長
長谷川 真由美（はせがわ まゆみ）
〒150-0041 東京都渋谷区神南0-0-0 インターナショナルビルディング渋谷 12階
TEL 03-0000-0000 / FAX 03-0000-0001 / 携帯 090-0000-0000
mayumi.hasegawa@international-communications.example.co.jp
https://www.international-communications.example.co.jp`;

  test('too much text: leaving out what is offered makes it fit', async () => {
    const page = await pasted(`${LONG}\nInstagram @mihon`);
    page.chooseStyle('men');
    await allMade(page);
    const [stop] = of(page, 'stop');
    expect(stop).toMatch(/が入りきりません/);
    // then nothing is said to be fine
    expect(print(page)).toBeUndefined();
    press(page, stop.split(' | ').find((label) => label.endsWith('をのせない'))!);
    await allMade(page);
    expect(of(page, 'stop')).toEqual([]);
  });

  test('another shape comes first when the mail address would have to go', async () => {
    const page = await pasted(LONG);
    page.chooseStyle('tate');
    await allMade(page);
    const [stop] = list(page).filter(({ tone }) => tone === 'stop');
    expect(stop.ways!.map(({ label }) => label)).toEqual(['「余白」にする', 'メールをのせない']);
    press(page, '「余白」にする');
    await allMade(page);
    expect(of(page, 'stop')).toEqual([]);
  });

  test('a name that is too long is never offered to be left out', async () => {
    const page = await pasted(HAYASHI);
    page.select('name');
    page.writeLine('name', `${'寿限無'.repeat(20)} 太郎`);
    await until(() => of(page, 'stop').length);
    expect(of(page, 'stop')[0]).toMatch(/^名前が入りきりません \| 短くする/);
  });

  test('letters no typeface has are named, with a code when nobody can see them', async () => {
    const page = await pasted(`${HAYASHI}\nTEL 03-0000-0000`);
    page.select('company');
    page.writeLine('company', 'みほん\u{E000}ภ社');
    await until(() => of(page, 'stop').length);
    expect(of(page, 'stop')).toEqual([
      '会社の「ภ」「U+E000」は、ここにある書体では印刷できません | 直す | のせない',
    ]);
  });

  test('a kanji that only another style can print leads to that style', async () => {
    const page = await pasted('渡邉\u{E0102} 健\n03-0000-0000');
    expect(of(page, 'stop')).toEqual([
      '名前の「邉\u{E0102}」は、「余白」の書体では印刷できません | 「縦書き」にする | 直す',
    ]);
    press(page, '「縦書き」にする');
    await allMade(page);
    expect(of(page, 'stop')).toEqual([]);
  });

  test('a name in letters nobody here can print: its reading or its spelling can be', async () => {
    const page = await pasted('สมชาย ใจดี (Somchai Jaidee)\nHibari Studio\n03-0000-0000');
    const [stop, ...more] = of(page, 'stop');
    expect(stop).toMatch(
      /^名前の「.*は、ここにある書体では印刷できません \| 「Somchai Jaidee」にする \| 直す$/
    );
    expect(more).toEqual([]);
    press(page, '「Somchai Jaidee」にする');
    await allMade(page);
    expect(drawn(page, 'name')?.replace(' ', '')).toBe('SomchaiJaidee');
    expect(of(page, 'stop')).toEqual([]);
  });

  test('a card without any line', async () => {
    const page = await pasted('佐藤 健一');
    page.leaveOut('front', ['name']);
    await until(() => of(page, 'stop').length);
    expect(of(page, 'stop')).toEqual(['名刺にのせる行がありません | 名前を入れる']);
    // right under the card that is no fault: somebody may have only just begun
    expect(next(page)).toBeUndefined();
  });

  test('without a network nothing is said about the card but that', async () => {
    const page = await openPage();
    network.fails = () => true;
    page.paste(SATO);
    await until(() => page.useTool.getState().trouble);
    expect(list(page).map(({ tone, text }) => [tone, text])).toEqual([
      ['stop', 'インターネットにつながりません。まだ確かめられません'],
    ]);
  });
});
