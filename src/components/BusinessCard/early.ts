/**
 * The first seconds on a slow line: the page can be seen, and its scripts are
 * still on their way. What somebody types into the box the browser keeps by
 * itself. A press on a button would be lost, and so would the shape they pick,
 * so a few lines come with the page: they read the clipboard while the press
 * still counts, remember any other choice, and say that it was heard.
 */
export interface Early {
  /** The button that was pressed last. */
  button?: HTMLButtonElement;
  /** What the clipboard holds, when the button that asks for it was the last one. */
  copied?: Promise<string>;
  /** What was picked, by the name of the choice: the shape, the colour. */
  picks: Record<string, string>;
  stop(): void;
}

declare global {
  interface Window {
    cardEarly?: Early;
  }
}

/** Goes into the page as text, so it must not use anything from around it. */
export function listen() {
  const early = { picks: {} } as Early;
  const forget = () => {
    early.button = early.copied = undefined;
  };
  const onInput = ({ target }: Event) => {
    const { type, name, value } = target as HTMLInputElement;
    if (type === 'radio') early.picks[name] = value;
    // somebody goes on by hand
    else forget();
  };
  const onClick = ({ target }: Event) => {
    const button = (target as Element).closest<HTMLButtonElement>('[data-tool] button');
    if (!button || button.disabled) return;
    forget();
    document.querySelector('[data-tool]')!.setAttribute('data-early', '');
    if (!button.hasAttribute('data-paste')) {
      early.button = button;
      return;
    }
    const { clipboard } = navigator;
    early.copied = clipboard ? clipboard.readText() : Promise.reject(new Error('No clipboard'));
    early.copied.then(
      (text) => {
        const box = document.querySelector<HTMLTextAreaElement>('#card-text')!;
        if (window.cardEarly === early && early.copied && text.trim()) box.value = text;
      },
      () => {} // the page asks again, and says what to do instead
    );
  };
  document.addEventListener('input', onInput, true);
  document.addEventListener('click', onClick, true);
  early.stop = () => {
    document.removeEventListener('input', onInput, true);
    document.removeEventListener('click', onClick, true);
  };
  window.cardEarly = early;
}
export const EARLY = `(${listen})()`;

/** The page is ready, and takes over what was done until now. */
export function takeOver(): Partial<Early> {
  const { cardEarly: early } = window;
  delete window.cardEarly;
  early?.stop();
  document.querySelector('[data-tool]')!.removeAttribute('data-early');
  return early ?? {};
}
