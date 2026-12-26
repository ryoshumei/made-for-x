/** The page as somebody uses it: by what is written on it, with a keyboard, with bad luck. */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { asked, network } from './site';
import {
  SATO,
  aBrowser,
  aloud,
  button,
  field,
  line,
  note,
  open,
  openEarly,
  pagesIn,
  press,
  proof,
  row,
  signature,
  step,
  step3,
  theirs,
  type,
  withCard,
} from './use';

jest.mock('../BusinessCard.module.css', () => ({ __esModule: true, default: {} }));
aBrowser();

test('an empty page shows a card, says what to do, and has no file yet', async () => {
  await open();
  expect(button('コピーした署名を貼る')).toBeEnabled();
  expect(signature()).toHaveAccessibleDescription('署名がなければ、1行ずつ書いてください。');
  expect(screen.getByAltText(/^名刺の例：株式会社みほん/)).toBeInTheDocument();
  expect(button('入稿用PDFをダウンロード')).toBeDisabled();
  const heads = screen.getAllByRole('heading', { level: 2 }).map((head) => head.textContent);
  expect(heads).toEqual([
    'ステップ1：署名を貼る（いまのステップ）',
    'ステップ2：かたちを選ぶ',
    'ステップ3：入稿用PDFにする',
  ]);
  const shapes = within(screen.getByRole('group', { name: '名刺のかたち' })).getAllByRole('radio');
  expect(shapes).toHaveLength(6);
  expect(screen.queryByRole('group', { name: /^名刺の(?:おもて|うら)/ })).toBeNull();
});

describe('ways to put the text in', () => {
  test('the button reads the clipboard', async () => {
    await withCard();
    for (const name of [
      '会社：株式会社みほん。直す',
      '部署：営業部。直す',
      '肩書き：課長。直す',
      '名前：佐藤 健一。直す',
      '電話：03-0000-0000。直す',
      '携帯：090-0000-0000。直す',
      'メール：k.sato@example.co.jp。直す',
      'サイト：example.co.jp。直す',
    ])
      expect(await line(name)).toBeInTheDocument();
    expect(screen.getAllByRole('status')[0]).toBeInTheDocument();
    expect(button('貼りかえる')).toBeInTheDocument();
  });

  test('so does a paste anywhere on the page', async () => {
    await open();
    fireEvent.paste(document.body, { clipboardData: { getData: () => SATO } });
    expect(await line(/^名前：佐藤 健一/)).toBeInTheDocument();
    expect(signature()).toHaveValue(SATO);
  });

  test('an example', async () => {
    await open();
    press('海外の名前');
    expect(await line(/^名前：陳 美玲/)).toBeInTheDocument();
    expect(signature()).toHaveAccessibleDescription(/^例です。/);
  });

  test('line by line, without any signature', async () => {
    await open();
    type(signature(), '山田 花子');
    expect(await line(/^名前：山田 花子/)).toBeInTheDocument();
  });

  test('a clipboard the browser doesn’t hand over: the field is next', async () => {
    await open();
    theirs.copied = new DOMException('no', 'NotAllowedError');
    press('コピーした署名を貼る');
    await waitFor(() => expect(signature()).toHaveFocus());
    expect(signature()).toHaveAccessibleDescription('Ctrl+V か ⌘V で貼ってください。');
    expect(aloud()).toContain('Ctrl+V か ⌘V で貼ってください。');
  });

  test('and on a phone, where there is no such key', async () => {
    theirs.isTouch = true;
    await open();
    theirs.copied = new DOMException('no', 'NotAllowedError');
    press('コピーした署名を貼る');
    await waitFor(() => expect(signature()).toHaveFocus());
    expect(signature()).toHaveAccessibleDescription('下の枠を長押しして、貼ってください。');
  });

  test('an empty clipboard: what to do first is said, and the button is still in use', async () => {
    await open();
    button('コピーした署名を貼る').focus();
    press('コピーした署名を貼る');
    await waitFor(() => expect(aloud()).toContain('先に、署名の文字をコピーしてください。'));
    expect(signature()).toHaveAccessibleDescription('先に、署名の文字をコピーしてください。');
    expect(button('コピーした署名を貼る')).toHaveFocus();
    // pressed again, it is said again
    press('コピーした署名を貼る');
    expect(aloud()).not.toContain('先に、署名の文字をコピーしてください。');
    await waitFor(() => expect(aloud()).toContain('先に、署名の文字をコピーしてください。'));
    type(signature(), '山田 花子');
    expect(aloud()).not.toContain('先に、署名の文字をコピーしてください。');
  });

  test('a long mail, of which only the end with the signature is kept: that is said', async () => {
    await open();
    theirs.copied = `${'お世話になっております。\n'.repeat(400)}\n${SATO}`;
    press('コピーした署名を貼る');
    await waitFor(() => expect(aloud()).toContain('署名のまわりの 2,000 文字だけ残しました。'));
    expect(signature()).toHaveAccessibleDescription('署名のまわりの 2,000 文字だけ残しました。');
  });

  test('one letter more than there is room for: the text stays, and it is said', async () => {
    await open();
    const full = `山田 花子\n${'あ'.repeat(1994)}`;
    type(signature(), full);
    type(signature(), `${full}い`);
    expect(signature()).toHaveValue(full);
    expect(signature()).toHaveAccessibleDescription('ここに入るのは 2,000 文字までです。');
    expect(aloud()).toContain('ここに入るのは 2,000 文字までです。');
  });

  test('nothing is said to be read when nothing was, and the step isn’t done', async () => {
    await open();
    const step = screen.getByRole('heading', { name: /^ステップ1/ });
    type(signature(), '毎週水曜日はお休みです');
    expect(signature()).toHaveAccessibleDescription('まだ読みとれる行がありません。');
    expect(step).toHaveTextContent('いまのステップ');
    type(signature(), '毎週水曜日はお休みです\nmail@example.co.jp');
    expect(signature()).toHaveAccessibleDescription('下線のところを読みとりました。');
    expect(step).not.toHaveTextContent('いまのステップ');
  });

  test('a line nobody can place is shown, and can be put somewhere', async () => {
    await withCard(`${SATO}\n毎月第一金曜日`);
    const choice = within(step(1)).getByRole('combobox', { name: /毎月第一金曜日/ });
    fireEvent.change(choice, { target: { value: 'dept' } });
    expect(await line(/^部署：.*毎月第一金曜日/)).toBeInTheDocument();
  });
});

