/**
 * Between a press and its release nothing may move: the button would no longer
 * be under the finger, and the press would get no answer. What comes by itself
 * in that moment, a card or a question, waits for the click.
 */

/** Not every hand is quick. Who holds on for longer than this wants something else. In ms. */
const LONGEST = 2000;
/** A phone sends the click a little after the finger has left. */
const CLICK = 100;

const waiting: (() => void)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function holdFor(time: number) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    for (const go of waiting.splice(0)) go();
  }, time);
}

if (typeof window !== 'undefined') {
  const on = (type: string, act: (event: Event) => void) =>
    window.addEventListener(type, act, true);
  const endIn = (time: number) => () => {
    if (timer !== undefined) holdFor(time);
  };
  on('pointerdown', () => holdFor(LONGEST));
  on('pointerup', endIn(CLICK));
  on('click', endIn(0));
  on('pointercancel', endIn(0)); // it became a scroll
  // a list that opened under the mouse keeps the release for itself. A field that is
  // left by this very press reports a change too, and that ends nothing
  on('change', ({ target }) => target instanceof HTMLSelectElement && endIn(0)());
}

/** Resolves as soon as nothing is being pressed. */
export const still = (): Promise<void> =>
  timer === undefined ? Promise.resolve() : new Promise((done) => waiting.push(done));
