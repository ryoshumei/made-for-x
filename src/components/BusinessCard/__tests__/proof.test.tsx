/** Step 3 as somebody goes through it: every line that will be printed, and the way to correct it and back. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { wrap } from '../wrap';
import { network } from './site';
import {
  SATO,
  aBrowser,
  button,
  field,
  line,
  note,
  open,
  press,
  proof,
  resize,
  row,
  signature,
  step3,
  theirs,
  type,
  withCard,
} from './use';

jest.mock('../BusinessCard.module.css', () => ({ __esModule: true, default: {} }));
aBrowser();

const HANA = '合同会社すずめ\n志村 花\n03-0000-0000';

/** A button in the row of a line, by what a screen reader says. */
const inRow = (name: string, label: string | RegExp) =>
  within(row(name)).getByRole('button', { name: label });
/** What can be pressed in a row. */
const namesIn = (name: string) =>
  within(row(name))
    .getAllByRole('button')
    .map((one) => one.getAttribute('aria-label') ?? one.textContent);
const names = () =>
  [...proof().querySelectorAll('[data-row] > span:first-child')].map((one) => one.textContent);
const only = (pages: string) => fireEvent.click(screen.getByRole('radio', { name: pages }));

describe('what will be printed', () => {
  test('one row for each line, with its name and what both sides say', async () => {
    await withCard();
    expect(names()).toEqual([
      ...['会社', '部署', '肩書き', '名前', '住所', '電話', '携帯', 'メール', 'サイト'],
    ]);
    expect(namesIn('会社')).toEqual([
      '株式会社みほん（おもての会社）を直す',
      'Mihon Inc.（うらの会社）を直す',
    ]);
    expect(namesIn('部署')).toEqual([
      '営業部（おもての部署）を直す',
      'Sales Department（うらの部署、自動の英語）を直す',
    ]);
    // the same on both sides: once is enough where they stand one under the other
    expect(namesIn('メール')).toEqual(['k.sato@example.co.jp（おもてのメール）を直す']);
    expect(row('メール')).toHaveTextContent('うらも同じです');
    expect(step3()).toHaveTextContent(
      'この文字のとおりに印刷されます。1行ずつ見て、違うところは押して直してください。'
    );
  });

  test('in two columns the back says it again, and corrects the line like the front', async () => {
    theirs.isWide = true;
    await withCard();
    const both = (mail: string) => [
      `${mail}（おもてのメール）を直す`,
      `${mail}（うらのメール）を直す`,
    ];
    expect(namesIn('メール')).toEqual(both('k.sato@example.co.jp'));
    expect(proof()).not.toHaveTextContent('うらも同じです');
    fireEvent.click(inRow('メール', /うらの/));
    expect(field('メール（英語）')).toHaveAccessibleDescription('おもても、いっしょに変わります。');
    type(field('メール（英語）'), 'sato@example.co.jp', 'Enter');
    await waitFor(() => expect(namesIn('メール')).toEqual(both('sato@example.co.jp')));
    // back in the column it was pressed in
    expect(inRow('メール', /うらの/)).toHaveFocus();
    // and a window that gets narrower has one line for both again
    resize(false);
    await waitFor(() =>
      expect(namesIn('メール')).toEqual(['sato@example.co.jp（おもてのメール）を直す'])
    );
  });

  test('only the front has one column, and the choice stays where it was pressed', async () => {
    await withCard();
    const choice = screen.getByRole('radio', { name: 'おもてだけ' });
    // above everything that gets shorter with it
    expect(choice.compareDocumentPosition(proof())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(choice);
    expect(namesIn('会社')).toEqual(['株式会社みほん（おもての会社）を直す']);
    expect(proof()).not.toHaveTextContent('うら');
    expect(step3()).not.toHaveTextContent('点線');
    expect(screen.queryByRole('button', { name: 'うら（英語）を大きく見る' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'おもてだけ' })).toBe(choice);
  });

  test('the code says in words what it holds, and there is nothing to press', async () => {
    await withCard();
    press('QR');
    await waitFor(() => expect(row('QRコード')).toHaveTextContent('サイト：example.co.jp'));
    expect(within(row('QRコード')).getAllByText('サイト：example.co.jp')).toHaveLength(1);
    resize(true);
    await waitFor(() =>
      expect(within(row('QRコード')).getAllByText('サイト：example.co.jp')).toHaveLength(2)
    );
    expect(within(row('QRコード')).queryAllByRole('button')).toEqual([]);
  });

  test('below the list there is only what a print shop asks about, and the button', async () => {
    await withCard();
    const facts = '印刷の決まりに合っています91×55mm・塗り足し3mm・文字は7.5pt以上・切れない位置';
    expect(step3().textContent!.replaceAll('\u200B', '')).toContain(facts);
    expect(step3()).not.toHaveTextContent('入力と同じ文字');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('a text leads to where it is corrected, and back to its row', () => {
  test('with Enter, and the row says the new words', async () => {
    await withCard();
    fireEvent.click(inRow('肩書き', /^課長/));
    expect(field('肩書き')).toHaveFocus();
    type(field('肩書き'), '部長', 'Enter');
    await waitFor(() => expect(inRow('肩書き', '部長 （おもての肩書き）を直す')).toHaveFocus());
  });

  test('with Escape, and nothing has changed', async () => {
    await withCard();
    fireEvent.click(inRow('会社', /^Mihon Inc\./));
    expect(field('会社（英語）')).toHaveValue('Mihon Inc.');
    type(field('会社（英語）'), 'Mihon Ltd.', 'Escape');
    expect(inRow('会社', 'Mihon Inc. （うらの会社）を直す')).toHaveFocus();
  });

  test('one automatic word is what they came for, and not the next one', async () => {
    await withCard();
    fireEvent.click(inRow('部署', /自動の英語/));
    expect(field('部署（英語）')).toHaveValue('Sales Department');
    press('これでOK');
    expect(screen.queryByRole('textbox', { name: /（英語）$/ })).toBeNull();
    await waitFor(() =>
      expect(inRow('部署', 'Sales Department （うらの部署）を直す')).toHaveFocus()
    );
  });

  test('whoever goes on in the card itself is not brought back', async () => {
    await withCard();
    fireEvent.click(inRow('会社', /^株式会社みほん/));
    fireEvent.click(await line(/^肩書き：課長/));
    type(field('肩書き'), '部長', 'Enter');
    expect(await line(/^肩書き：/)).toHaveFocus();
  });

  test('left out there, the row says so, and brings it back', async () => {
    await withCard();
    fireEvent.click(inRow('携帯', /おもての/));
    press('のせない');
    await waitFor(() => expect(row('携帯')).toHaveTextContent('のせていません'));
    // it is still on the other side
    expect(namesIn('携帯')).toEqual([
      'おもての携帯をのせる',
      '+81 90-0000-0000（うらの携帯）を直す',
    ]);
    const back = inRow('携帯', 'おもての携帯をのせる');
    back.focus();
    fireEvent.click(back);
    await waitFor(() => expect(inRow('携帯', /^090-0000-0000/)).toHaveFocus());
  });
});

test('a line that is put back never leaves the list on the way', async () => {
  await withCard();
  only('おもてだけ');
  fireEvent.click(inRow('携帯', /^090-0000-0000/));
  press('のせない');
  await waitFor(() => expect(row('携帯')).toHaveTextContent('のせていません'));
  const there = row('携帯');
  const back = inRow('携帯', 'おもての携帯をのせる');
  back.focus();
  fireEvent.click(back);
  // the card that says it again is not there yet, and the button stays under the finger
  expect(back).toBeInTheDocument();
  await waitFor(() => expect(inRow('携帯', /^090-0000-0000/)).toHaveFocus());
  expect(row('携帯')).toBe(there);
});

describe('a card that names nobody says so, and it can be had like that', () => {
  const SHOP = 'サイクルショップ カワセ\n東京都渋谷区神南0-0-0\n03-0000-0000';
  test.each([
    ['おもてだけ', false],
    ['おもてだけ', true],
    ['両面を1つのPDFに', false],
    ['両面を1つのPDFに', true],
  ])('%s, room for two columns: %s', async (pages, isWide) => {
    theirs.isWide = isWide;
    await withCard(SHOP);
    only(pages);
    const gap = () => inRow('名前', 'おもての名前を入れる');
    expect(row('名前')).toHaveTextContent(/^名前まだありません入れる/);
    expect(gap().closest('[data-warn]')).toHaveTextContent('まだありません');
    // there and back, with nothing written
    fireEvent.click(gap());
    expect(field('名前')).toHaveFocus();
    type(field('名前'), '', 'Escape');
    expect(gap()).toHaveFocus();
    // it is no stop
    const [get] = screen.getAllByRole('button', { name: /ダウンロード$/ });
    expect(get).not.toHaveAttribute('aria-disabled');
    fireEvent.click(get);
    await waitFor(() => expect(theirs.saved).toHaveLength(1));
    // and with a name
    fireEvent.click(gap());
    type(field('名前'), '川瀬', 'Enter');
    await waitFor(() => expect(inRow('名前', '川瀬 （おもての名前）を直す')).toHaveFocus());
    expect(row('名前')).not.toHaveTextContent('おもての名前を入れる');
  });
});

describe('what the back lacks stands in its place', () => {
  test('and one can put it there', async () => {
    await withCard(HANA);
    only('両面を1つのPDFに');
    // no column says what is missing: the words do
    await waitFor(() => within(row('会社')).getByText('英語がまだありません'));
    resize(true);
    await waitFor(() => within(row('会社')).getByText('まだありません'));
    fireEvent.click(inRow('会社', 'うらの会社を入れる'));
    expect(field('会社（英語）')).toHaveAccessibleDescription('うらだけの文字です。');
    type(field('会社（英語）'), 'Suzume LLC', 'Enter');
    await waitFor(() => expect(inRow('会社', 'Suzume LLC （うらの会社）を直す')).toHaveFocus());
  });

  test('the reading brings the name: its field comes first', async () => {
    await withCard(HANA);
    only('両面を1つのPDFに');
    await waitFor(() => expect(row('名前')).toHaveTextContent('まだありません'));
    fireEvent.click(inRow('名前', 'うらの名前を入れる'));
    expect(field('よみ')).toHaveFocus();
    expect(field('よみ')).toHaveAccessibleDescription(/^よみがあれば、英語にできます。/);
  });

  test('a Japanese word in its place is asked about', async () => {
    await withCard(HANA);
    only('両面を1つのPDFに');
    fireEvent.click(inRow('会社', 'うらの会社を入れる'));
    type(field('会社（英語）'), 'すずめ', 'Enter');
    const question = 'うらの会社が日本語のままです。';
    await waitFor(() => expect(row('会社')).toHaveTextContent(question));
    fireEvent.click(inRow('会社', '直す'));
    expect(field('会社（英語）')).toHaveFocus();
    expect(field('会社（英語）')).toHaveAccessibleDescription(question);
    type(field('会社（英語）'), 'すずめ', 'Escape');
    fireEvent.click(inRow('会社', 'このままでいい'));
    await waitFor(() => expect(row('会社')).not.toHaveTextContent(question));
  });
});

test('what is on no line stands last, with the way to give it a place', async () => {
  await withCard(`${SATO}\n毎月第一金曜日`);
  expect(names().at(-1)).toBe('のせない');
  expect(row('のせない')).toHaveTextContent('毎月第一金曜日');
  const choice = within(row('のせない')).getByRole('combobox', { name: /毎月第一金曜日/ });
  fireEvent.change(choice, { target: { value: 'dept' } });
  await waitFor(() => expect(namesIn('部署')[0]).toMatch(/毎月第一金曜日（おもての部署）を直す$/));
  expect(names()).not.toContain('のせない');
});

describe('where a line of the list may end', () => {
  /** With | where it may, and in [ ] what stays on one line. */
  const ends = (text: string) => {
    const { container } = render(<p>{wrap(text)}</p>);
    expect(container).toHaveTextContent(text);
    return container
      .firstElementChild!.innerHTML.replaceAll('<wbr>', '|')
      .replaceAll('<span>', '[')
      .replaceAll('</span>', ']');
  };

  test.each([
    // a long address only behind @ . / - _, and nowhere inside a word
    ['claire.dubois-roche@atelier-example.com', 'claire.|dubois-|roche@|atelier-|example.|com'],
    ['https://www.example.co.jp/shop_list/', 'https://|www.|example.|co.|jp/|shop_|list/'],
    ['サイト：example.com/kitchen/studio', 'サイト：example.|com/|kitchen/|studio'],
    // one that fits on a line goes to the next one in one piece
    ['sato@example.jp', 'sato@example.jp'],
    // and a number stays together
    ['〒150-0041 東京都渋谷区神南0-0-0', '〒[150-0041] 東京都渋谷区神南[0-0-0]'],
    ['TEL:03-0000-0000/FAX:03-0000-0001', 'TEL:[03-0000-0000]/FAX:[03-0000-0001]'],
    [
      '連絡先：佐藤 健一、+81 90-0000-0000、kenichi@mihon.example.jp',
      '連絡先：佐藤 健一、+81 [90-0000-0000]、kenichi@|mihon.|example.|jp',
    ],
    ['Donaudampfschifffahrtsgesellschaft', 'Donaudampfschifffahrtsgesellschaft'],
  ])('%s', (text, said) => expect(ends(text)).toBe(said));

  test('in the rows, and in what is on none', async () => {
    await withCard(`${SATO}\n資料は https://files.example.com/kitchen/studio まで`);
    for (const name of ['メール', 'のせない'])
      expect(row(name).querySelectorAll('wbr').length).toBeGreaterThan(2);
  });
});

test('a piece says what one chooses for it: where on the card, and not where one meets', async () => {
  await withCard(`${SATO}\n毎月第一金曜日`);
  const [first] = within(row('のせない')).getAllByRole<HTMLOptionElement>('option');
  expect(first).toHaveTextContent(/^のせる場所を選ぶ$/);
  expect(first.selected).toBe(true);
});

describe('the focus stays near what was answered, and doesn’t go back to the first row', () => {
  const places = () =>
    within(row('のせない')).queryAllByRole('combobox', { name: /をのせる場所$/ });
  const put = (choice: HTMLElement, value: string) => {
    choice.focus();
    fireEvent.change(choice, { target: { value } });
  };

  test('one piece after the other, and after the last one the row above', async () => {
    await withCard(`${SATO}\n毎月第一金曜日\nはてな一\nはてな二`);
    const [, second, third] = places();
    expect(third).toBeDefined();
    put(second, 'dept');
    await waitFor(() => expect(third).toHaveFocus());
    put(third, 'title');
    await waitFor(() => expect(places()).toEqual([document.activeElement]));
    put(places()[0], 'sns');
    expect(names()).not.toContain('のせない');
    await waitFor(() => expect(inRow('サイト', /おもての/)).toHaveFocus());
  });

  test('those that are shown on demand', async () => {
    await withCard(`${SATO}\nはてな一\nはてな二\nはてな三\nはてな四\nはてな五`);
    const more = within(row('のせない')).getByRole('button', { name: /行も見る$/ });
    more.focus();
    fireEvent.click(more);
    await waitFor(() => expect(places()[0]).toHaveFocus());
    expect(places().length).toBeGreaterThan(3);
  });

  test('the last answer to a question about a piece', async () => {
    await withCard('株式会社みほん\n課長\n佐藤 健一\nあおぞら会\nsato@example.jp');
    const question = within(row('のせない')).getByRole('group', { name: /は何ですか？$/ });
    const dept = within(question).getByRole('button', { name: '部署' });
    dept.focus();
    fireEvent.click(dept);
    expect(names()).not.toContain('のせない');
    await waitFor(() => expect(inRow('メール', /おもての/)).toHaveFocus());
  });
});

test('a card that is not ready says why at the end, and nothing else', async () => {
  await open();
  network.fails = () => true;
  theirs.copied = SATO;
  press('コピーした署名を貼る');
  await waitFor(() =>
    expect(step3()).toHaveTextContent('インターネットにつながりません。まだ確かめられません')
  );
  expect(screen.queryByRole('list', { name: '名刺に印刷する文字' })).toBeNull();
  // asked for all the same, and it can't be had: that is said at the button
  press('この内容でダウンロード');
  await waitFor(() =>
    expect(note()).toHaveTextContent(/^インターネットにつながりません。つながったら/)
  );
  // when the network is back nobody has to press anything for the sentence to go
  delete network.fails;
  fireEvent(window, new Event('online'));
  await waitFor(() => expect(proof()).toBeInTheDocument());
  expect(note()).toHaveTextContent(/^$/);
  expect(theirs.saved).toEqual([]);
});

describe('on a phone', () => {
  const into = jest.fn();
  beforeEach(() => {
    into.mockClear();
    Element.prototype.scrollIntoView = function (options) {
      into(this.hasAttribute('data-card'), options);
    };
    theirs.isTouch = true;
  });
  afterAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });
  const toTheTop = [true, expect.objectContaining({ block: 'start' })];

  test('the card goes to the top for every correction: the keyboard covers the lower half', async () => {
    await withCard();
    into.mockClear();
    fireEvent.click(await line(/^会社：/));
    expect(field('会社')).toHaveFocus();
    expect(into).toHaveBeenLastCalledWith(...toTheTop);
    type(field('会社'), '', 'Escape');
    into.mockClear();
    fireEvent.click(inRow('肩書き', /^課長/));
    expect(into).toHaveBeenLastCalledWith(...toTheTop);
  });

  test('on a computer nothing moves that is in sight', async () => {
    theirs.isTouch = false;
    await withCard();
    into.mockClear();
    fireEvent.click(await line(/^会社：/));
    expect(into).not.toHaveBeenCalled();
  });

  test('an automatic word gets its button, and what isn’t there yet its field', async () => {
    await withCard(HANA);
    only('両面を1つのPDFに');
    fireEvent.click(inRow('会社', 'うらの会社を入れる'));
    expect(field('会社（英語）')).toHaveFocus();
    signature().focus();
    type(field('会社（英語）'), '', 'Escape');
  });
});

describe('a browser inside another app', () => {
  const sheet = jest.fn<Promise<void>, [ShareData]>();
  const before = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent')!;
  beforeAll(() => {
    for (const [key, value] of Object.entries({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0',
      maxTouchPoints: 5,
      canShare: () => true,
      share: sheet,
    }))
      Object.defineProperty(navigator, key, { value, configurable: true });
  });
  afterAll(() => {
    for (const key of ['userAgent', 'maxTouchPoints', 'canShare', 'share'])
      delete (navigator as unknown as Record<string, unknown>)[key];
    Object.defineProperty(Navigator.prototype, 'userAgent', before);
  });
  beforeEach(() => sheet.mockReset().mockResolvedValue());

  test('hands the file on with its yellow button', async () => {
    await withCard();
    const send = button(/^アプリに送る/);
    const get = button('この内容でダウンロード');
    expect(send).toHaveClass('btn-sign');
    expect(get).toHaveClass('btn-quiet');
    expect(send.compareDocumentPosition(get)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(send);
    await waitFor(() =>
      expect(note()).toHaveTextContent('「meishi-kenichi-sato.pdf」をアプリに渡しました。')
    );
  });

  test('never says that something was downloaded', async () => {
    await withCard();
    press('この内容でダウンロード');
    await waitFor(() => expect(theirs.saved).toHaveLength(1));
    await waitFor(() =>
      expect(note()).toHaveTextContent(/^アプリの中のブラウザでは、保存できたか/)
    );
    expect(step3()).not.toHaveTextContent('ダウンロードしました');
    expect(note()).not.toHaveAttribute('data-done');
    expect(button(/^アプリに送る/)).toHaveClass('btn-sign');
  });
});