describe('one line of the card', () => {
  test('into it, Enter, and back where one was', async () => {
    await withCard();
    fireEvent.click(await line(/^肩書き：課長/));
    expect(field('肩書き')).toHaveFocus();
    expect(field('肩書き')).toHaveValue('課長');
    type(field('肩書き'), '部長', 'Enter');
    expect(screen.queryByRole('textbox', { name: '肩書き' })).toBeNull();
    const again = await line(/^肩書き：/);
    expect(again).toHaveFocus();
    await waitFor(() => expect(again).toHaveAccessibleName('肩書き：部長。直す'));
    // and the text one came with is as it was
    expect(signature()).toHaveValue(SATO);
  });

  test('Escape takes back what was typed', async () => {
    await withCard();
    fireEvent.click(await line(/^肩書き：課長/));
    type(field('肩書き'), '部', 'Escape');
    expect(await line('肩書き：課長。直す')).toHaveFocus();
  });

  test('Enter that only settles kana leaves the field open', async () => {
    await withCard();
    fireEvent.click(await line(/^会社：/));
    fireEvent.keyDown(field('会社'), { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field('会社'), { key: 'Enter', keyCode: 229 });
    expect(field('会社')).toHaveFocus();
  });

  test('says what else changes with it', async () => {
    await withCard();
    fireEvent.click(await line(/^メール：/));
    expect(field('メール')).toHaveAccessibleDescription('うらも、いっしょに変わります。');
    type(field('メール'), 'sato@example.jp', 'Enter');
    press('うら（英語）');
    expect(await line('メール：sato@example.jp。直す')).toBeInTheDocument();
  });

  test('the seal is one of them: it says on both sides what somebody writes', async () => {
    await withCard();
    fireEvent.click(screen.getByRole('radio', { name: '印' }));
    fireEvent.click(await line('印：佐藤。直す'));
    expect(field('印')).toHaveValue('佐藤');
    expect(field('印')).toHaveAccessibleDescription(
      '6文字までです。うらの印も、いっしょに変わります。'
    );
    // the shape is made for it
    expect(screen.queryByRole('button', { name: 'のせない' })).toBeNull();
    type(field('印'), '健', 'Enter');
    expect(await line('印：健。直す')).toHaveFocus();
    press('うら（英語）');
    fireEvent.click(await line('印：健。直す'));

    type(field('印'), '');
    expect(field('印')).toHaveAccessibleDescription('空のままなら、名前からつけます。');
    expect(field('印')).toHaveAttribute('placeholder', '佐藤');
    // another shape has none
    fireEvent.click(screen.getByRole('radio', { name: '余白' }));
    expect(screen.queryByRole('textbox', { name: '印' })).toBeNull();
  });

  test('too much for the seal: that is said, and leads back to it', async () => {
    await withCard();
    fireEvent.click(screen.getByRole('radio', { name: '印' }));
    fireEvent.click(await line('印：佐藤。直す'));
    type(field('印'), 'みほんデザイン', 'Enter');
    await waitFor(() => expect(row('印')).toHaveTextContent('直す：印が入りきりません'));
    fireEvent.click(within(row('印')).getByRole('button', { name: '短くする' }));
    expect(field('印')).toHaveFocus();
  });

  test('left out, it can come back from where it went', async () => {
    await withCard();
    fireEvent.click(await line(/^携帯：/));
    press('のせない');
    expect(button('携帯をのせる')).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole('button', { name: /^携帯：/ })).toBeNull());
    press('携帯をのせる');
    expect(await line(/^携帯：090-0000-0000/)).toBeInTheDocument();
  });

  test('a line that isn’t there yet is chosen by its name', async () => {
    await withCard();
    fireEvent.change(screen.getByRole('combobox', { name: '直す行を選ぶ' }), {
      target: { value: 'fax' },
    });
    expect(field('FAX')).toHaveFocus();
    expect(field('FAX')).toHaveAttribute('placeholder', '例 03-0000-0001');
    type(field('FAX'), '03-0000-0001', 'Enter');
    expect(await line('FAX：03-0000-0001。直す')).toBeInTheDocument();
  });
});

