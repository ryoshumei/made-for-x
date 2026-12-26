import { EXAMPLES } from '../examples';
import { allMade, drawn, openEarly, openPage, until } from './page';
import { asked, network } from './site';

const SATO = EXAMPLES[0].text;
const HAYASHI = EXAMPLES[1].text;

beforeEach(() => {
  sessionStorage.clear();
  asked.length = 0;
  delete network.fails;
  delete network.wait;
});

describe('the order of work', () => {
  test('the card on show comes first, then the other side, then the small pictures', async () => {
    const page = await openPage();
    const order: string[] = [];
    page.useTool.subscribe(({ cards }) => {
      for (const key of Object.keys(cards)) if (!order.includes(key)) order.push(key);
    });
    page.paste(SATO);
    await allMade(page);
    await until(() => order.length === 7);
    expect(order.slice(0, 2)).toEqual(['yohaku/front', 'yohaku/back']);
    expect(order.slice(2).sort()).toEqual(
      ['tate', 'dai', 'men', 'in', 'kado'].map((id) => `${id}/front`).sort()
    );
  });

  test('an older card never takes the place of a newer one', async () => {
    const page = await openPage();
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    // the first text needs a slice that takes forever
    network.wait = (path) => (/\/zen-500\/(?!0\.)\d+\.json/.test(path) ? held : Promise.resolve());
    page.paste('髙橋 翔\n03-0000-0000');
    await until(() => asked.some((path) => /zen-500/.test(path)));
    delete network.wait;
    page.write('Ann Lee\n03-0000-0000');
    await until(() => drawn(page, 'name') === 'AnnLee' || drawn(page, 'name') === 'Ann Lee');
    release();
    await new Promise((done) => setTimeout(done, 100));
    expect(drawn(page, 'name')?.replace(' ', '')).toBe('AnnLee');
    for (const made of Object.values(page.useTool.getState().cards))
      expect(page.isFresh(made)).toBe(true);
  });

  test('the letters don’t wait for the list of postcodes', async () => {
    const page = await openPage();
    page.begin();
    await until(() => asked.length === 19);
    asked.length = 0;
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    network.wait = (path) => (path.startsWith('/card-postal/') ? held : Promise.resolve());
    page.paste(SATO);
    await until(() => asked.some((path) => path.startsWith('/card-fonts/')));
    release();
    await allMade(page);
    expect(drawn(page, 'addr', 'back')).toContain('Jinnan');
  });

  test('kana on their way to kanji make no cards', async () => {
    const page = await openPage();
    page.paste(HAYASHI);
    await allMade(page);
    const before = page.useTool.getState().cards;
    page.compose(true);
    page.write(`${HAYASHI}\nかいしゃ`);
    await new Promise((done) => setTimeout(done, 50));
    expect(page.useTool.getState().cards).toBe(before);
    page.write(`株式会社みほん\n${HAYASHI}`);
    page.compose(false);
    await until(() => drawn(page, 'company') === '株式会社みほん');
    await allMade(page);
  });
});

test('a card that is on its way when the text goes never comes', async () => {
  const page = await openPage();
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  network.wait = () => held;
  page.paste('髙橋 翔\n03-0000-0000');
  await until(() => asked.length);
  page.clear();
  release();
  await new Promise((done) => setTimeout(done, 100));
  expect(page.useTool.getState()).toMatchObject({ cards: {}, shown: undefined, missing: [] });
  // nor does its trouble
  network.fails = () => true;
  page.paste('鯨 太郎\n03-0000-0000');
  page.clear();
  await new Promise((done) => setTimeout(done, 50));
  expect(page.useTool.getState().trouble).toBeUndefined();
});

