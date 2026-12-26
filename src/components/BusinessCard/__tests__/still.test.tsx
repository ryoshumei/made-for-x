/** Between a press and its release nothing moves, whatever arrives in that moment. */
import { fireEvent } from '@testing-library/react';
import { EXAMPLES } from '../examples';
import { still } from '../still';
import { allMade, drawn, openPage, until } from './page';
import { asked } from './site';

const SATO = EXAMPLES[0].text;
const begin = () => fireEvent.pointerDown(document.body);
const end = () => {
  fireEvent.pointerUp(document.body);
  fireEvent.click(document.body);
};
const time = (ms: number) => new Promise((done) => setTimeout(done, ms));

describe('waiting for the click', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.runAllTimers();
    jest.useRealTimers();
  });
  /** Whether what waits may go on, this long after the last thing that happened. */
  const goes = async (after: number) => {
    let isOver = false;
    void still().then(() => (isOver = true));
    await jest.advanceTimersByTimeAsync(after);
    return isOver;
  };

  test('nobody presses anything: at once', async () => {
    expect(await goes(0)).toBe(true);
    end();
    expect(await goes(0)).toBe(true);
  });

  test('a press: after the click, which a phone sends a little later', async () => {
    begin();
    expect(await goes(500)).toBe(false);
    fireEvent.pointerUp(document.body);
    expect(await goes(60)).toBe(false);
    fireEvent.click(document.body);
    expect(await goes(0)).toBe(true);
  });

  test('a press without a click, and one that becomes a scroll', async () => {
    begin();
    fireEvent.pointerUp(document.body);
    expect(await goes(100)).toBe(true);
    begin();
    fireEvent.pointerCancel(document.body);
    expect(await goes(0)).toBe(true);
  });

  test('something chosen from a list, which tells nobody that the mouse was let go', async () => {
    const element = (tag: string) => document.body.appendChild(document.createElement(tag));
    begin();
    // the field that this press leaves
    fireEvent(element('textarea'), new Event('change', { bubbles: true }));
    expect(await goes(500)).toBe(false);
    fireEvent(element('select'), new Event('change', { bubbles: true }));
    expect(await goes(0)).toBe(true);
  });

  test('nobody waits forever for a finger that stays', async () => {
    begin();
    expect(await goes(1999)).toBe(false);
    expect(await goes(1)).toBe(true);
  });
});

describe('the cards', () => {
  beforeEach(() => {
    sessionStorage.clear();
    asked.length = 0;
  });

  test('come after the click, all of them', async () => {
    const page = await openPage();
    page.paste(SATO);
    begin();
    const changed = jest.fn();
    page.useTool.subscribe(changed);
    await until(() => asked.some((path) => path.startsWith('/card-fonts/')));
    await time(400);
    expect(changed).not.toHaveBeenCalled();
    end();
    await allMade(page);
    expect(drawn(page, 'name')?.replace(' ', '')).toBe('佐藤健一');
  });

  test('never come when that press cleared the text', async () => {
    const page = await openPage();
    page.paste(SATO);
    begin();
    await time(400);
    fireEvent.pointerUp(document.body);
    page.clear();
    fireEvent.click(document.body);
    await time(200);
    expect(page.useTool.getState()).toMatchObject({ cards: {}, shown: undefined });
  });
});
