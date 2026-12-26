/** Where the page has to ask, or can't promise something: what it says then, and what an answer does. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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
  ready,
  row,
  signature,
  step3,
  theirs,
  type,
  withCard,
} from './use';

jest.mock('../BusinessCard.module.css', () => ({ __esModule: true, default: {} }));
aBrowser();

const RIKO = '小春日和制作室\n三枝 莉子\n03-0000-0000\nriko@example.jp';
const REN = '株式会社つむぎ堂\n営業部\n入江 蓮\n06-0000-0000\nren@example.com';

/** The bar under the card. */
const bar = () => screen.getByRole('combobox', { name: '直す行を選ぶ' }).closest('div')!;
/** A question under the card, with its answers. */
const asked = async (question: string) => {
  await waitFor(() => expect(bar()).toHaveTextContent(question));
  return within(within(bar()).getByRole('group', { name: question }));
};
/** The same question in step 1, where the answer stays open to change. */
const choice = (name: string) => within(screen.getByRole('group', { name }));
/** Everything on the large card, as a screen reader says it. */
const lines = () =>
  within(screen.getByRole('group', { name: /^名刺の(?:おもて|うら)/ }))
    .getAllByRole('button')
    .map((one) => one.getAttribute('aria-label')!.replace(/。.*$/, ''));
const step = (n: number) => screen.getByRole('heading', { name: RegExp(`^ステップ${n}`) });
/** What a row of the list says, on either side. */
const namesOf = (one: HTMLElement) =>
  [...one.querySelectorAll('[data-side] [translate=no]')].map(({ textContent }) => textContent);

