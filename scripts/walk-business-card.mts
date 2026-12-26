/**
 * Somebody makes a business card, in real browsers: paste, answer, correct,
 * choose, download, and everything that can go wrong on the way. The files
 * that come out go through the same print check as the ones in the tests.
 *
 * It needs Playwright with its browsers, which the site itself doesn't:
 *
 *   npm i --no-save playwright && npx playwright install
 *   npm run build && npm start &
 *   npm run walk:business-card                                everything, some minutes
 *   npm run walk:business-card -- webkit 390                  one browser, one width
 *
 * SITE is the address to look at, PLAYWRIGHT the folder it is installed in if
 * that is not here. Leaves pictures and files in out/business-card/walk/.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { SAYS, type Says } from '../src/lib/business-card/__tests__/people';
import { check, type Wanted } from '../src/lib/business-card/__tests__/print/check';
import type { Side } from '../src/lib/business-card';
import type { Browser, BrowserContext, Locator, Page, Request } from 'playwright';

const SITE = process.env.SITE ?? 'http://localhost:3000';
const out = 'out/business-card/walk';
mkdirSync(out, { recursive: true });
const load = createRequire(join(process.env.PLAYWRIGHT ?? process.cwd(), 'package.json'));
const engines = load('playwright') as typeof import('playwright');

const NAMES = ['chromium', 'webkit', 'firefox'] as const;
type Name = (typeof NAMES)[number];
const HEIGHTS: Record<number, number> = {
  320: 568,
  390: 844,
  768: 1024,
  1024: 640,
  1200: 900,
  1440: 900,
};
/** Not everything that belongs together has room there at the same time. */
const isTiny = (width: number) => HEIGHTS[width] < 600;
/** From here on the list of step 3 has a column for each side. */
const isWide = (width: number) => width >= 1024;
/** What every box in that list has of its own, above it and below it, in px. */
const OWN = 6;
const asked = process.argv.slice(2);
const names = NAMES.filter((n) => asked.includes(n) || !asked.some((a) => /[a-z]/.test(a)));
const widths = Object.keys(HEIGHTS)
  .map(Number)
  .filter((w) => asked.includes(String(w)) || !asked.some((a) => /^\d+$/.test(a)));

const SATO = `────────────────
株式会社みほん / Mihon Inc.
営業部 課長
佐藤 健一 (Kenichi Sato)
〒150-0041 東京都渋谷区神南0-0-0 3F
TEL 03-0000-0000 / 携帯 090-0000-0000
k.sato@example.co.jp
https://example.co.jp
────────────────`;
/** More than fits on any side of an upright card. */
const FULL = `株式会社インターナショナル・コミュニケーションズ・ホールディングス
経営企画本部 グローバル戦略室 室長
長谷川 真由美（はせがわ まゆみ）
〒150-0041 東京都渋谷区神南0-0-0 インターナショナルビルディング渋谷 12階
TEL 03-0000-0000 FAX 03-0000-0001 携帯 090-0000-0000
mayumi.hasegawa@international-communications.example.co.jp
https://www.international-communications.example.co.jp`;
const RARE = `株式会社みほん\n課長\n𠮷田 濵 (Hama Yoshida)\nmail@example.co.jp`;
/** Somebody answers a mail, and leaves the other one's signature below. */
const TWO = `小春日和制作室
三枝 莉子
TEL 03-0000-0000
riko@example.jp

株式会社つむぎ堂
入江 蓮
TEL 06-0000-0000
ren@example.com`;
/** Nobody says what the company is called in English, and four pieces are on no line: short ones and long ones. */
const MORE = `株式会社みほん
佐藤 健一 (Kenichi Sato)
k.sato@example.co.jp
年中無休
予約制
お電話でのご注文はお受けしていません
年末年始は12/29から1/5までお休みです`;
/** Now the front needs two lines and now the back, on the widest screen as well. */
const UNEVEN = `株式会社みほんインターナショナル・コミュニケーションズ・ホールディングス / Mihon Inc.
グローバルコミュニケーション戦略推進本部 海外パートナーシップ企画推進グループ
佐藤 健一 (Kenichi Sato)
〒150-0041 東京都渋谷区神南0-0-0 3F
3F, Mihon International Building, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan
k.sato@example.co.jp
年末年始は12/29から1/5までお休みをいただきます。ご不便をおかけしますが、よろしくお願いいたします`;
/** A shop, and nobody's name. */
const SHOP = `喫茶みほん
〒150-0041 東京都渋谷区神南0-0-0
TEL 03-0000-0000
info@example.jp`;
/** One piece nobody can put in its place, and what it is stands to question. */
const PUZZLE = `株式会社みほん
課長
佐藤 健一
あおぞら会
k.sato@example.co.jp`;
/** Addresses that are longer than a line on a phone, one of them on no line of the card, and a word longer than that. */
const LONG = `株式会社みほん
長谷川 真由美 (Mayumi Hasegawa)
mayumi.hasegawa-international@communications.example.co.jp
https://www.international-communications.example.co.jp/shop_list/kitchen
地図は https://maps.example.com/international-communications/shibuya_studio/entrance
https://example.com/${'x'.repeat(90)}`;

/** A person in front of one browser. */
class Walk {
  failures = 0;
  readonly requests: Request[] = [];
  private readonly started = Date.now();

  constructor(
    readonly page: Page,
    readonly name: Name,
    readonly width: number
  ) {
    page.on('request', (request) => this.requests.push(request));
    page.on('pageerror', (error) => this.report(false, `no exception: ${error.message}`));
  }

