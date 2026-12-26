/**
 * The first seconds on a slow line. The page can be seen, and its scripts are
 * still on their way: nothing somebody does until then is lost.
 */
import { fetchFromDisk } from './site'; // it brings TextEncoder, which the server's half of React needs
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { EARLY } from '../early';

jest.mock('../BusinessCard.module.css', () => ({ __esModule: true, default: {} }));

const RIKO = '小春日和制作室\n三枝 莉子（さえぐさ りこ）\nriko@example.com\n090-0000-0000';
let clipboard: () => Promise<string>;

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  Object.assign(window, {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  });
  Object.defineProperty(navigator, 'clipboard', {
    value: { readText: () => clipboard() },
    configurable: true,
  });
  globalThis.fetch = fetchFromDisk as typeof fetch;
});

let Page: typeof import('../index').default;
let root: HTMLElement;
/** The page as the server sends it, with the few lines that come with it. */
beforeEach(() => {
  sessionStorage.clear();
  clipboard = async () => RIKO;
  jest.isolateModules(() => {
    // the page and the test have to share one React
    jest.doMock('react', () => React);
    jest.doMock('react-dom', () => ReactDOM);
    Page = jest.requireActual('../index').default;
  });
  root = document.body.appendChild(document.createElement('div'));
  root.innerHTML = renderToString(<Page />);
  new Function(EARLY)();
});
afterEach(() => {
  cleanup();
  root.remove();
});
/** The scripts are here. */
const arrive = () => render(<Page />, { container: root, hydrate: true });

const box = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'メールの署名' });
const button = (name: string) => screen.getByRole('button', { name });
const card = () => screen.findByRole('group', { name: /^名刺の(?:おもて|うら)/ });
const line = async (name: string | RegExp) => within(await card()).findByRole('button', { name });
/** The page says that a press was heard. */
const isHeard = () => root.querySelector('[data-tool]')!.hasAttribute('data-early');

test('what was typed or pasted by hand', async () => {
  fireEvent.input(box(), { target: { value: RIKO } });
  expect(isHeard()).toBe(false);
  arrive();
  expect(await line('名前：三枝 莉子。直す')).toBeVisible();
  expect(box()).toHaveValue(RIKO);
});

test('a press on the button that pastes: it is heard, and the clipboard is read at once', async () => {
  fireEvent.click(button('コピーした署名を貼る'));
  expect(isHeard()).toBe(true);
  // the text can be seen before anything can be done with it
  await waitFor(() => expect(box()).toHaveValue(RIKO));
  clipboard = () => Promise.reject(new Error('Too late: nobody has just pressed anything'));
  arrive();
  expect(await line('名前：三枝 莉子。直す')).toBeVisible();
  expect(isHeard()).toBe(false);
  expect(button('貼りかえる')).toBeVisible();
});

test('the same when the browser is still asking whether that is all right', async () => {
  let allow!: (text: string) => void;
  clipboard = () => new Promise((done) => (allow = done));
  fireEvent.click(button('コピーした署名を貼る'));
  arrive();
  allow(RIKO);
  expect(await line('名前：三枝 莉子。直す')).toBeVisible();
});

test.each<[string, () => Promise<string>, RegExp]>([
  ['doesn’t hand it over', () => Promise.reject(new Error('NotAllowedError')), /Ctrl|⌘/],
  ['has nothing', async () => ' ', /^先に、署名の文字を/],
])('a clipboard that %s: what to do instead', async (_, answer, words) => {
  clipboard = answer;
  fireEvent.click(button('コピーした署名を貼る'));
  arrive();
  await waitFor(() => expect(box()).toHaveAccessibleDescription(words));
  expect(box()).toHaveValue('');
});

const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const isPicked = (name: string) => expect(screen.getByRole('radio', { name })).toBeChecked();

test('an example, a shape and a colour', async () => {
  pick('四隅');
  pick('藍');
  fireEvent.click(button('会社員'));
  arrive();
  expect(await line('名前：佐藤 健一。直す')).toBeVisible();
  isPicked('四隅');
  isPicked('藍');
});

test('a shape picked while the text is on its way doesn’t send the text back', async () => {
  let allow!: (text: string) => void;
  clipboard = () => new Promise((done) => (allow = done));
  fireEvent.click(button('コピーした署名を貼る'));
  pick('四隅');
  pick('大きな名前');
  arrive();
  allow(RIKO);
  expect(await line('名前：三枝 莉子。直す')).toBeVisible();
  isPicked('大きな名前');
});

test('only the last press counts, and none once somebody goes on by hand', async () => {
  fireEvent.click(button('コピーした署名を貼る'));
  fireEvent.input(box(), { target: { value: '三枝 莉子\nriko@example.com' } });
  arrive();
  expect(await line('名前：三枝 莉子。直す')).toBeVisible();
  expect(box()).toHaveValue('三枝 莉子\nriko@example.com');
});

test('nothing at all: the page is empty, and hears no press twice', async () => {
  arrive();
  const read = jest.fn(async () => RIKO);
  clipboard = read;
  fireEvent.click(button('コピーした署名を貼る'));
  expect(await line('名前：三枝 莉子。直す')).toBeVisible();
  expect(read).toHaveBeenCalledTimes(1);
});