describe('a text that leaves something open', () => {
  test('two people: one question, and never the facts of both', async () => {
    await withCard(`${RIKO}\n\n${REN}`);
    const question = await asked('どちらの名刺を作りますか？');
    expect(lines()).toEqual([
      '会社：小春日和制作室',
      '名前：三枝 莉子',
      '電話：03-0000-0000',
      'メール：riko@example.jp',
    ]);
    fireEvent.click(question.getByRole('button', { name: '入江 蓮' }));
    await line('名前：入江 蓮。直す');
    expect(lines()).toEqual([
      '会社：株式会社つむぎ堂',
      '部署：営業部',
      '名前：入江 蓮',
      '電話：06-0000-0000',
      'メール：ren@example.com',
    ]);
    // the answer was given, and can be another one
    expect(bar()).not.toHaveTextContent('どちらの名刺');
    const people = choice('名刺にする人');
    expect(people.getByRole('radio', { name: '入江 蓮' })).toBeChecked();
    fireEvent.click(people.getByRole('radio', { name: '三枝 莉子' }));
    expect(await line('名前：三枝 莉子。直す')).toBeInTheDocument();
  });

  test('two offices: the address and its number come together', async () => {
    await withCard(
      '株式会社つむぎ堂\n入江 蓮\n【東京】〒150-0041 東京都渋谷区神南0-0-0\nTEL 03-0000-0000\n【大阪】〒530-0001 大阪府大阪市北区梅田0-0-0\nTEL 06-0000-0000'
    );
    const question = await asked('どちらの住所をのせますか？');
    expect(lines()).toContain('電話：03-0000-0000');
    fireEvent.click(question.getByRole('button', { name: /大阪/ }));
    await line('電話：06-0000-0000。直す');
    expect(lines().join()).toMatch(/大阪府大阪市北区梅田/);
    expect(lines().join()).not.toMatch(/渋谷|03-0000/);
  });

  test('which one is the name: the pieces are the answers', async () => {
    await withCard('こもれび\nあかり\n090-0000-0000');
    const question = await asked('お名前はどれですか？');
    expect(question.getAllByRole('button').map((one) => one.textContent)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^こもれび/), 'あかり'])
    );
    fireEvent.click(question.getByRole('button', { name: 'あかり' }));
    expect(await line('名前：あかり。直す')).toBeInTheDocument();
    // the other one is not lost: now it is the one that is asked about
    fireEvent.click(
      (await asked('「こもれび」は何ですか？')).getByRole('button', { name: /^会社・お店/ })
    );
    expect(await line('会社：こもれび。直す')).toBeInTheDocument();
  });

  test.each([
    // a shop called like a family, a family no list has, one of two that can both be the firm,
    // and a word that belongs to the firm or is somebody's first name
    ['鮨 中川', '会社', ['鮨', '鮨 中川'], 1, '', '中川'],
    ['(株)みほん　東風谷', '会社', ['(株)みほん', '(株)みほん 東風谷'], 1, '', '東風谷'],
    ['青葉 株式会社 高木', '会社', ['青葉 株式会社', '株式会社 高木'], 0, '高木', '青葉'],
    ['(株)みほん ソラ 佐藤', '会社', ['(株)みほん ソラ', '(株)みほん'], 0, '佐藤', 'ソラ 佐藤'],
    ['株式会社みほん　東風谷部長', '肩書き', ['部長', '東風谷部長'], 1, '', '東風谷'],
  ])('%s: only the person knows who that is', async (text, name, readings, first, by, then) => {
    await withCard(`${text}\n03-0000-0000`);
    const question = `${name}は、どちらが正しいですか？`;
    const who = () => row('名前').querySelector('[translate=no]')?.textContent ?? '';
    const says = (i: number) => expect(namesOf(row(name))).toContain(readings[i]);
    await asked(question);
    // in the row it is about both readings are to be pressed, and what the card says now is marked
    const answers = within(row(name)).getByRole('group', { name: question });
    const buttons = within(answers).getAllByRole('button');
    expect(buttons.map((one) => one.textContent)).toEqual(
      readings.map((one, i) => (i === first ? `${one}（いまの名刺）` : one))
    );
    says(first);
    expect(who()).toBe(by);
    fireEvent.click(buttons[1 - first]);
    await waitFor(() => expect(who()).toBe(then));
    says(1 - first);
    expect(proof()).not.toHaveTextContent(question);
    // and it stays open to change
    const radio = (i: number) => choice(name).getByRole('radio', { name: readings[i] });
    expect(radio(1 - first)).toBeChecked();
    fireEvent.click(radio(first));
    await waitFor(() => expect(who()).toBe(by));
    says(first);
  });

  test('the country of a number that doesn’t say it', async () => {
    await withCard('Nora Bell\nHibari Studio\n020 0000 0000\nnora@example.com');
    await asked('どの国の電話番号ですか？');
    const countries = within(bar()).getByRole('combobox', { name: '電話番号の国' });
    fireEvent.change(countries, { target: { value: 'GB' } });
    await waitFor(() => expect(bar()).not.toHaveTextContent('どの国'));
    // the front has it as it was typed, and the back as one dials it from anywhere
    press('うら（英語）');
    expect(await line('電話：+44 20 0000 0000。直す')).toBeInTheDocument();
    // it stays open to change in step 1, for as long as it is the person's answer
    expect(screen.getByRole('combobox', { name: '電話番号の国' })).toHaveValue('GB');
  });

  test('step 3 asks the same above its lines, and has the file all the same', async () => {
    await withCard(`${RIKO}\n\n${REN}`);
    const [first] = within(proof()).getAllByRole('listitem');
    expect(first).toHaveTextContent(/^確認：どちらの名刺を作りますか？/);
    expect(button('この内容でダウンロード')).not.toHaveAttribute('aria-disabled');
    fireEvent.click(within(first).getByRole('button', { name: '入江 蓮' }));
    await line('名前：入江 蓮。直す');
    await waitFor(() => expect(proof()).not.toHaveTextContent('どちらの名刺'));
    expect(proof()).toHaveTextContent('ren@example.com');
    expect(proof()).not.toHaveTextContent('riko@example.jp');
  });

  test('somebody who is typing is asked when they pause', async () => {
    await open();
    type(signature(), 'こもれび\nあかり\n090-0000-0000');
    await line('携帯：090-0000-0000。直す');
    await ready();
    const isAsked = () => bar().textContent!.includes('お名前は');
    expect(isAsked()).toBe(false);
    expect(screen.queryByRole('group', { name: '名前' })).toBeNull();
    // nothing may move while they press something else: only what they pressed ends the wait
    fireEvent.blur(signature());
    expect(isAsked()).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: '四隅' }));
    expect(screen.getByRole('group', { name: '名前' })).toBeInTheDocument();
    await waitFor(() => expect(isAsked()).toBe(true));
    // one more letter doesn't take the question away again
    type(signature(), 'こもれび\nあかりん\n090-0000-0000');
    expect(screen.getByRole('group', { name: '名前' })).toBeInTheDocument();
    expect(isAsked()).toBe(false);
    await waitFor(() => expect(isAsked()).toBe(true), { timeout: 2000 });
  });
});

describe('what is pasted', () => {
  const picture = { getData: () => '', files: [new File([''], 'card.png')] };

  test('a picture: it is said, and nothing is lost', async () => {
    await withCard();
    fireEvent.paste(signature(), { clipboardData: picture });
    const words = '画像は読めません。文字を貼ってください。';
    expect(signature()).toHaveAccessibleDescription(words);
    expect(signature()).toHaveValue(SATO);
    type(signature(), RIKO);
    expect(signature()).not.toHaveAccessibleDescription(words);
    // beside the box as well
    fireEvent.paste(document.body, { clipboardData: picture });
    expect(signature()).toHaveAccessibleDescription(words);
  });

  test('the same text once more stays in the box', async () => {
    await withCard(RIKO);
    press('貼りかえる');
    await waitFor(() => expect(button('元に戻す')).toBeInTheDocument());
    expect(signature()).toHaveValue(RIKO);
    signature().select();
    fireEvent.paste(signature(), { clipboardData: { getData: () => RIKO, files: [] } });
    fireEvent.input(signature(), { target: { value: RIKO }, inputType: 'insertFromPaste' });
    await new Promise((done) => setTimeout(done, 50));
    expect(signature()).toHaveValue(RIKO);
  });
});