  report(ok: boolean, label: string, detail: unknown = '') {
    const at = ((Date.now() - this.started) / 1000).toFixed(1);
    if (!ok || process.env.LOUD)
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${this.name} ${this.width} ${at}s: ${label}`, detail);
    if (!ok) this.failures++;
  }

  /** Wait until every word has arrived where it belongs. */
  still = () =>
    this.page.waitForFunction(() =>
      document.getAnimations().every(({ playState }) => playState === 'finished')
    );

  async picture(label: string) {
    await this.still();
    await this.page.screenshot({ path: `${out}/${this.name}-${this.width}-${label}.png` });
  }

  button = (name: string | RegExp): Locator => this.page.getByRole('button', { name }).first();
  /** A line of the large card, by what it says. */
  line = (text: string): Locator =>
    this.page.getByRole('group', { name: /^名刺の/ }).getByRole('button', { name: text });
  /** A question in step 3, or what stops the file. */
  ask = (text: string | RegExp): Locator =>
    this.page.locator('#card-3 [data-tone]').filter({ hasText: text });
  /** A row of its list: what both sides say in one line. */
  row = (at: string): Locator => this.page.locator(`#card-3 [data-row="${at}"]`);

  async sees(place: Locator, label: string, timeout = 8000) {
    const isThere = await place
      .first()
      .waitFor({ state: 'visible', timeout })
      .then(() => true)
      .catch(() => false);
    this.report(isThere, label);
    return isThere;
  }
  async goes(place: Locator, label: string) {
    const isGone = await place
      .first()
      .waitFor({ state: 'hidden', timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    this.report(isGone, label);
  }

  /** The words on the large card, as a screen reader says them. */
  async says(lines: Says['lines'], label: string) {
    for (const text of Object.values(lines))
      if (
        !(await this.sees(this.line(text.replace(/^(?:TEL|携帯|FAX|Tel|Mobile|Fax) /, '')), label))
      )
        this.report(false, `${label}: ${text}`);
  }

  /** The list before the download has every line of both sides, and nothing else. */
  async lists(front: Says['lines'], back: Says['lines'] | null, label: string, rest = false) {
    await this.sees(this.page.getByText('印刷の決まりに合っています'), label);
    const rows = await this.page.locator('#card-3 [data-row]').evaluateAll((all) =>
      all.map((row) => {
        const says = (side: string) =>
          row.querySelector(`[data-side=${side}] [translate=no]`)?.textContent ?? '';
        return [row.getAttribute('data-row')!, says('front'), says('back')];
      })
    );
    const plain = (text = '') => text.replace(/^(?:TEL|携帯|FAX|Tel|Mobile|Fax) /, '');
    const wanted = Object.entries(front).map(([field, text]) => {
      const other = plain(back?.[field as keyof Says['lines']]);
      // where the back says the same, one line is enough for both, unless each has its column
      return [field, plain(text), other === plain(text) && !isWide(this.width) ? '' : other];
    });
    if (rest) wanted.push(['rest', '', '']);
    const [is, should] = [rows, wanted].map((all) => all.map((row) => row.join(' | ')).sort());
    this.report(is.join('\n') === should.join('\n'), `${label}: line by line`, { is, should });
  }

  /** A row is easy to hit, and so is every answer in it. */
  async isEasyToHit(label: string) {
    const small = await this.page.evaluate(() =>
      [
        ['#card-3 [data-row]', 36],
        ['#card-3 [data-side] > button', 36],
        ['#card-3 [data-tone] button, #card-3 [data-side] span button, main select', 40],
      ].flatMap(([what, least]) =>
        [...document.querySelectorAll(what as string)]
          .filter((it) => it.getBoundingClientRect().height < (least as number) - 0.5)
          .map((it) => `${it.textContent} ${it.getBoundingClientRect().height}`)
      )
    );
    this.report(!small.length, `${label}: large enough for a finger`, small);
  }

  /** The buttons on the large card lie on the words they stand for, to the pixel. */
  async liesRight(label: string) {
    await this.still();
    const wrong = await this.page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button[data-line]')].flatMap((button) => {
        const field = button.dataset.line;
        const frame = button.getBoundingClientRect();
        const words = [...button.parentElement!.querySelectorAll(`g[data-f=${field}]`)];
        const isIn = words.every((word) => {
          const { left, top, right, bottom } = word.getBoundingClientRect();
          return (
            left > frame.left - 1 &&
            top > frame.top - 1 &&
            right < frame.right + 1 &&
            bottom < frame.bottom + 1
          );
        });
        return words.length && isIn ? [] : [field];
      })
    );
    this.report(!wrong.length, `${label}: the buttons lie on the words`, wrong);
  }

  /** Nothing is wider than the window, whatever is on the page. */
  async fits(label: string) {
    const [wide, room] = await this.page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    this.report(
      wide <= room,
      `${label}: no scrolling sideways`,
      wide > room ? `${wide} > ${room}` : ''
    );
  }

  /** What answers a button that was pressed can be seen, without looking for it. */
  async inSight(place: Locator, label: string) {
    if (!(await this.sees(place, label))) return;
    await this.page.waitForTimeout(600);
    const { y, height } = (await place.first().boundingBox())!;
    const room = this.page.viewportSize()!.height;
    // a screen has no half pixels, and a page does
    this.report(
      y > -1 && y + height < room + 1,
      `${label}: in sight`,
      `${y.toFixed()} + ${height.toFixed()} of ${room}`
    );
  }

  /**
   * Do something with this, or with `used` beside it, and it is still where it
   * was. The smallest phone may have no room for both.
   */
  async stays(place: Locator, act: () => Promise<unknown>, label: string, used = place) {
    // what the page puts right again is right with the next picture, not before
    const where = () =>
      place.evaluate(async (element) => {
        const next = () => new Promise((done) => requestAnimationFrame(done));
        await next().then(next);
        return element.getBoundingClientRect().top;
      });
    await used.scrollIntoViewIfNeeded();
    const before = await where();
    await act();
    await this.page.waitForTimeout(600);
    const moved = (await where()) - before;
    this.report(Math.abs(moved) <= 1, `${label}: it stays under the finger`, moved.toFixed(1));
  }

  /** Press the button, take the file, and let the print check read it. */
  async download(button: Pick<Locator, 'click'>, wanted: Wanted[], label: string): Promise<string> {
    const [file] = await Promise.all([
      this.page.waitForEvent('download', { timeout: 20_000 }),
      button.click(),
    ]);
    // several ways are walked at once, and two of them may have a file of this name
    const faults = await check(new Uint8Array(readFileSync(await file.path())), wanted);
    await file.saveAs(`${out}/${this.name}-${this.width}-${file.suggestedFilename()}`);
    this.report(!faults.length, `${label}: the print check finds nothing`, faults.slice(0, 4));
    return file.suggestedFilename();
  }
}

const pageSaying = (says: Says, qr = false): Wanted => ({
  texts: Object.values(says.lines),
  ...(qr && { qr: says.qr }),
});

/** What a side of the first person's card says in the file, as pasted or with another website. */
function sato(side: Side, { url, qr }: { url?: string; qr?: string } = {}): Wanted {
  const says = SAYS.sato[side];
  const addr = side === 'back' ? `${says.lines.addr}, Japan` : says.lines.addr;
  const lines = { ...says.lines, addr, ...(url && { url }) };
  return pageSaying({ ...says, lines, ...(qr && { qr }) }, !!qr);
}