describe('right under the card', () => {
  /** What is said or offered there, and not in step 3. */
  const here = (found: HTMLElement[]) => found.filter((one) => !step3().contains(one));

  test('what is in the way, and the ways out', async () => {
    await withCard();
    fireEvent.click(await line(/^肩書き：課長/));
    type(field('肩書き'), '課長ⲁ', 'Enter');
    const what = /^肩書きの「ⲁ」は、ここにある書体では印刷できません$/;
    await waitFor(() => expect(here(screen.queryAllByText(what))).toHaveLength(1));
    expect(screen.queryByText('名刺の文字を押すと、直せます。')).toBeNull();

    const [out] = here(screen.getAllByRole('button', { name: 'のせない' }));
    out.focus();
    fireEvent.click(out);
    expect(await screen.findByText('名刺の文字を押すと、直せます。')).toBeVisible();
    expect(screen.queryAllByText(what)).toHaveLength(0);
    // who came by keyboard is still in the bar
    expect(screen.getByRole('combobox', { name: '直す行を選ぶ' })).toHaveFocus();
    expect(button('肩書きをのせる')).toBeInTheDocument();
  });

  test('the other side’s trouble is not said beside this one', async () => {
    await open();
    type(signature(), SATO.replace('Mihon Inc.', 'Mihon ⲁ Inc.'));
    await line(/^名前：佐藤 健一/);
    const what = /^うらの会社の「ⲁ」は、/;
    await within(step3()).findByText(what);
    expect(here(screen.queryAllByText(what))).toHaveLength(0);
    press('うら（英語）');
    await waitFor(() => expect(here(screen.queryAllByText(what))).toHaveLength(1));
  });

  test('somebody who has only just begun to type has done nothing wrong', async () => {
    await open();
    type(signature(), '小');
    expect(await screen.findByText('まだ名刺にのせる行がありません。')).toBeVisible();
    expect(here(screen.queryAllByRole('button', { name: '名前を入れる' }))).toHaveLength(0);
  });
});

