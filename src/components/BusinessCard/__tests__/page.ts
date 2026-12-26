/** The page without its components: a fresh one for every test, in the same tab. */
import { stylesFor } from '@/lib/business-card';
import { fetchFromDisk } from './site';

/** The first page of a file loads everything, and a busy computer takes its time for that. */
const PATIENCE = 20_000;
jest.setTimeout(PATIENCE);

export type Page = typeof import('../tool') &
  typeof import('../checks') &
  typeof import('../rows') & {
    /** What step 3 asks, and what it says is in the way. */
    texts: () => string[];
  };

/** A page as it is on a slow line: it can be used, and the reader is still on its way. */
export function openEarly(): Page {
  globalThis.fetch = fetchFromDisk as typeof fetch;
  let page!: Page;
  jest.isolateModules(() => {
    page = {
      ...jest.requireActual('../tool'),
      ...jest.requireActual('../checks'),
      ...jest.requireActual('../rows'),
    } as Page;
  });
  page.texts = () => page.checksOf(page.useTool.getState()).map(({ text }) => text);
  return page;
}

/** A page that has everything it needs. */
export async function openPage(): Promise<Page> {
  const page = openEarly();
  await page.bringReader();
  return page;
}

/** Gives up before Jest does: a test that is given up on would go on inside the next one. */
export async function until(isTrue: () => unknown): Promise<void> {
  const end = Date.now() + PATIENCE * 0.8;
  while (!isTrue() && Date.now() < end) await new Promise((done) => setTimeout(done, 5));
  expect(isTrue()).toBeTruthy();
}

/** Both sides and all the small pictures are there and belong to the newest text. */
export async function allMade({ useTool, isFresh, cardOf }: Page): Promise<void> {
  await until(() => {
    const state = useTool.getState();
    const small = Object.entries(state.cards).filter(([key]) => key.endsWith(state.side));
    return (
      isFresh(cardOf(state, 'front')) &&
      isFresh(cardOf(state, 'back')) &&
      small.filter(([, made]) => isFresh(made)).length === stylesFor(state.resolved.person).length
    );
  });
}

/** What a card says on one line, letter by letter. */
export const drawn = (
  { cardOf, useTool }: Page,
  field: string,
  side: 'front' | 'back' = 'front'
): string | undefined =>
  cardOf(useTool.getState(), side)
    ?.card.shapes.filter((s) => s.kind === 'text' && s.field === field && !s.isLabel)
    .flatMap((s) => s.letters)
    .join('');