describe('on an iPhone', () => {
  const sheet = jest.fn<Promise<void>, [ShareData]>();
  const before = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent')!;
  beforeAll(() => {
    const has = (what: object) => {
      for (const [key, value] of Object.entries(what))
        Object.defineProperty(navigator, key, { value, configurable: true });
    };
    has({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      canShare: () => true,
      share: sheet,
    });
  });
  afterAll(() => {
    for (const key of ['userAgent', 'maxTouchPoints', 'canShare', 'share'])
      delete (navigator as unknown as Record<string, unknown>)[key];
    Object.defineProperty(Navigator.prototype, 'userAgent', before);
  });
  beforeEach(() => sheet.mockReset().mockResolvedValue());
  const isDone = () => step(3).textContent!.includes('完了');

  test('the yellow button saves the file, and says where it goes', async () => {
    await withCard();
    press('この内容でダウンロード');
    await waitFor(() => expect(theirs.saved).toHaveLength(1));
    // as a PDF it would take the place of the page
    expect(theirs.saved[0].file.type).toBe('application/octet-stream');
    expect(theirs.saved[0].name).toBe('meishi-kenichi-sato.pdf');
    // Safari asks first, and the page doesn't hear the answer
    await waitFor(() =>
      expect(note()).toHaveTextContent(
        '確認が出たら「ダウンロード」を押してください。「meishi-kenichi-sato.pdf」は、「ファイル」アプリの「ダウンロード」に入ります。'
      )
    );
    expect(note()).not.toHaveAttribute('data-done');
    expect(isDone()).toBe(true);
    expect(button('もう一度ダウンロード')).toBeInTheDocument();
  });

  test('the share sheet, closed without choosing: nothing was sent, and the step isn’t done', async () => {
    await withCard();
    sheet.mockRejectedValue(new DOMException('Share canceled', 'AbortError'));
    press(/^アプリに送る/);
    await waitFor(() => expect(note()).toHaveTextContent('まだ送っていません。'));
    expect(isDone()).toBe(false);
    expect(button('この内容でダウンロード')).toBeInTheDocument();
  });

  test('taken by an app: that is all that can be said', async () => {
    await withCard();
    press(/^アプリに送る/);
    await waitFor(() =>
      expect(note()).toHaveTextContent('「meishi-kenichi-sato.pdf」をアプリに渡しました。')
    );
    expect(isDone()).toBe(true);
    // and nothing was downloaded, so not once more
    expect(button('この内容でダウンロード')).toBeInTheDocument();
    const [{ files }] = sheet.mock.calls[0];
    expect(files!.map(({ name, type: kind }) => [name, kind])).toEqual([
      ['meishi-kenichi-sato.pdf', 'application/pdf'],
    ]);
  });

  test('two files go in one', async () => {
    await withCard();
    fireEvent.click(screen.getByRole('radio', { name: '両面を別々のPDFに' }));
    press(/^2つともアプリに送る/);
    await waitFor(() => expect(sheet).toHaveBeenCalledTimes(1));
    expect(sheet.mock.calls[0][0].files!.map(({ name }) => name)).toEqual([
      'meishi-kenichi-sato-front.pdf',
      'meishi-kenichi-sato-back.pdf',
    ]);
    await waitFor(() => expect(isDone()).toBe(true));
  });
});

test('without a network step 3 is grey, and its button is one more try', async () => {
  await open();
  network.fails = () => true;
  theirs.copied = SATO;
  press('コピーした署名を貼る');
  await screen.findByRole('alert');
  expect(step(3)).toHaveClass('text-ink-3');
  const get = button('この内容でダウンロード');
  expect(get).not.toHaveClass('btn-sign');
  expect(step3()).not.toHaveTextContent('印刷の決まりに合っています');
  delete network.fails;
  fireEvent.click(get);
  await waitFor(() => expect(theirs.saved).toHaveLength(1));
});

test('a correction on the card: the text shows what is old in it', async () => {
  await withCard(REN);
  fireEvent.click(await line(/^部署：営業部/));
  type(field('部署'), '広報部', 'Enter');
  const marks = [...document.querySelectorAll('mark[data-is=old]')].map((one) => one.textContent);
  expect(marks).toEqual(['営業部']);
  expect(signature()).toHaveValue(REN);
  expect(signature()).toHaveAccessibleDescription('下線は読みとった行、消し線は直した行です。');
});