describe('the English side', () => {
  const dotted = () => within(proof()).queryAllByRole('button', { name: /自動の英語/ });

  test('the guesses are gone through one after the other', async () => {
    await withCard();
    expect(dotted()).toHaveLength(3);
    expect(step3()).toHaveTextContent('点線は、自動でつけた英語です。');
    press('うら（英語）');
    fireEvent.click(await line(/^部署：Sales Department。自動の英語です。確かめる/));
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      const input = document.activeElement as HTMLInputElement;
      seen.push(`${input.getAttribute('aria-label')} ${input.value}`);
      expect(input).toHaveAccessibleDescription(/^自動の英語です。/);
      press('これでOK');
    }
    expect(seen).toEqual([
      '部署（英語） Sales Department',
      '肩書き（英語） Manager',
      '住所（英語） 3F, 0-0-0 Jinnan, Shibuya-ku, Tokyo 150-0041, Japan',
    ]);
    await waitFor(() => expect(dotted()).toHaveLength(0));
    expect(step3()).not.toHaveTextContent('点線');
  });

  test('on a phone a guess gets its button, not the keyboard', async () => {
    theirs.isTouch = true;
    await withCard();
    press('うら（英語）');
    fireEvent.click(await line(/^肩書き：Manager。自動の英語です。確かめる/));
    expect(button('これでOK')).toHaveFocus();
  });
});

test('the small pictures beside the file show their side large', async () => {
  await withCard();
  press('うら（英語）を大きく見る');
  expect(await line(/^名前：Kenichi Sato/)).toBeInTheDocument();
  expect(button('うら（英語）')).toHaveAttribute('aria-pressed', 'true');
});

test('a code with nothing to hold stays off, and it says why', async () => {
  await withCard('山田 花子\nイラストレーター');
  press('QR');
  await waitFor(() =>
    expect(screen.getByText(/^QRコードに入れるサイト・メール・電話がありません/)).toBeVisible()
  );
  expect(button('QR')).toHaveAttribute('aria-pressed', 'false');
});

describe('the file', () => {
  const file = /^この内容でダウンロード$/;

  test('is called after the person, and the page says where it went', async () => {
    await withCard();
    press(file);
    await waitFor(() => expect(theirs.saved).toHaveLength(1));
    expect(theirs.saved[0].name).toBe('meishi-kenichi-sato.pdf');
    expect(theirs.saved[0].file.type).toBe('application/pdf');
    expect(theirs.saved[0].file.size).toBeGreaterThan(10_000);
    await waitFor(() =>
      expect(note()).toHaveTextContent(/^「meishi-kenichi-sato.pdf」をダウンロードしました。/)
    );
    expect(button('もう一度ダウンロード')).toBeEnabled();
    expect(screen.getByRole('heading', { name: /^ステップ3：.*（完了）$/ })).toBeInTheDocument();

    // what was saved is not what is on the card any more
    fireEvent.click(await line(/^肩書き：課長/));
    type(field('肩書き'), '部長', 'Enter');
    await waitFor(() => expect(button(file)).toBeEnabled());
  });

  test('asked for before the back is made, it has both sides all the same', async () => {
    await open();
    type(signature(), SATO); // while somebody types, the back waits for a pause
    await line(/^名前：佐藤 健一/);
    press(file);
    await waitFor(() => expect(theirs.saved).toHaveLength(1));
    expect(await pagesIn(theirs.saved[0].file)).toBe(2);
    await waitFor(() =>
      expect(note()).toHaveTextContent(/^「meishi-kenichi-sato.pdf」をダウンロードしました。/)
    );
    expect(button('もう一度ダウンロード')).toBeEnabled();
  });

  test('asked for before the text is read, it has what the page offers a moment later', async () => {
    openEarly();
    type(signature(), SATO);
    const early = button(file);
    fireEvent.click(early);
    // nobody knows yet that there is something for the back
    expect(screen.getByRole('radio', { name: 'おもてだけ' })).toBeChecked();
    await waitFor(() => expect(theirs.saved).toHaveLength(1));
    expect(await pagesIn(theirs.saved[0].file)).toBe(2);
    expect(screen.getByRole('radio', { name: '両面を1つのPDFに' })).toBeChecked();
    await waitFor(() => expect(button('もう一度ダウンロード')).toBe(early));
  });

  test('and when the back turns out to have a fault, the button leads there', async () => {
    await open();
    type(signature(), SATO.replace('Mihon Inc.', 'Mihon ⲁ Inc.'));
    await line(/^名前：佐藤 健一/);
    press(file);
    await screen.findByText(/^うらの会社の「ⲁ」は、ここにある書体では印刷できません/);
    await waitFor(() =>
      expect(within(row('会社')).getByRole('button', { name: '直す' })).toHaveFocus()
    );
    expect(theirs.saved).toHaveLength(0);
    expect(screen.queryByText(/^PDFを作れませんでした/)).toBeNull();
  });

  test('two files: one button is lit after the other', async () => {
    await withCard();
    fireEvent.click(screen.getByRole('radio', { name: '両面を別々のPDFに' }));
    expect(button('おもてのPDFをダウンロード')).toHaveClass('btn-sign');
    expect(button('うらのPDFをダウンロード')).not.toHaveClass('btn-sign');
    press('おもてのPDFをダウンロード');
    await waitFor(() => expect(button('うらのPDFをダウンロード')).toHaveClass('btn-sign'));
    press('うらのPDFをダウンロード');
    await waitFor(() => expect(theirs.saved).toHaveLength(2));
    expect(theirs.saved.map(({ name }) => name)).toEqual([
      'meishi-kenichi-sato-front.pdf',
      'meishi-kenichi-sato-back.pdf',
    ]);
  });

  test('is not made while something is in the way, and the button leads there', async () => {
    await withCard();
    fireEvent.click(await line(/^肩書き：課長/));
    type(field('肩書き'), '課長ⲁ', 'Enter');
    await within(step3()).findByText(/^肩書きの「ⲁ」は、ここにある書体では/);
    expect(button(file)).toHaveAttribute('aria-disabled', 'true');
    expect(button(file)).toHaveAccessibleDescription(/^赤い印のところを直すと、/);
    press(file);
    expect(within(row('肩書き')).getByRole('button', { name: '直す' })).toHaveFocus();
    expect(theirs.saved).toHaveLength(0);
  });
});