/** What the button for the clipboard is called, before there is a text and after. */
const PASTE = /^(?:コピーした署名を貼る|貼りかえる)$/;

async function open(context: BrowserContext, name: Name, width: number): Promise<Walk> {
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  page.setDefaultNavigationTimeout(30_000);
  // what the button reads: the real clipboard belongs to whoever runs this. With null
  // the browser doesn't hand it over. And a helper that tsx leaves in functions which
  // then run in the page
  await page.addInitScript(`
    globalThis.__name = (value) => value;
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        readText: async () => {
          if (window.copied === null) throw new DOMException('no', 'NotAllowedError');
          return window.copied ?? '';
        },
      },
      configurable: true,
    });
  `);
  const walk = new Walk(page, name, width);
  await page.goto(`${SITE}/business-card`, { waitUntil: 'load' });
  return walk;
}

async function paste(walk: Walk, text: string | null) {
  await walk.page.evaluate((copied) => Object.assign(window, { copied }), text);
  await walk.button(PASTE).click();
}

/** Type into the field for the text, as somebody without a signature does. */
const retype = (walk: Walk, text: string) => walk.page.locator('#card-text').fill(text);

// ---- the way through the page

async function makeACard(walk: Walk) {
  const { page, width } = walk;
  const { front, back } = SAYS.sato;
  const lit = walk.button('コピーした署名を貼る');
  await walk.sees(lit, 'the way to begin is there');
  // the smallest phone shows what the page is for, and the example, before the button
  if (!isTiny(width)) await walk.inSight(lit, 'and on the first screen');
  await walk.fits('empty');
  await walk.picture('1-empty');

  await paste(walk, SATO);
  await walk.says(front.lines, 'the front says it');
  await walk.fits('filled');
  await walk.liesRight('the front');
  await walk.picture('2-filled');

  // every shape holds the same lines
  for (const shape of ['縦書き', '大きな名前', '色の面', '印', '四隅', '余白']) {
    await page.getByRole('radio', { name: shape }).locator('..').click();
    await walk.says(front.lines, shape);
    await walk.liesRight(shape);
    await walk.fits(shape);
  }
  await page.getByRole('radio', { name: '藍' }).locator('..').click();
  await page.waitForFunction(() =>
    /#00376f/.test(document.querySelector('[data-line]')!.parentElement!.innerHTML)
  );

  await walk.button('うら（英語）').click();
  const inEnglish = { ...back.lines, addr: `${back.lines.addr}, Japan` };
  await walk.says(inEnglish, 'the back says it');
  await walk.liesRight('the back');

  // the list has what the file will have, and the way to every line of it
  await walk.lists(front.lines, inEnglish, 'the list');
  await walk.isEasyToHit('the list');
  const dotted = page.locator('#card-3 [data-guess]');
  walk.report((await dotted.count()) === 3, 'three guesses', await dotted.count());
  const row = walk.row('dept');
  await row.evaluate((it) => it.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const top = async () => (await row.boundingBox())!.y;
  const before = await top();
  await row.locator('[data-guess]').click();
  await walk.inSight(page.locator('[data-card] [data-guess]'), 'from the list to the card');
  await walk.button('これでOK').click();
  await page.waitForTimeout(700);
  const moved = (await top()) - before;
  walk.report(Math.abs(moved) <= 1, 'and back to the row, where it was', moved.toFixed(1));
  const isThere = await row.locator('[data-side=back] :focus').count();
  walk.report(isThere === 1, 'with the focus on it');
  // on the card itself the other two are gone through one after the other
  await walk.line('Manager').click();
  for (let i = 0; i < 2; i++) await walk.button('これでOK').click();
  await page.waitForFunction(() => !document.querySelector('#card-3 [data-guess]'));
  await walk.picture('3-back');

  // the website is a fact: both sides and the code change
  await walk.button('QR').click();
  await walk.sees(walk.row('qr').getByText('サイト：example.co.jp'), 'the code holds the website');
  await walk.line('example.co.jp。').last().click();
  const field = page.getByRole('textbox', { name: /^サイト/ });
  await field.fill('example.co.jp/ks');
  await field.press('Enter');
  await walk.sees(walk.row('qr').getByText('example.co.jp/ks'), 'corrected in the code');
  await walk.button('おもて').click();
  await walk.sees(walk.line('example.co.jp/ks'), 'and on the front');
  await walk.button('切る線').click();
  await walk.sees(page.getByText('文字はこの内側'), 'the cutting line');
  await walk.picture('4-guide');
  await walk.button('切る線').click();

  // the file
  const changed = { url: 'example.co.jp/ks', qr: 'https://example.co.jp/ks' };
  const wants = (side: Side): Wanted => sato(side, changed);
  const get = walk.button('この内容でダウンロード');
  await get.evaluate((it) => it.scrollIntoView({ block: 'end', behavior: 'instant' }));
  const file = await walk.download(get, [wants('front'), wants('back')], 'both sides in one file');
  walk.report(file === 'meishi-kenichi-sato.pdf', 'its name', file);
  await walk.inSight(page.getByText('をダウンロードしました'), 'the page says where it is');
  await walk.picture('5-saved');
  await page.getByRole('radio', { name: '両面を別々のPDFに' }).locator('..').click();
  await walk.download(
    walk.button('おもてのPDFをダウンロード'),
    [wants('front')],
    'the front alone'
  );
  await walk.download(walk.button('うらのPDFをダウンロード'), [wants('back')], 'the back alone');

  // a reload by accident
  await page.reload();
  await walk.sees(walk.line('example.co.jp/ks'), 'a reload keeps everything');
  if (width < 640) await walk.fits('after a reload');
}

async function tooMuch(walk: Walk) {
  const { page, width } = walk;
  await paste(walk, FULL);
  await page.getByRole('radio', { name: '縦書き' }).locator('..').click();
  await walk.sees(walk.ask('入りきりません'), 'too much text is said');
  const card = page.locator('[data-next=select]');
  await walk.sees(card.getByText('入りきりません'), 'and right under the card');
  await walk.sees(card.getByRole('button', { name: '「余白」にする' }), 'with a way out');
  await page.locator('#card-3').scrollIntoViewIfNeeded();
  await walk.picture('6-too-much');
  const button = walk.button('この内容でダウンロード');
  walk.report((await button.getAttribute('aria-disabled')) === 'true', 'no file yet');
  await button.evaluate((it) => it.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await button.click({ force: true });
  const first = page.locator('#card-3 [data-tone=stop]').first();
  await walk.inSight(first, 'the button leads to what is in the way');
  walk.report(await first.locator('button:focus').isVisible(), 'and to the way out of it');
  const why = page.getByText(/^赤い印のところを直すと/);
  if (!isTiny(width)) await walk.inSight(why, 'and says why');
  // whatever is offered first leads to a card that fits
  for (let i = 0; i < 4 && (await walk.ask('入りきりません').count()); i++) {
    await walk.ask('入りきりません').first().getByRole('button').first().click();
    await page.waitForTimeout(700);
  }
  await walk.goes(walk.ask('入りきりません'), 'the first way out leads out');
  await walk.fits('full');
}

/** On a phone the card is above everything, and it gets higher and lower while somebody works below it. */
async function steadily(walk: Walk) {
  const { page } = walk;
  const text = page.locator('#card-text');
  await text.click();
  await walk.stays(text, () => page.keyboard.insertText('山'), 'the first letter');
  await retype(walk, FULL);
  await walk.sees(walk.line('長谷川 真由美'), 'a long card');
  const shape = page.getByRole('radio', { name: '縦書き' }).locator('..');
  await walk.stays(shape, () => shape.click(), 'an upright shape');
  await walk.sees(walk.ask('入りきりません'), 'that is too small');
  const list = page.getByRole('list', { name: '名刺に印刷する文字' });
  const out = list.getByRole('button', { name: /のせない$/ }).first();
  // the row somebody is busy with stays, whatever happens to the ones above it
  const at = await out.evaluate((it) => it.closest('[data-row]')?.getAttribute('data-row'));
  await walk.stays(walk.row(at!), () => out.click(), 'a line left out');
  // the list gets shorter and longer with this, so it stands above it
  for (const pages of ['おもてだけ', '両面を1つのPDFに']) {
    const choice = page.getByRole('radio', { name: pages }).locator('..');
    await walk.stays(choice, () => choice.click(), pages);
  }
  await text.click();
  await walk.stays(text, () => text.fill('山田 花子'), 'a shorter text');
}

/** What the page says about the text is in sight where one has just pressed, and moves nothing. */
async function told(walk: Walk) {
  const { page, width } = walk;
  const at = (block: ScrollLogicalPosition, place = walk.button(PASTE)) =>
    place.evaluate((it, block) => it.scrollIntoView({ block, behavior: 'instant' }), block);
  // from the name of the box to the box itself: what is said stands between the two
  const top = () =>
    page.locator('label[for=card-text]').evaluate((it) => {
      const box = document.querySelector('#card-text')!;
      return box.getBoundingClientRect().top - it.getBoundingClientRect().top;
    });
  const before = await top();
  const says = async (words: RegExp, label: string) => {
    await walk.inSight(page.locator('#card-text-hint').filter({ hasText: words }), label);
    const moved = (await top()) - before;
    walk.report(Math.abs(moved) <= 1, `${label}: nothing moves`, moved);
  };
  // a small phone between its browser's bars, and the button at the lower edge
  if (width < 640) await page.setViewportSize({ width, height: 553 });
  await at('end');
  await paste(walk, '');
  await says(/^先に、署名の文字を/, 'nothing was copied');
  await at('end');
  await paste(walk, null);
  await says(/貼ってください。$/, 'the browser keeps what was copied');
  for (const [promise, first] of [
    ['入力した文章は送信しません。', '読みとりも、レイアウトも、'],
    ['このPDFの中身', '仕上がり 91×55mm。'],
  ]) {
    const fold = page.locator('summary').filter({ hasText: promise });
    await at('end', fold);
    await fold.click();
    await walk.inSight(page.getByText(first), `what is behind 「${promise}」`);
  }
  await page.setViewportSize({ width, height: HEIGHTS[width] });
  await walk.button('会社員').click();
  await says(/^例です。/, 'an example');
  await at('center');
  await paste(walk, `${'お世話になっております。\n'.repeat(400)}\n${SATO}`);
  await says(/^署名のまわりの/, 'a long mail');
  await at('start', page.locator('label[for=card-text]'));
  await retype(walk, '山田 花子');
  await says(/^下線のところを/, 'a line written by hand');
}

/** Pressed as soon as there is a button, on a slow network: both sides are in the file all the same. */
async function hasty(walk: Walk, context: BrowserContext) {
  await context.route(/card-(?:fonts|postal)/, async (route) => {
    await new Promise((done) => setTimeout(done, 400));
    await route.continue();
  });
  await paste(walk, SATO);
  const button = walk.button('この内容でダウンロード');
  await walk.download(button, [sato('front'), sato('back')], 'pressed at once');
  await walk.sees(walk.page.getByText('をダウンロードしました'), 'and the page knows it');
}

/** Both sides arrive while somebody presses: the button stays under the finger. */
async function slowly(walk: Walk, context: BrowserContext) {
  const { page } = walk;
  let release = () => {};
  const until = new Promise<void>((done) => (release = done));
  await context.route(/card-postal/, async (route) => {
    await until;
    await route.continue();
  });
  await retype(walk, SATO);
  await walk.sees(page.locator('mark[data-f=name]'), 'the text is read');
  const button = page.locator('[aria-describedby=card-file-note]').first();
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await button.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  release();
  // long enough for both to come, and shorter than the longest press the page waits for
  await page.waitForTimeout(400);
  const moved = (await button.boundingBox())!.y - y;
  walk.report(Math.abs(moved) <= 1, 'nothing moves under a press', moved);
  await walk.download(
    { click: () => page.mouse.up() },
    [sato('front'), sato('back')],
    'a slow press'
  );
}

/** The first seconds on a slow line: the page is there, and its scripts are not. */
async function early(walk: Walk, context: BrowserContext) {
  const { page } = walk;
  let release = () => {};
  const until = new Promise<void>((done) => (release = done));
  await context.route(/_next\/static\/.*\.js/, async (route) => {
    await until;
    await route.continue().catch(() => {});
  });
  await page.addInitScript((copied) => Object.assign(window, { copied }), TWO);
  await page.reload({ waitUntil: 'commit' });
  await walk.sees(walk.button('コピーした署名を貼る'), 'the page can be seen before its scripts');
  await page.getByRole('radio', { name: '四隅' }).locator('..').click();
  await walk.button('コピーした署名を貼る').click();
  await walk.sees(page.getByText('準備しています。'), 'the press is heard');
  await page.waitForFunction(() =>
    document.querySelector<HTMLTextAreaElement>('#card-text')!.value.includes('三枝 莉子')
  );
  // WebKit waits for the end of the page before it takes a picture
  if (walk.name !== 'webkit') await walk.picture('9-early');
  release();
  await walk.sees(walk.line('三枝 莉子'), 'and does what it says');
  await walk.goes(page.getByText('準備しています。'), 'the page is ready');
  const isKept = await page.getByRole('radio', { name: '四隅' }).isChecked();
  walk.report(isKept, 'the shape that was picked is chosen');
}

/** Two people in one text: one question, and nothing of the other one on the card. */
async function answering(walk: Walk) {
  const { page } = walk;
  await paste(walk, TWO);
  const bar = page.locator('[data-next=select]');
  await walk.sees(bar.getByText('どちらの名刺を作りますか？'), 'the question under the card');
  await walk.fits('a question');
  await walk.picture('10-question');
  await bar.getByRole('button', { name: '入江 蓮' }).click();
  await walk.sees(walk.line('会社：株式会社つむぎ堂'), 'the other person');
  await walk.goes(walk.line('riko@example.jp'), 'and nothing of the first');
  await walk.sees(walk.line('06-0000-0000'), 'with their own number');
  await walk.goes(bar.getByText('どちらの名刺を作りますか？'), 'it is asked once');
  // the answer can be another one for as long as the text is there
  await page.getByRole('radio', { name: '三枝 莉子' }).locator('..').click();
  await walk.sees(walk.line('会社：小春日和制作室'), 'back to the first one');
  // nobody has said a word of English, so there is only a front
  const riko = {
    ...{ company: '小春日和制作室', name: '三枝 莉子' },
    ...{ tel: 'TEL 03-0000-0000', mail: 'riko@example.jp' },
  };
  // and what is about the other one is on no line, now that somebody has said so
  await walk.lists(riko, null, 'the list of the one who was chosen', true);
  await walk.download(
    walk.button('この内容でダウンロード'),
    [{ texts: Object.values(riko) }],
    'the file of the one who was chosen'
  );
}

/** A name that was lost, or a shop without one: the list says so in its place, and the card can be had like that. */
async function nobody(walk: Walk) {
  const { page } = walk;
  await paste(walk, SHOP);
  const row = walk.row('name');
  const front = row.locator('[data-side=front]');
  const gap = front.locator('[data-warn]', { hasText: 'まだありません' });
  const choose = (pages: string) => page.getByRole('radio', { name: pages }).locator('..').click();
  for (const pages of ['両面を1つのPDFに', 'おもてだけ']) {
    await choose(pages);
    await walk.sees(gap, `${pages}: no name yet`);
    const rows = await page
      .locator('#card-3 [data-row]')
      .evaluateAll((all) => all.map((one) => one.getAttribute('data-row')).join(' '));
    walk.report(rows === 'company name addr tel mail', `${pages}: in its usual place`, rows);
    await walk.isEasyToHit(pages);
    await walk.fits(pages);
  }
  const facts = ['喫茶みほん', '〒150-0041 東京都渋谷区神南0-0-0', 'TEL 03-0000-0000'];
  const get = walk.button('この内容でダウンロード');
  await walk.download(get, [{ texts: [...facts, 'info@example.jp'] }], 'a card without a name');

  // it looks like the other gaps
  await choose('両面を1つのPDFに');
  const other = walk.row('company').locator('[data-side=back] [data-warn]');
  await walk.sees(other, 'what the back lacks');
  const [here, there] = await Promise.all(
    [gap, other].map((one) =>
      one.evaluate((it) => {
        const { color, fontSize } = getComputedStyle(it);
        return `${color} ${fontSize}`;
      })
    )
  );
  walk.report(here === there, 'in the colour of the other gaps', [here, there]);

  // to the field for the name, and back to the row
  const fill = front.getByRole('button', { name: 'おもての名前を入れる' });
  await row.evaluate((it) => it.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await walk.picture('13-nobody');
  const top = async () => (await row.boundingBox())!.y;
  const before = await top();
  const field = page.getByRole('textbox', { name: '名前', exact: true });
  for (const [name, key] of [
    ['川', 'Escape'],
    ['川瀬', 'Enter'],
  ]) {
    await fill.click();
    await walk.inSight(field, `${key}: from the row to the field`);
    const isIn = await field.evaluate((it) => it === document.activeElement);
    walk.report(isIn, `${key}: ready to write`);
    await field.fill(name);
    await field.press(key);
    const said = key === 'Enter' ? front.getByText(name, { exact: true }) : gap;
    await walk.sees(said, `${key}: what the row says then`);
    await page.waitForTimeout(700);
    const moved = (await top()) - before;
    walk.report(Math.abs(moved) <= 1, `${key}: the row is where it was`, moved.toFixed(1));
    walk.report((await front.locator(':focus').count()) === 1, `${key}: with the focus on it`);
  }
}

/** With the last answer its row goes, and a box far above it. What stood above the row stays where it is. */
async function lastOnes(walk: Walk) {
  const { page, name } = walk;
  const rest = walk.row('rest');
  const above = walk.row('mail');
  const toTheMiddle = (place: Locator) =>
    place.evaluate((it) => it.scrollIntoView({ block: 'center', behavior: 'instant' }));
  // the first row is far away, and may be off the screen
  const isNear = async (label: string) => {
    const at = await page.evaluate(() =>
      document.activeElement?.closest('[data-row]')?.getAttribute('data-row')
    );
    walk.report(at === 'mail', `${label}: the focus is in the row above`, at);
  };

  await paste(walk, MORE);
  await rest.getByRole('button', { name: 'あと1行も見る' }).click();
  for (const part of ['dept', 'title', 'yomi', 'title']) {
    const choice = rest.locator('select').last();
    await toTheMiddle(choice);
    const put = async () => {
      await choice.dispatchEvent('pointerdown');
      // Safari gives the focus to nothing that is pressed, unless it is written in
      if (name !== 'webkit') await choice.focus();
      await choice.selectOption(part);
    };
    await walk.stays(above, put, `a piece that becomes ${part}`, choice);
  }
  await walk.goes(rest, 'the last piece has its place');
  if (name !== 'webkit') await isNear('after the last piece');

  await paste(walk, PUZZLE);
  const answer = rest
    .getByRole('group', { name: '「あおぞら会」は何ですか？' })
    .getByRole('button', {
      name: '部署',
    });
  await walk.sees(answer, 'a question about a piece');
  await toTheMiddle(answer);
  await walk.stays(above, () => answer.click(), 'the last answer', answer);
  await walk.goes(rest, 'the question has gone with its row');
  await walk.sees(walk.row('dept').getByText('あおぞら会'), 'and the piece is a line of its own');
  if (name !== 'webkit') await isNear('after the last answer');
}

/** のせる in the list: the line comes back into its row, and nothing else gets under the finger. */
async function putBack(walk: Walk) {
  const { page } = walk;
  await paste(walk, SATO);
  await page.getByRole('radio', { name: 'おもてだけ' }).locator('..').click();
  for (const at of ['title', 'tel', 'mail']) {
    const row = walk.row(at);
    await row.getByRole('button').first().click();
    await page.getByRole('button', { name: 'のせない', exact: true }).first().click();
    const back = row.getByRole('button', { name: /をのせる$/ });
    await walk.sees(back, `${at} left out`);
    await back.evaluate((it) => it.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await walk.stays(row, () => back.click(), `${at} put back`);
    await walk.sees(row.locator('[translate=no]'), `${at} is in its row again`);
  }
}

/** A long address in the list ends a line behind one of its signs, and nothing sticks out of its row. */
async function lineEnds(walk: Walk) {
  const { page, width } = walk;
  await paste(walk, LONG);
  await walk.button('QR').click();
  await walk.sees(walk.row('qr').getByText('サイト：'), 'long addresses in the list');
  const ends = await page.locator('#card-3 [data-row] [translate=no]').evaluateAll((all) =>
    all.flatMap((it) => {
      const letters: { char: string; top: number }[] = [];
      const texts = document.createTreeWalker(it, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let text = texts.nextNode() as Text | null; text; text = texts.nextNode() as Text)
        for (let i = 0; i < text.length; i++) {
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          const [box] = range.getClientRects();
          if (box) letters.push({ char: text.data[i], top: box.top });
        }
      const says = (from: number, to: number) =>
        letters.slice(Math.max(0, from), to).map(({ char }) => char);
      return letters.flatMap(({ top }, i) =>
        letters[i + 1]?.top > top + 4
          ? [[...says(i - 11, i + 1), '|', ...says(i + 1, i + 13)].join('')]
          : []
      );
    })
  );
  // the word that is longer than a line has no other place to end one
  const torn = ends.filter((end) => /[a-z\d]\|[a-z\d]/i.test(end) && !end.includes('x|x'));
  walk.report(!torn.length, 'no line ends inside a word', torn);
  const some = ends.filter((end) => /[@./_-]\|[a-z\d]/i.test(end));
  if (width < 640) walk.report(some.length > 3, 'but behind a sign', ends);
  const wide = await page.locator('#card-3 [data-row]').evaluateAll((rows) =>
    rows.flatMap((row) => {
      const over: string[] = [];
      const texts = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let text = texts.nextNode(); text; text = texts.nextNode()) {
        const place = text.parentElement!;
        range.selectNodeContents(text);
        const { right } = (place.closest('[data-side]') ?? row).getBoundingClientRect();
        const isOver = range.getBoundingClientRect().right > right + 1;
        if (isOver && !place.closest('.sr-only')) over.push(text.textContent ?? '');
      }
      return over;
    })
  );
  walk.report(!wide.length, 'nothing is wider than its place', wide);
  await walk.fits('long addresses');
  await walk.row('mail').scrollIntoViewIfNeeded();
  await walk.picture('14-line-ends');
}

/** On a computer each side has a column, and what both sides say stands in both. */
async function inColumns(walk: Walk) {
  const { page, width } = walk;
  await paste(walk, SATO);
  await walk.button('QR').click();
  const cell = (at: string, side: Side) =>
    walk.row(at).locator(`[data-side=${side}] [translate=no]`);
  await walk.sees(cell('qr', 'back'), 'the code in its row');
  for (const at of ['mail', 'url', 'qr']) {
    const [front, back] = await Promise.all(
      (['front', 'back'] as const).map((side) =>
        cell(at, side).evaluate((it) => {
          const { color, fontSize } = getComputedStyle(it);
          return [it.textContent, color, fontSize].join(' ');
        })
      )
    );
    walk.report(front === back, `${at}: the back says it like the front`, [front, back]);
  }
  await cell('url', 'back').click();
  const field = page.getByRole('textbox', { name: /^サイト/ });
  await walk.inSight(field, 'from the column of the back to the card');
  await field.fill('example.co.jp/ks');
  await field.press('Enter');
  for (const side of ['front', 'back'] as const)
    await walk.sees(cell('url', side).filter({ hasText: '/ks' }), `corrected there: ${side}`);
  const focused = (where: string) => walk.row('url').locator(`${where} :focus`).count();
  walk.report((await focused('[data-side=back]')) === 1, 'and back in the same column');
  // a window that gets narrower has one line for both again
  await page.setViewportSize({ width: 1023, height: HEIGHTS[width] });
  await walk.goes(cell('url', 'back'), 'without columns it is said once');
  walk.report((await focused('[data-side=front]')) === 1, 'and the focus goes on beside it');
}

/** Whichever side goes on below: the name of a line, the front and the back begin at one height. */
async function sideBySide(walk: Walk) {
  await paste(walk, UNEVEN);
  await walk.sees(walk.row('rest').locator('select'), 'a list with short lines and long ones');
  const rows = await walk.page.locator('#card-3 [data-row]').evaluateAll((all) =>
    all.map((row) => {
      // the name and both sides, or a piece that is on none and its box
      const parts = row.querySelectorAll(
        ':scope > span, :scope > [data-side], :scope li:first-child > *'
      );
      const lines = [...parts].map((part) => {
        const range = document.createRange();
        range.selectNodeContents(part.querySelector('[translate=no]') ?? part);
        const isBox = part.matches('select');
        const [first, ...others] = isBox
          ? [part.getBoundingClientRect()]
          : [...range.getClientRects()];
        const isLong = others.some(({ top }) => top > first.bottom - 2);
        return { middle: (first.top + first.bottom) / 2, count: isLong ? 2 : 1 };
      });
      const middles = lines.map(({ middle }) => middle);
      return {
        at: `${row.getAttribute('data-row')} ${lines.map(({ count }) => count).join('')}`,
        apart: Math.round((Math.max(...middles) - Math.min(...middles)) * 10) / 10,
      };
    })
  );
  const long = rows.map(({ at }) => at).filter((at) => at.endsWith('21') || at.endsWith('12'));
  const wanted = 'company 121, dept 121, addr 112, rest 121';
  walk.report(long.join(', ') === wanted, 'one side goes on below the other', long);
  const uneven = rows.filter(({ apart }) => apart > 1);
  walk.report(!uneven.length, 'every row begins at one height', uneven);
  await walk.fits('lines of two lengths');
  await walk.row('company').scrollIntoViewIfNeeded();
  await walk.picture('12-side-by-side');
}

/** What is not on the card stands in the list all the same: with the way to put it there, and room around it. */
async function leftOver(walk: Walk) {
  await paste(walk, MORE);
  const rest = walk.row('rest');
  await rest.getByRole('button', { name: 'あと1行も見る' }).click();
  await walk.sees(rest.locator('select').nth(3), 'a choice for each piece');
  // from the line above to the first box, from each box to the next one, and to the line below
  const gaps = await rest.evaluate((row, own) => {
    const { top, bottom } = row.getBoundingClientRect();
    const boxes = [...row.querySelectorAll('select')].map((box) => box.getBoundingClientRect());
    const ends = [top - own, ...boxes.map((box) => box.bottom)];
    const starts = [...boxes.map((box) => box.top), bottom + own];
    return ends.map((end, i) => Math.round((starts[i] - end) * 10) / 10);
  }, OWN);
  const isApart = gaps.every((gap) => gap >= 2 * OWN);
  walk.report(isApart, `every box has ${OWN} px of its own above and below`, gaps);
  // what a box says fits into it, beside its arrow
  const box = await rest.locator('select').evaluateAll((all) =>
    (all as HTMLSelectElement[]).map((it) => {
      const { fontWeight, fontSize, fontFamily, paddingLeft, paddingRight } = getComputedStyle(it);
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const words = it.selectedOptions[0].text;
      const room = it.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      return [words, Math.round(room - pen.measureText(words).width)] as const;
    })
  );
  const isSaid = box.every(([words, more]) => words === 'のせる場所を選ぶ' && more >= 12);
  walk.report(isSaid, 'every box says what it is for, all of it', box);

  // the words in one piece, and the button beside them or below
  const [words, lines] = await walk
    .row('company')
    .locator('[data-side=back] [data-warn]')
    .evaluate((it) => {
      const range = document.createRange();
      range.selectNodeContents(it.firstChild!);
      const tops = [...range.getClientRects()].map(({ top }) => Math.round(top));
      return [range.toString(), new Set(tops).size] as const;
    });
  const wanted = isWide(walk.width) ? 'まだありません' : '英語がまだありません';
  walk.report(words === wanted && lines === 1, 'what is missing is said in one piece', [
    words,
    lines,
  ]);
  await walk.isEasyToHit('what is left over');
  await walk.fits('what is left over');
  await rest.scrollIntoViewIfNeeded();
  await walk.picture('11-left-over');
}

/** Beside steps 1 and 2 one always sees the whole card, however low the window is. */
async function beside(walk: Walk) {
  const { page, name } = walk;
  for (const [width, height] of [
    [1440, 780],
    [1366, 640],
    [1093, 480],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await paste(walk, SATO);
    await walk.sees(walk.line('佐藤 健一'), 'a card');
    await walk.still();
    // what of the card with its bar is outside the window, as far as step 2 goes, and
    // how much of it ever lies on step 3
    const { outside, over } = await page.evaluate(async () => {
      const place = (what: string) => document.querySelector(what)!.getBoundingClientRect();
      const most = [0, 0];
      let over = 0;
      const end = scrollY + place('#card-2').bottom - innerHeight;
      const last = document.documentElement.scrollHeight - innerHeight;
      for (let y = scrollY + place('#card-1').top - 8; y <= last; y += 40) {
        window.scrollTo(0, y);
        await new Promise((done) => requestAnimationFrame(done));
        const { top, bottom } = place('[data-card]');
        over = Math.max(over, bottom - place('#card-3').top);
        if (y > end) continue;
        most[0] = Math.max(most[0], -top);
        most[1] = Math.max(most[1], bottom - innerHeight);
      }
      return { outside: most.map(Math.round), over: Math.round(over) };
    });
    const isIn = outside.every((more) => more <= 0);
    walk.report(isIn, `${width}×${height}: the whole card beside steps 1 and 2`, outside);
    walk.report(over <= 0, `${width}×${height}: and it never lies on step 3`, over);
    await walk.fits(`${width}×${height}`);
    await page.screenshot({ path: `${out}/${name}-${width}x${height}-beside.png` });
  }
}

async function rare(walk: Walk) {
  const { page } = walk;
  await paste(walk, RARE);
  await walk.sees(walk.line('𠮷田 濵'), 'a rare name');
  await page.getByRole('radio', { name: '印' }).locator('..').click();
  await page.waitForTimeout(500);
  await walk.sees(walk.row('seal').getByText('𠮷田'), 'the seal has its row');
  await walk.download(
    walk.button('この内容でダウンロード'),
    [
      { texts: ['株式会社みほん', '課長', '𠮷田 濵', 'mail@example.co.jp'], seal: '𠮷田' },
      { texts: ['Manager', 'Hama Yoshida', 'mail@example.co.jp'], seal: '𠮷田' },
    ],
    'a rare name in 印'
  );
  await retype(walk, RARE.replace('課長', '課長 ⲁⲛⲟⲕ'));
  await walk.page.waitForTimeout(600);
  await retype(walk, 'ⲁⲛⲟⲕ 花子\nmail@example.co.jp');
  await walk.page.waitForTimeout(600);
  await walk.picture('7-rare');
}

async function broken(walk: Walk, context: BrowserContext) {
  const { page } = walk;
  await paste(walk, SATO);
  await walk.sees(walk.line('佐藤 健一'), 'a card');
  await page.waitForTimeout(800);
  await context.setOffline(true);
  await retype(walk, SATO.replace('佐藤', '鑓溝'));
  await walk.sees(
    page.getByRole('alert').filter({ hasText: 'インターネット' }),
    'no network is said'
  );
  await page
    .getByRole('alert')
    .first()
    .scrollIntoViewIfNeeded()
    .catch(() => {});
  await walk.picture('8-offline');
  walk.report((await page.locator('#card-text').inputValue()).includes('鑓溝'), 'the text stays');
  await context.setOffline(false);
  await walk
    .button('もう一度試す')
    .click({ timeout: 2000 })
    .catch(() => {});
  await walk.sees(walk.line('鑓溝 健一'), 'and goes on when it is back');
}

/** No mouse and no finger. */
async function byKeyboard(walk: Walk) {
  const { page, name } = walk;
  // Safari goes to buttons with Option and Tab, unless one asks it to do otherwise
  const tab = name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.evaluate((copied) => Object.assign(window, { copied }), SATO);
  const focused = () =>
    page.evaluate(() => {
      const { activeElement: it, body } = document;
      return it && it !== body ? (it.getAttribute('aria-label') ?? it.textContent ?? '') : '';
    });
  const goTo = async (what: RegExp) => {
    for (let i = 0; i < 60; i++) {
      if (what.test(await focused())) return true;
      await page.keyboard.press(tab);
    }
    return false;
  };
  walk.report(await goTo(/署名を貼る/), 'by keyboard to the first button');
  await page.keyboard.press('Enter');
  await walk.sees(walk.line('佐藤 健一'), 'Enter pastes');
  walk.report(await goTo(/^肩書き：課長/), 'by keyboard to a line');
  await page.keyboard.press('Enter');
  walk.report(/^肩書き/.test(await focused()), 'into its field', await focused());
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('部長');
  await page.keyboard.press('Enter');
  await walk.sees(walk.line('肩書き：部長'), 'corrected');
  walk.report(/^肩書き：部長/.test(await focused()), 'and back on the line', await focused());
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('さん');
  await page.keyboard.press('Escape');
  await walk.sees(walk.line('肩書き：部長'), 'Escape takes it back');
  walk.report(await goTo(/^部長（おもての肩書き）を直す$/), 'by keyboard to a row of the list');
  await page.keyboard.press('Enter');
  walk.report((await focused()) === '肩書き', 'into its field', await focused());
  await page.keyboard.press('Escape');
  walk.report(
    /^部長（おもての肩書き）/.test(await focused()),
    'and back to the row',
    await focused()
  );
  walk.report(await goTo(/^この内容でダウンロード/), 'by keyboard to the file');
}

/** Somebody who asked for less motion: nothing flies, turns or slides. */
async function calmly(walk: Walk) {
  const { page } = walk;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // looks at every frame for whatever takes longer than a blink
  await page.evaluate(() => {
    const moved: string[] = [];
    const look = () => {
      for (const { effect } of document.getAnimations())
        if (Number(effect?.getComputedTiming().duration) > 1)
          moved.push((effect as KeyframeEffect).target?.outerHTML.slice(0, 80) ?? '?');
      requestAnimationFrame(look);
    };
    look();
    Object.assign(window, { moved });
  });
  const moved = () =>
    page.evaluate(() => [...new Set((window as unknown as { moved: string[] }).moved)]);
  await paste(walk, SATO);
  await walk.sees(walk.line('佐藤 健一'), 'a card without a flight');
  await page.getByRole('radio', { name: '大きな名前' }).locator('..').click();
  await walk.button('うら（英語）').click();
  await walk.sees(walk.line('Kenichi Sato'), 'the other side without a turn');
  await page.waitForTimeout(600);
  const found = await moved();
  walk.report(!found.length, 'nothing moves', found.slice(0, 3));
  // and for everybody else it does, so the look above would have seen it
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await walk.button('おもて').click();
  await walk.sees(walk.line('佐藤 健一'), 'the front again');
  walk.report((await moved()).length > 0, 'a card that turns is seen');
}

/** What went over the network: files of this site, asked for by names that say nothing. */
function overTheNetwork(walk: Walk, typed: RegExp) {
  const { origin } = new URL(SITE);
  for (const request of walk.requests) {
    const url = new URL(request.url());
    if (url.protocol === 'blob:' || url.protocol === 'data:') continue;
    const said = decodeURIComponent(request.url()) + (request.postData() ?? '');
    // a page that is left while a script is on its way may ask whether the site answers at all
    const isPing = request.method() === 'HEAD' && url.href === `${SITE}/business-card`;
    const isFile = request.method() === 'GET' && url.origin === origin;
    const isFine = (isFile || isPing) && !typed.test(said);
    if (!isFine) walk.report(false, 'only files of this site are asked for', said.slice(0, 200));
  }
  writeFileSync(
    `${out}/${walk.name}-${walk.width}-requests.txt`,
    walk.requests.map((r) => `${r.method()} ${r.url().replace(origin, '')}`).join('\n')
  );
}

async function walkThrough(browser: Browser, name: Name, width: number): Promise<number> {
  const options = {
    ...{ viewport: { width, height: HEIGHTS[width] }, locale: 'ja-JP', acceptDownloads: true },
    ...{ hasTouch: width < 1000, isMobile: name !== 'firefox' && width < 640 },
  };
  const ways: ((walk: Walk, context: BrowserContext) => Promise<void>)[] = [
    ...[makeACard, tooMuch, told, steadily, rare, hasty, slowly, broken, early, answering],
    ...[nobody, leftOver, lastOnes, putBack, lineEnds],
    ...(isWide(width) ? [inColumns, sideBySide] : []),
    ...(width === 1200 || width === 320 ? [byKeyboard, calmly] : []),
    ...(width === 1200 ? [beside] : []),
  ];
  let failures = 0;
  const goOn = async (): Promise<void> => {
    const way = ways.shift();
    if (!way) return;
    const context = await browser.newContext(options);
    const walk = await open(context, name, width);
    try {
      await way(walk, context);
      if (way !== broken)
        overTheNetwork(walk, /佐藤|Kenichi|0000|k\.sato|濵|長谷川|mayumi|莉子|riko|川瀬/);
    } catch (error) {
      await walk.picture('stuck').catch(() => {});
      walk.report(false, `${way.name} came to the end`, String(error).slice(0, 700));
    }
    await context.close();
    failures += walk.failures;
    return goOn();
  };
  // with more pages at a time a laptop is too busy to answer any of them in time
  await Promise.all(Array.from({ length: 5 }, goOn));
  return failures;
}

const started = Date.now();
const all = await Promise.all(
  names.map(async (name) => {
    const browser = await engines[name].launch();
    let failures = 0;
    for (const width of widths) {
      const found = await walkThrough(browser, name, width);
      console.log(
        `${found ? 'FAIL' : 'ok'} - ${name} at ${width} px${found ? `: ${found} faults` : ''}`
      );
      failures += found;
    }
    await browser.close();
    return failures;
  })
);
const failures = all.reduce((sum, n) => sum + n, 0);
console.log(
  `${failures ? `${failures} faults` : 'no faults'} in ${((Date.now() - started) / 1000).toFixed(0)} s`
);
process.exit(failures ? 1 : 0);
