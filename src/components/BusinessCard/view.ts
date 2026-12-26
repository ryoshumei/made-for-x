/**
 * Where things are on the screen. What is above a step gets higher and lower: an
 * upright shape, one more row in the bar, another text. The step somebody is
 * busy with stays where it is all the same, and in the list of step 3 the row.
 * Not every browser sees to that, so it is switched off (`overflow-anchor` in
 * the styles) and done here.
 */
import { useSyncExternalStore } from 'react';
import { isCalm } from './motion';

/** From here on the styles put both sides of the card beside each other in step 3. */
const WIDE = '(min-width: 1024px)';
const onWidth = (tell: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', tell);
  return () => query.removeEventListener('change', tell);
};
/** Whether each side has a column of its own, as wide as the window is now. */
export const useColumns = (): boolean =>
  useSyncExternalStore(
    onWidth,
    () => window.matchMedia(WIDE).matches,
    () => false
  );

/**
 * The step or the row that was used last, and how far down in the tool it was.
 * Then the same of what stands above the row, from the nearest on: with the last
 * answer the row itself goes, and what was above it is what stays in its place.
 */
let used: { part: Element; top: number }[] = [];
const upFrom = (part: Element): Element[] => {
  const list = part.matches('[data-row]') && part.parentElement;
  if (!list) return [part];
  const rows = [...list.children];
  return [...rows.slice(0, rows.indexOf(part) + 1).reverse(), list];
};

/** Keep the step in use in its place, until the returned function is called. */
export function keepPlace(tool: HTMLElement): () => void {
  used = [];
  if (!('ResizeObserver' in window)) return () => {};

  const topOf = (part: Element) =>
    part.getBoundingClientRect().top - tool.getBoundingClientRect().top;
  const hold = (step: Element | null) => {
    const parts = step && tool.contains(step) ? upFrom(step) : [];
    used = parts.map((part) => ({ part, top: topOf(part) }));
  };
  /** Moves the page as far as what is in use has moved. */
  const settle = (isTurned = false) => {
    const held = used.find(({ part }) => part.isConnected);
    if (!held) return;
    const more = topOf(held.part) - held.top;
    hold(held.part);
    if (more && !isTurned) window.scrollBy(0, more);
  };
  const onUse = ({ type, target }: Event) => {
    const step = (target as Element).closest('[data-row], section');
    // the focus may go on to the next button when everything has just moved
    if (step && step === used[0]?.part) return;
    // … or to another row, when this one is gone
    if (type === 'focusin') settle();
    hold(step);
  };
  let { width } = tool.getBoundingClientRect();
  const watch = new ResizeObserver(() => {
    const now = tool.getBoundingClientRect().width;
    // a phone that is turned moves everything anyway
    const isTurned = now !== width;
    width = now;
    settle(isTurned);
  });

  document.addEventListener('pointerdown', onUse, true);
  document.addEventListener('focusin', onUse);
  for (const part of tool.querySelectorAll('section, [data-card]')) watch.observe(part);
  return () => {
    document.removeEventListener('pointerdown', onUse, true);
    document.removeEventListener('focusin', onUse);
    watch.disconnect();
  };
}

const gently = (): ScrollBehavior => (isCalm() ? 'auto' : 'smooth');

/** Bring something into view, if it isn't: just so far, or to the top of the screen. */
export function show(element: HTMLElement, block: 'nearest' | 'start' = 'nearest') {
  const { top, bottom } = element.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight) element.scrollIntoView({ block, behavior: gently() });
}

/** Bring two things into view, or the first one alone if there is no room for both. */
export function showBoth(first: HTMLElement, second: HTMLElement) {
  const [one, two] = [first, second].map((element) => element.getBoundingClientRect());
  const both = { top: Math.min(one.top, two.top), bottom: Math.max(one.bottom, two.bottom) };
  const { top, bottom } = both.bottom - both.top > window.innerHeight ? one : both;
  const way = top < 0 ? Math.floor(top) : Math.max(0, Math.ceil(bottom - window.innerHeight));
  if (way) window.scrollBy({ top: way, behavior: gently() });
}

/** An explanation that was opened at the lower edge of a phone has its words below it. */
export const unfold = ({ currentTarget }: { currentTarget: HTMLDetailsElement }) => {
  if (currentTarget.open) show(currentTarget);
};

/** On to the card: it is what somebody looks at now. */
export function reveal(card: HTMLElement) {
  used = [];
  show(card, 'start');
}

/**
 * The card at the top of the screen, whether all of it was in view or not: a
 * phone's keyboard is about to cover the lower half, and the browser would push
 * the card out at the top to keep the field in sight.
 */
export function raise(card: HTMLElement) {
  used = [];
  card.scrollIntoView({ block: 'start', behavior: gently() });
}

/** Back to a row of the list, as far down on the screen as it was when somebody left it. */
export function comeBack(row: HTMLElement, top: number) {
  const way = row.getBoundingClientRect().top - top;
  if (way) window.scrollBy({ top: way, behavior: gently() });
}