describe('what goes over the network', () => {
  test('slices of this site’s own fonts and three digits of the postcode, nothing else', async () => {
    const page = await openPage();
    page.begin();
    await until(() => asked.length === 19);
    // nobody has typed anything yet, so this says nothing
    expect(asked[0]).toBe('/card-fonts/index.json');
    asked.length = 0;
    page.paste(SATO);
    await allMade(page);
    const [fonts, others] = [
      /^\/card-fonts\/[0-9a-f]{10}\/[a-z]+(?:-[a-z]+)?-\d00\/\d+\.json$/,
      [],
    ];
    expect(asked.filter((path) => !fonts.test(path))).toEqual(['/card-postal/150.json', ...others]);
  });

  test('without a network the text stays, and one more try is enough', async () => {
    const page = await openPage();
    network.fails = () => true;
    page.paste(SATO);
    await until(() => page.useTool.getState().trouble === 'offline');
    expect(page.useTool.getState().draft.text).toBe(SATO);
    expect(page.cardOf(page.useTool.getState(), 'front')).toBeUndefined();
    delete network.fails;
    page.retry();
    await allMade(page);
    expect(page.useTool.getState()).toMatchObject({ trouble: undefined, missing: [] });
  });

  test('after an update of the site the old slices are gone, which is another story', async () => {
    const page = await openPage();
    page.begin();
    await until(() => asked.length === 19);
    const { fetch } = globalThis;
    globalThis.fetch = (async () => ({ ok: false, status: 404 })) as unknown as typeof fetch;
    page.paste('鯨 太郎\n03-0000-0000');
    await until(() => page.useTool.getState().trouble);
    expect(page.useTool.getState().trouble).toBe('gone');
    globalThis.fetch = fetch;
  });

  test('no list of postcodes: the card is made, and the missing address can be tried again', async () => {
    const page = await openPage();
    network.fails = (path) => path.startsWith('/card-postal/');
    page.paste(SATO);
    await allMade(page);
    expect(page.texts()).toContain('うらの住所の英語を読み込めませんでした');
    delete network.fails;
    page.retry();
    await until(() => drawn(page, 'addr', 'back')?.includes('Jinnan'));
    await allMade(page);
    expect(page.texts()).not.toContain('うらの住所の英語を読み込めませんでした');
  });
});

describe('the reader comes after the page', () => {
  const READER = '@/lib/business-card/draft';
  /** The script that reads can't be loaded, until the returned function is called. */
  const without = () => {
    jest.doMock(READER, () => {
      throw new Error('Loading chunk failed');
    });
    return () => jest.dontMock(READER);
  };

  test('a text that was there first is kept, and read when it comes', async () => {
    const page = openEarly();
    page.begin();
    page.paste(SATO);
    const early = page.useTool.getState();
    expect(page.isEmpty(early)).toBe(false);
    expect(early).toMatchObject({ draft: { text: SATO }, resolved: { person: {} }, cards: {} });
    expect(early.unread).not.toBeNull();
    await page.bringReader();
    expect(page.useTool.getState()).toMatchObject({
      unread: null,
      resolved: { person: { name: '佐藤 健一', mobile: '090-0000-0000' } },
    });
    await allMade(page);
  });

  test('so are the corrections from before a reload, also when somebody types meanwhile', async () => {
    const first = await openPage();
    first.paste(SATO);
    first.select('mobile');
    first.beginLine();
    first.writeLine('mobile', '080-0000-0001');
    const second = openEarly();
    second.begin();
    second.write(`${SATO}\nFAX 03-0000-0009`);
    await second.bringReader();
    expect(second.useTool.getState().resolved.person).toMatchObject({
      ...{ mobile: '080-0000-0001', fax: '03-0000-0009' },
    });
  });

  test('cleared before it came: there is nothing to read', async () => {
    const page = openEarly();
    page.paste(SATO);
    page.clear();
    await page.bringReader();
    expect(page.isEmpty(page.useTool.getState())).toBe(true);
    page.undo();
    expect(page.useTool.getState().resolved.person.name).toBe('佐藤 健一');
  });

  test.each([
    ['no network', () => true, 'offline'],
    ['a newer version of the site', () => false, 'gone'],
  ])('it can’t be loaded: %s', async (_, fails, why) => {
    const back = without();
    const page = openEarly();
    page.begin();
    await page.bringReader();
    // nobody waits for it yet
    expect(page.useTool.getState().trouble).toBeUndefined();
    network.fails = fails;
    page.paste(SATO);
    await until(() => page.useTool.getState().trouble === why);
    expect(page.useTool.getState().draft.text).toBe(SATO);
    delete network.fails;
    back();
    page.retry();
    await allMade(page);
    expect(drawn(page, 'name')?.replace(' ', '')).toBe('佐藤健一');
    expect(page.useTool.getState()).toMatchObject({ trouble: undefined, missing: [] });
  });

  test('a script that failed once stays away until there is a new page: the text is kept for it', async () => {
    const back = without();
    const reload = jest.fn();
    jest.doMock('../reload', () => ({ reload }));
    const page = openEarly();
    page.begin();
    network.fails = () => true;
    page.paste(SATO);
    await until(() => page.useTool.getState().trouble === 'offline');
    // still no network: it is said again, and the page stays
    page.retry();
    await until(() => page.useTool.getState().trouble === 'offline');
    expect(reload).not.toHaveBeenCalled();
    delete network.fails;
    page.retry();
    await until(() => reload.mock.calls.length);
    jest.dontMock('../reload');
    back();
    const next = await openPage();
    next.begin();
    await until(() => drawn(next, 'mobile') === '090-0000-0000');
  });
});

