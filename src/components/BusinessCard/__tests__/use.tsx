/** Somebody in front of the page: what they see, what they press, and what their browser does. */
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { EXAMPLES } from '../examples';
import { asked, fetchFromDisk, network } from './site';

export const SATO = EXAMPLES[0].text;

/** What their device does, and what they have got from the page. */
export const theirs: {
  /** What the clipboard holds. An error is what a browser throws that doesn't hand it over. */
  copied: string | Error;
  isTouch: boolean;
  /** Their window has room for two columns. */
  isWide: boolean;
  saved: { file: File; name: string }[];
} = { copied: '', isTouch: false, isWide: false, saved: [] };

/** Who wants to know when the window gets wider or narrower. */
const watching = new Set<() => void>();
export function resize(isWide: boolean) {
  theirs.isWide = isWide;
  for (const tell of watching) tell();
}

/** Once in every file of tests: a browser as jsdom isn't one, and a new tab for each test. */
export function aBrowser() {
  // the first card of a file loads everything, and a busy computer takes its time for that
  jest.setTimeout(20_000);
  beforeAll(() => {
    // cards come when they are made, not when a test lets them
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
    Object.assign(window, {
      matchMedia: (query: string) => ({
        matches: query.includes('coarse')
          ? theirs.isTouch
          : query.includes('min-width: 1024px') && theirs.isWide,
        addEventListener: (_: string, tell: () => void) => watching.add(tell),
        removeEventListener: (_: string, tell: () => void) => watching.delete(tell),
      }),
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        readText: async () => {
          if (theirs.copied instanceof Error) throw theirs.copied;
          return theirs.copied;
        },
      },
    });
    // jsdom has no screen to scroll on, and can neither make addresses for files nor follow them
    Element.prototype.scrollIntoView = () => {};
    let file: File;
    URL.createObjectURL = (made) => {
      file = made as File;
      return 'blob:card';
    };
    URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = function () {
      theirs.saved.push({ file, name: this.download });
    };
  });

  beforeEach(() => {
    sessionStorage.clear();
    Object.assign(theirs, { copied: '', isTouch: false, isWide: false, saved: [] });
    asked.length = 0;
    delete network.fails;
    delete network.wait;
  });
}

/** A tab in which nobody has done anything yet, on a slow line: the reader is on its way. */
export function openEarly() {
  globalThis.fetch = fetchFromDisk as typeof fetch;
  let Page!: typeof import('../index').default;
  let tool!: typeof import('../tool');
  jest.isolateModules(() => {
    // the page and the test have to share one React
    jest.doMock('react', () => React);
    jest.doMock('react-dom', () => ReactDOM);
    Page = jest.requireActual('../index').default;
    tool = jest.requireActual('../tool');
  });
  return { ...render(<Page />), reader: tool.bringReader() };
}

/** The same with everything the page needs. */
export async function open() {
  const page = openEarly();
  await page.reader;
  return page;
}

export const button = (name: string | RegExp) => screen.getByRole('button', { name });
export const press = (name: string | RegExp) => fireEvent.click(button(name));
export const field = (name: string | RegExp) =>
  screen.getByRole<HTMLInputElement>('textbox', { name });
export const signature = () => field('メールの署名');
/** A line of the large card, by what a screen reader says. */
export const line = (name: string | RegExp) =>
  within(screen.getByRole('group', { name: /^名刺の(?:おもて|うら)/ })).findByRole('button', {
    name,
  });

/** One of the three steps with everything in it. */
export const step = (n: number) => screen.getByRole('region', { name: RegExp(`^ステップ${n}`) });
export const step3 = () => step(3);
/** What will be printed, line by line, and what is asked about each line. */
export const proof = () => screen.getByRole('list', { name: '名刺に印刷する文字' });
/** One line of it, by its name. */
export const row = (name: string) =>
  within(proof()).getByText(name, { selector: '[data-row] > span:first-child' }).closest('li')!;

/** Both sides are there, and nothing is in the way. */
export const ready = () =>
  waitFor(() => expect(step3()).toHaveTextContent('印刷の決まりに合っています'));

/** The sentence under the buttons: what became of the file. */
export const note = () => document.querySelector('#card-file-note');

/** This text, pasted with the button. */
export async function pasteIt(text: string) {
  theirs.copied = text;
  press('コピーした署名を貼る');
  await waitFor(() => expect(signature()).toHaveValue(text));
}
export async function withCard(text: string = SATO) {
  const page = await open();
  await pasteIt(text);
  await ready();
  return page;
}

/** What a screen reader says by itself. */
export const aloud = () => screen.getAllByRole('status').map(({ textContent }) => textContent);

/** What somebody does who types: the letters, then a key. */
export function type(into: HTMLElement, text: string, key?: string) {
  fireEvent.focus(into);
  fireEvent.input(into, { target: { value: text } });
  if (key) fireEvent.keyDown(into, { key });
}

/** How many pages the file has. */
export const pagesIn = (file: File) =>
  new Promise<number>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).match(/\/Type *\/Page\b/g)?.length ?? 0);
    reader.readAsText(file, 'latin1');
  });
