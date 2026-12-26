/** The step somebody is busy with stays where it is, whatever the card does. */
import { keepPlace, reveal, show, showBoth } from '../view';

/** Boxes on a screen that jsdom doesn't lay out. */
function put(tag: string, box: { top: number; width?: number; height: number }, into?: Element) {
  const element = (into ?? document.body).appendChild(document.createElement(tag));
  const at = { width: 390, ...box };
  element.getBoundingClientRect = () =>
    ({ ...at, left: 0, right: at.width, bottom: at.top + at.height }) as DOMRect;
  element.scrollIntoView = jest.fn();
  return { element, at };
}

let resized: () => void;
let stop: () => void;
const scrollBy = jest.fn();

beforeAll(() => {
  Object.assign(window, {
    scrollBy,
    ResizeObserver: class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect() {}
    },
    matchMedia: () => ({ matches: false }),
  });
});
beforeEach(() => scrollBy.mockClear());
afterEach(() => {
  stop?.();
  document.body.replaceChildren();
});

/** Three things below each other, as on a phone: the box for the text, the card, the file. */
function page() {
  const tool = put('div', { top: 0, height: 1200 });
  const [text, card, file] = [
    ['section', 0, 200],
    ['div', 200, 400],
    ['section', 600, 500],
  ].map(([tag, top, height]) =>
    put(tag as string, { top: top as number, height: height as number }, tool.element)
  );
  card.element.dataset.card = '';
  const [above, below] = [text, file].map(({ element }) =>
    element.appendChild(document.createElement('button'))
  );
  stop = keepPlace(tool.element);
  /** The card gets higher, and what is below it moves down. */
  const grow = (more: number) => {
    card.at.height += more;
    file.at.top += more;
    resized();
  };
  return { tool, card, file, above, below, grow };
}
const touch = (element: HTMLElement) =>
  element.dispatchEvent(new Event('pointerdown', { bubbles: true }));

test('a button under the card stays under the finger', () => {
  const { below, grow } = page();
  touch(below);
  grow(46);
  expect(scrollBy).toHaveBeenLastCalledWith(0, 46);
  grow(-46);
  expect(scrollBy).toHaveBeenLastCalledWith(0, -46);
});

test('so does a field that somebody types in', () => {
  const { below, grow } = page();
  below.focus();
  grow(46);
  expect(scrollBy).toHaveBeenCalledWith(0, 46);
});

test('also when the button goes with its line, and the focus on to the next one', () => {
  const { card, file, below } = page();
  const next = file.element.appendChild(document.createElement('button'));
  touch(below);
  below.focus();
  card.at.height -= 4;
  file.at.top -= 4;
  below.remove();
  next.focus();
  resized();
  expect(scrollBy).toHaveBeenCalledWith(0, -4);
});

test('it is the place on the page that counts: whoever scrolls is not sent back', () => {
  const { tool, file, below, grow } = page();
  touch(below);
  for (const { at } of [tool, file]) at.top -= 300;
  resized();
  expect(scrollBy).not.toHaveBeenCalled();
  grow(46);
  expect(scrollBy).toHaveBeenCalledWith(0, 46);
});

test('nothing moves for somebody who uses the card, or what is above or beside it', () => {
  const { card, above, below, grow } = page();
  grow(46); // nobody has touched anything
  touch(below);
  touch(card.element);
  grow(46);
  touch(below);
  touch(above);
  grow(46);
  touch(below);
  touch(document.body);
  grow(46);
  expect(scrollBy).not.toHaveBeenCalled();
});

describe('the list of step 3, when a row goes with its last answer', () => {
  /** The box with what is on no line, and under it the list, whose last row holds the same. */
  function list() {
    const tool = put('div', { top: 0, height: 1200 });
    const box = put('section', { top: 0, height: 300 }, tool.element);
    const step = put('section', { top: 300, height: 500 }, tool.element);
    const all = put('ul', { top: 320, height: 160 }, step.element);
    const rows = [320, 360, 400, 440].map((top) => {
      const row = put('li', { top, height: 40 }, all.element);
      row.element.dataset.row = String(top);
      return { ...row, button: row.element.appendChild(document.createElement('button')) };
    });
    stop = keepPlace(tool.element);
    /** Answered: the row goes, and the box above gets shorter by as much as that. */
    const answer = (row: (typeof rows)[number], less = 86) => {
      row.element.remove();
      box.at.height -= less;
      for (const { at } of [step, all, ...rows]) at.top -= less;
    };
    return { rows, all, answer };
  }

  test('the rows above it stay where they are', () => {
    const { rows, answer } = list();
    touch(rows[3].button);
    answer(rows[3]);
    resized();
    expect(scrollBy.mock.calls).toEqual([[0, -86]]);
    // and so they do when the piece comes in as a line of its own, further up
    for (const { at } of rows.slice(1)) at.top += 40;
    resized();
    expect(scrollBy.mock.calls).toEqual([
      [0, -86],
      [0, 40],
    ]);
  });

  test('also when the focus has gone on to another row before that', () => {
    for (const next of [0, 2]) {
      scrollBy.mockClear();
      const { rows, answer } = list();
      rows[3].button.focus();
      answer(rows[3]);
      rows[next].button.focus();
      resized();
      expect(scrollBy.mock.calls).toEqual([[0, -86]]);
      stop();
    }
  });

  test('two rows at once: the next one above them counts', () => {
    const { rows, answer } = list();
    touch(rows[3].button);
    answer(rows[3], 50);
    answer(rows[2], 36);
    resized();
    expect(scrollBy.mock.calls).toEqual([[0, -86]]);
  });

  test('the first row: the list begins where it did, and what is below moves up', () => {
    const { rows, answer } = list();
    touch(rows[0].button);
    answer(rows[0], 0);
    for (const { at } of rows.slice(1)) at.top -= 40;
    resized();
    expect(scrollBy).not.toHaveBeenCalled();
  });
});

test('what is said under a button at the lower edge comes into sight, and no further', () => {
  const said = put('p', { top: window.innerHeight - 10, height: 22 });
  show(said.element);
  const justSoFar = expect.objectContaining({ block: 'nearest' });
  expect(said.element.scrollIntoView).toHaveBeenCalledWith(justSoFar);
  const seen = put('p', { top: 300, height: 22 });
  show(seen.element);
  expect(seen.element.scrollIntoView).not.toHaveBeenCalled();
});

test('what is in the way comes into sight, and with it the reason if there is room', () => {
  const room = window.innerHeight;
  const wayTo = (first: [number, number], second: [number, number]) => {
    scrollBy.mockClear();
    const [one, two] = [first, second].map(
      ([top, height]) => put('p', { top, height }).element as HTMLElement
    );
    showBoth(one, two);
    return scrollBy.mock.calls[0]?.[0].top;
  };
  expect(wayTo([100, 80], [room - 60, 40])).toBeUndefined();
  expect(wayTo([100, 80], [room - 10, 40])).toBe(30);
  expect(wayTo([-20, 80], [room - 100, 40])).toBe(-20);
  // too far from each other for this window: then it is the first one that counts
  expect(wayTo([-20, 80], [room - 10, 40])).toBe(-20);
  expect(wayTo([20, 80], [room - 10, 40])).toBeUndefined();
});

test('nor on the way to the card, or when the phone is turned', () => {
  const { tool, card, below, grow } = page();
  touch(below);
  card.at.top = -300;
  reveal(card.element);
  expect(card.element.scrollIntoView).toHaveBeenCalled();
  grow(46);
  touch(below);
  tool.at.width = 844;
  grow(200);
  expect(scrollBy).not.toHaveBeenCalled();
});