describe('over a reload', () => {
  test('text, corrections and choices are there again', async () => {
    const first = await openPage();
    first.begin();
    first.paste(SATO);
    first.select('mobile');
    first.beginLine();
    first.writeLine('mobile', '080-0000-0001');
    first.leaveOut('back', ['url']);
    first.chooseStyle('men');
    first.chooseInk('ai');
    first.toggleQr();
    const { draft, style, ink, qr } = first.useTool.getState();

    const second = await openPage();
    expect(second.isEmpty(second.useTool.getState())).toBe(true); // as the server sent it
    second.begin();
    expect(second.useTool.getState()).toMatchObject({ draft, style, ink, qr });
    await until(() => drawn(second, 'mobile') === '080-0000-0001');
  });

  test('nothing is kept once the text is cleared', async () => {
    const page = await openPage();
    page.paste(SATO);
    expect(sessionStorage).toHaveLength(1);
    page.clear();
    expect(sessionStorage).toHaveLength(0);
    expect(localStorage).toHaveLength(0);
    page.undo();
    expect(page.useTool.getState().draft.text).toBe(SATO);
  });

  test('what somebody pasted before the page was ready counts more than what was kept', async () => {
    const own = '東 花子\n080-0000-0000';
    (await openPage()).paste(own);
    const second = await openPage();
    second.begin(HAYASHI);
    expect(second.useTool.getState().draft.text).toBe(HAYASHI);
    second.undo();
    expect(second.useTool.getState().draft.text).toBe(own);
  });

  test('a tab that keeps nothing, or keeps nonsense, is no reason to fail', async () => {
    sessionStorage.setItem('business-card', '{"draft":{"text":5}}');
    const page = await openPage();
    page.begin();
    expect(page.isEmpty(page.useTool.getState())).toBe(true);
    const refuse = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('no', 'QuotaExceededError');
    });
    page.paste(SATO);
    expect(page.useTool.getState().draft.text).toBe(SATO);
    expect(page.survivesReload()).toBe(false);
    refuse.mockRestore();
  });
});

describe('the text', () => {
  test('a whole mail is cut to its signature, and the page says so', async () => {
    const page = await openPage();
    const mail = `${'お世話になっております。\n'.repeat(400)}\n${SATO}`;
    page.paste(mail.replace(/\n/g, '\r\n'));
    const { draft, news, resolved } = page.useTool.getState();
    expect(news).toBe('cut');
    expect(draft.text.length).toBeLessThanOrEqual(2000);
    expect(draft.text).not.toContain('\r');
    expect(resolved.person).toMatchObject({ name: '佐藤 健一', mobile: '090-0000-0000' });
    page.write(`${draft.text}`);
    expect(page.useTool.getState().news).toBeNull();
  });

  test('an example gives way without a trace; what a person had can come back', async () => {
    const page = await openPage();
    page.paste(SATO);
    page.paste(HAYASHI);
    expect(page.useTool.getState().previous).toBeNull();
    page.write(`${HAYASHI}\n03-0000-0000`);
    page.paste(SATO);
    page.undo();
    expect(page.useTool.getState().draft.text).toBe(`${HAYASHI}\n03-0000-0000`);
  });

  test('a shape for Japanese is left when the text has none', async () => {
    const page = await openPage();
    page.paste(SATO);
    page.chooseStyle('tate');
    page.paste('Ann Lee\nann@example.com');
    expect(page.useTool.getState().style).toBe('yohaku');
  });
});

describe('one line', () => {
  test('typing starts from how things were, and can be taken back', async () => {
    const page = await openPage();
    page.paste(SATO);
    const { draft } = page.useTool.getState();
    page.select('tel');
    expect(page.inputs()).toEqual([{ part: 'tel', text: '03-0000-0000' }]);
    page.beginLine();
    for (const text of ['03-0000-000', '03-0000-0009']) page.writeLine('tel', text);
    expect(page.useTool.getState().resolved.person.tel).toBe('03-0000-0009');
    page.revertLine();
    expect(page.useTool.getState()).toMatchObject({ draft, line: null });
  });

  test('choosing a line that was left out brings it back', async () => {
    const page = await openPage();
    page.paste(SATO);
    page.leaveOut('front', ['mobile', 'url']);
    expect(page.useTool.getState().draft.hidden.front).toEqual(['mobile', 'url']);
    page.select('url');
    expect(page.useTool.getState().draft.hidden.front).toEqual(['mobile']);
    page.bringBack('front', 'mobile');
    expect(page.useTool.getState().draft.hidden.front).toEqual([]);
  });

  test('without any text, a line typed by hand begins a card', async () => {
    const page = await openPage();
    page.select('name');
    page.writeLine('name', '林 さくら');
    await until(() => drawn(page, 'name')?.replace(' ', '') === '林さくら');
    page.writeLine('name', '');
    expect(page.isEmpty(page.useTool.getState())).toBe(true);
  });
});