describe('with a keyboard nobody is sent back to the top of the page', () => {
  /** Press what has the focus, as Enter does. */
  const enter = (thing: HTMLElement) => {
    thing.focus();
    fireEvent.click(thing);
  };

  test('an example, clearing the text, and bringing it back', async () => {
    await open();
    enter(button('会社員'));
    await waitFor(() => expect(button('貼りかえる')).toHaveFocus());
    enter(button('消す'));
    await waitFor(() => expect(button('コピーした署名を貼る')).toHaveFocus());
    enter(button('元に戻す'));
    await waitFor(() => expect(button('貼りかえる')).toHaveFocus());
    expect(signature()).toHaveValue(SATO);
  });

  test('what was in the way is out of it: its row stays, with the way back', async () => {
    await withCard('Nora Bell\nManager\nSales Department\nExample Inc.\nnora@example.com');
    fireEvent.click(await line(/^部署：Sales Department/));
    type(field('部署'), 'Salesⲁ', 'Enter');
    fireEvent.click(await line(/^肩書き：Manager/));
    type(field('肩書き'), 'Managerⲁ', 'Enter');
    for (const name of ['部署', '肩書き']) {
      await waitFor(() => expect(row(name)).toHaveTextContent('印刷できません'));
      enter(within(row(name)).getByRole('button', { name: 'のせない' }));
      await waitFor(() => expect(button(`おもての${name}をのせる`)).toHaveFocus());
    }
    expect(step3()).toHaveTextContent('印刷の決まりに合っています');
  });

  test('a line that was never there: Escape takes it away again, with the next card', async () => {
    await withCard('佐藤 健一\n03-0000-0000');
    fireEvent.change(screen.getByRole('combobox', { name: '直す行を選ぶ' }), {
      target: { value: 'title' },
    });
    type(field('肩書き'), '課長');
    const there = await line(/^肩書き：課長/);
    fireEvent.keyDown(field('肩書き'), { key: 'Escape' });
    await waitFor(() => expect(there).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: '直す行を選ぶ' })).toHaveFocus()
    );
  });

  test('a line that comes back to the card', async () => {
    await withCard();
    fireEvent.click(await line(/^肩書き：課長/));
    press('のせない');
    const back = button('肩書きをのせる');
    expect(back).toHaveFocus();
    enter(back);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: '直す行を選ぶ' })).toHaveFocus()
    );
  });

  test('lines that find their place one by one', async () => {
    await withCard('佐藤 健一\n03-0000-0000\nはてな一\nはてな二');
    const places = () => within(step(1)).queryAllByRole('combobox', { name: /をのせる場所$/ });
    const count = places().length;
    expect(count).toBeGreaterThan(0);
    for (let left = count - 1; left >= 0; left--) {
      const [first] = places();
      first.focus();
      fireEvent.change(first, { target: { value: left % 2 ? 'dept' : 'title' } });
      await waitFor(() => expect(places()).toHaveLength(left));
      await waitFor(() => expect(left ? places()[0] : button('貼りかえる')).toHaveFocus());
    }
  });

  test('the small pictures, tried once more', async () => {
    await open();
    network.fails = (path) => /shippori/.test(path);
    type(signature(), SATO);
    const hint = await screen.findByText(/^他のかたちを読み込めませんでした/);
    delete network.fails;
    enter(within(hint).getByRole('button', { name: 'もう一度試す' }));
    await waitFor(() => expect(hint).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('radio', { name: '余白' })).toHaveFocus());
  });

  test('who went away by themselves is left alone', async () => {
    await withCard();
    const first = await line(/^肩書き：課長/);
    first.focus();
    first.blur();
    type(signature(), SATO.replace('営業部 課長\n', ''));
    await waitFor(() => expect(first).not.toBeInTheDocument());
    await new Promise((done) => setTimeout(done, 20));
    expect(document.body).toHaveFocus();
  });
});

