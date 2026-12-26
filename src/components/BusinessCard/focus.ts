import { useEffect, type RefObject } from 'react';

/** Something with `data-next` around what has the focus, and the other parts of it, from the nearest on. */
interface Place {
  at: HTMLElement;
  others: Element[];
}

/** What comes next there. In a list it is in the nearest of the others: the first may be far off the screen. */
function nextIn({ at, others }: Place): HTMLElement | undefined {
  const near = at.matches('ul') ? others.filter((part) => part.isConnected) : [];
  return [...near, at].flatMap(
    (part) => part.querySelector<HTMLElement>(at.dataset.next!) ?? []
  )[0];
}

/**
 * A button goes away when its work is done, sometimes only once the next card
 * is there. Browsers then send the focus back to the top of the page. Here it
 * goes to what comes next in the same place: `data-next` on an element says
 * which of the things in it that is. The innermost one that has something left
 * decides.
 */
export function useFocusKept(root: RefObject<HTMLElement>) {
  useEffect(() => {
    const whole = root.current;
    if (!whole) return;
    let last: { gone: Element; places: Place[] } | undefined;

    const onFocusIn = ({ target }: FocusEvent) => {
      const places: Place[] = [];
      let part = target as Element;
      for (let at = part.parentElement; at && at !== whole; part = at, at = at.parentElement) {
        if (!at.dataset.next) continue;
        const parts = [...at.children];
        const i = parts.indexOf(part);
        places.push({ at, others: [...parts.slice(i + 1), ...parts.slice(0, i).reverse()] });
      }
      last = { gone: target as Element, places };
    };
    // whoever leaves by themselves isn't followed
    const onFocusOut = ({ target }: FocusEvent) =>
      queueMicrotask(() => {
        const left = target as Element;
        if (last?.gone === left && left.isConnected && document.activeElement !== left)
          last = undefined;
      });
    const watch = new MutationObserver(() => {
      if (!last || last.gone.isConnected || document.activeElement !== document.body) return;
      const [next] = last.places
        .filter(({ at }) => at.isConnected)
        .flatMap((at) => nextIn(at) ?? []);
      last = undefined;
      next?.focus({ preventScroll: true });
    });

    whole.addEventListener('focusin', onFocusIn);
    whole.addEventListener('focusout', onFocusOut);
    watch.observe(whole, { childList: true, subtree: true });
    return () => {
      whole.removeEventListener('focusin', onFocusIn);
      whole.removeEventListener('focusout', onFocusOut);
      watch.disconnect();
    };
  }, [root]);
}
