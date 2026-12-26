/**
 * Movement that shows where a word went: from the text onto the card, from one
 * shape to the next, from one side to the other. Nobody has to wait for it,
 * and people who asked for less motion get none.
 */
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

export const isCalm = (): boolean =>
  typeof matchMedia !== 'function' ||
  matchMedia('(prefers-reduced-motion: reduce)').matches ||
  typeof Element.prototype.animate !== 'function';

const linesIn = (paper: Element) => [...paper.querySelectorAll<SVGGElement>('g[data-f]')];

/** The middle of every line on the card, in the page's pixels, seen from the card's corner. */
export type Spots = Map<string, [x: number, y: number]>;

export function spotsOf(paper: Element): Spots {
  const from = paper.getBoundingClientRect();
  const spots: Spots = new Map();
  for (const line of linesIn(paper)) {
    const box = line.getBoundingClientRect();
    const name = line.dataset.f!;
    if (!spots.has(name))
      spots.set(name, [
        box.left + box.width / 2 - from.left - from.width / 2,
        box.top + box.height / 2 - from.top - from.height / 2,
      ]);
  }
  return spots;
}

/** Each line moves from where it was in the last shape to where it is now. */
export function morph(paper: Element, was: Spots) {
  if (isCalm()) return;
  const now = spotsOf(paper);
  const svg = paper.querySelector('svg');
  if (!svg) return;
  // a transform inside the picture counts in millimetres
  const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
  const seen = new Set<string>();
  for (const line of linesIn(paper)) {
    const name = line.dataset.f!;
    const [from, to] = [was.get(name), now.get(name)];
    if (seen.has(name) || !from || !to || !scale) continue;
    seen.add(name);
    const [x, y] = [(from[0] - to[0]) / scale, (from[1] - to[1]) / scale];
    line.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
      duration: 420,
      easing: EASE,
    });
  }
  for (const shape of paper.querySelectorAll('svg > path:not(:first-child)'))
    shape.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}

/**
 * Every word that was understood flies from the text to its line on the card.
 * `labels` is an empty layer over the page's tool; the flying words live there.
 */
export function fly(marks: readonly HTMLElement[], paper: Element, layer: HTMLElement) {
  if (isCalm()) return;
  const origin = layer.getBoundingClientRect();
  const window = marks[0]?.closest('[data-window]')?.getBoundingClientRect();
  const seen = new Set<string>();
  let count = 0;
  for (const mark of marks) {
    const name = mark.dataset.f!;
    const line = linesIn(paper).find(({ dataset }) => dataset.f === name);
    const from = mark.getClientRects()[0];
    if (seen.has(name) || !line || !from) continue;
    // a word that is scrolled out of the text field has no place to start from
    if (window && (from.top < window.top || from.bottom > window.bottom)) continue;
    seen.add(name);
    const to = line.getBoundingClientRect();
    const label = document.createElement('span');
    label.textContent = mark.textContent;
    layer.append(label);
    const scale = Math.max(0.6, Math.min(1, to.height / 20));
    const [x, y] = [from.left - origin.left - 5, from.top - origin.top];
    const endX = to.left - origin.left + (to.width - label.offsetWidth * scale) / 2;
    const endY = to.top - origin.top + (to.height - label.offsetHeight * scale) / 2;
    const end = `translate(${endX}px, ${endY}px) scale(${scale})`;
    const timing = { duration: 760, delay: 60 + 55 * count++ };
    label.animate(
      [
        { transform: `translate(${x}px, ${y}px)`, opacity: 1, easing: EASE },
        { transform: end, opacity: 1, offset: 0.74 },
        { transform: end, opacity: 0 },
      ],
      { ...timing, fill: 'both' }
    ).onfinish = () => label.remove();
    line.animate([{ opacity: 0 }, { opacity: 0, offset: 0.72 }, { opacity: 1 }], {
      ...timing,
      fill: 'backwards',
    });
  }
}

/** Turn the card over: `change` puts the other side on it while nobody can see it. */
export function flip(card: Element | null, change: () => void) {
  if (!card || isCalm()) return change();
  const at = (degrees: number) => ({ transform: `perspective(1100px) rotateY(${degrees}deg)` });
  card.animate([at(0), at(88)], { duration: 150, easing: 'ease-in' }).onfinish = () => {
    change();
    card.animate([at(-88), at(0)], { duration: 260, easing: EASE });
  };
}