test('on a phone a pasted text closes the keyboard, and the focus stays nearby', async () => {
  Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
  try {
    await open();
    signature().focus();
    fireEvent.paste(signature(), { clipboardData: { getData: () => SATO } });
    fireEvent.input(signature(), { target: { value: SATO }, inputType: 'insertFromPaste' });
    await line(/^名前：佐藤 健一/);
    expect(button('貼りかえる')).toHaveFocus();
  } finally {
    delete (navigator as { maxTouchPoints?: number }).maxTouchPoints;
  }
});

describe('bad luck', () => {
  test('no network: it is said, the text stays, and it goes on when it is back', async () => {
    await open();
    network.fails = () => true;
    theirs.copied = SATO;
    press('コピーした署名を貼る');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/^インターネットにつながりません。/);
    expect(signature()).toHaveValue(SATO);
    delete network.fails;
    fireEvent.click(within(alert).getByRole('button', { name: 'もう一度試す' }));
    expect(await line(/^名前：佐藤 健一/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('nobody has to press anything when the network is back', async () => {
    await open();
    network.fails = () => true;
    theirs.copied = SATO;
    press('コピーした署名を貼る');
    await screen.findByRole('alert');
    delete network.fails;
    fireEvent(window, new Event('online'));
    expect(await line(/^名前：佐藤 健一/)).toBeInTheDocument();
  });

  test('also when it is back a moment before the page has given up', async () => {
    await open();
    let giveUp = () => {};
    const isOver = new Promise<void>((done) => (giveUp = done));
    // what is asked for now is lost, and nobody has said so yet
    network.wait = () => isOver.then(() => Promise.reject(new TypeError('Failed to fetch')));
    theirs.copied = SATO;
    press('コピーした署名を貼る');
    await waitFor(() => expect(signature()).toHaveValue(SATO));
    delete network.wait;
    fireEvent(window, new Event('online'));
    await act(async () => giveUp());
    expect(await line(/^名前：佐藤 健一/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('a reload by accident', async () => {
    const { unmount } = await withCard();
    unmount();
    await open();
    expect(await line(/^名前：佐藤 健一/)).toBeInTheDocument();
    expect(signature()).toHaveValue(SATO);
  });
});

test('what was typed is in this tab and nowhere else', async () => {
  await withCard();
  expect(localStorage).toHaveLength(0);
  expect(document.cookie).toBe('');
  expect(asked.join(' ')).not.toMatch(/佐藤|sato|0000|example/i);
});

describe('inside an app', () => {
  const agent = jest.spyOn(navigator, 'userAgent', 'get');
  afterAll(() => agent.mockRestore());

  test('LINE has a way out into the phone’s own browser', async () => {
    agent.mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/15.19.0'
    );
    await open();
    const link = screen.getByRole('link', { name: 'いつものブラウザで開く' });
    expect(link).toHaveAttribute('href', '?openExternalBrowser=1');
  });

  test('elsewhere the menu is the way, and in a browser nothing is said', async () => {
    agent.mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0) AppleWebKit/605.1.15 Instagram'
    );
    (await open()).unmount();
    expect(screen.queryByText(/アプリの中のブラウザ/)).toBeNull();
    await open();
    expect(screen.getByText(/^アプリの中のブラウザでは/)).toBeInTheDocument();
  });
});
