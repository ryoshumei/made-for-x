/**
 * Everything the page knows, and everything a person can do on it. The
 * components only show this state and call these functions.
 *
 * What was typed stays in this tab: a copy in sessionStorage survives a
 * reload and goes when the tab is closed. Nothing of it is sent anywhere.
 *
 * The reader of signatures is large, so it comes after the page. A text that is
 * there before it is kept as it is, and read when the reader arrives.
 */
import { create } from 'zustand';
import {
  shorten,
  stylesFor,
  type Choice,
  type Field,
  type InkId,
  type Part,
  type Side,
  type StyleId,
} from '@/lib/business-card';
import {
  EMPTY,
  hide,
  show,
  type Draft,
  type Input,
  type Resolved,
} from '@/lib/business-card/drafts/state';
import { EXAMPLES, isExample } from './examples';
import { EVERY, Press, keyOf, type Content, type Key, type Made, type Trouble } from './press';
import { reload } from './reload';
import { still } from './still';
import type { News } from './words';

/** What goes to the printer: both sides in one file, one file each, or the front alone. */
export type Pages = 'both' | 'apart' | 'front';

/** What is kept while the tab is open. */
interface Kept {
  draft: Draft;
  style: StyleId;
  /** Null for the colour each shape wears by itself. */
  ink: InkId | null;
  qr: boolean;
  /** Null until the person has said so: then it depends on what the back has. */
  pages: Pages | null;
  /** A shape or a colour was picked. */
  isChosen: boolean;
}

export interface Tool extends Kept {
  /** What the draft comes to: the person, and what is on no line. */
  resolved: Resolved;
  /** The text is waiting for the reader. This is what it will be held against. */
  unread: Draft | null;
  side: Side;
  /** Show where the card is cut. */
  guide: boolean;
  /** The line being corrected. */
  line: Field | null;
  /** What was there before the text was cleared or replaced. */
  previous: Draft | null;
  /** The text was written into the empty box, letter by letter. */
  isByHand: boolean;
  /**
   * What was known when somebody began to type, until they pause. Half a word
   * raises questions that the other half answers, so nothing new is asked before.
   */
  before: Resolved | null;
  /** Something to say about the text, or about what was not one. */
  news: News | null;
  cards: Partial<Record<Key, Made>>;
  /** The card that is seen large. It stays until the next one is ready. */
  shown?: Made;
  missing: readonly Key[];
  trouble?: Trouble;
  /** How the next card on show comes in. */
  entrance: 'fly' | 'morph' | null;
}

const START: Kept = {
  ...{ draft: EMPTY, style: 'yohaku', ink: null },
  ...{ qr: false, pages: null, isChosen: false },
};
/** What is known about a text that nobody has read. */
const UNKNOWN: Resolved = {
  ...{ person: {}, at: {}, corrected: [], rest: [], asks: [] },
  wording: { front: {}, back: {} },
};

export const useTool = create<Tool>(() => ({
  ...START,
  ...{ resolved: UNKNOWN, unread: null },
  ...{ side: 'front', guide: false, line: null, previous: null },
  ...{ isByHand: false, before: null, news: null },
  ...{ cards: {}, missing: [], entrance: null },
}));
const { getState: get, setState: set } = useTool;

export const isEmpty = ({ draft, resolved, unread }: Tool): boolean =>
  !draft.text.trim() &&
  !Object.keys(resolved.person).length &&
  !(unread && Object.keys(draft.fixes).length);

export const cardOf = ({ cards, style }: Tool, side: Side): Made | undefined =>
  cards[keyOf(style, side)];

// ---- the reader

type Reader = typeof import('@/lib/business-card/draft');
let reader: Reader | undefined;
let coming: Promise<void> | undefined;

/** Why a script can't be loaded nobody says. Where the site answers, it has a newer version. */
async function reasonNow(): Promise<Trouble> {
  try {
    const { ok } = await fetch(location.pathname, {
      ...{ method: 'HEAD', cache: 'no-store', credentials: 'omit' },
    });
    return ok ? 'gone' : 'offline';
  } catch {
    return 'offline';
  }
}

/**
 * Bring the reader, and let it read what is there already. A page asks for each
 * of its scripts only once: one that was lost on the way comes with a new page.
 */
export function bringReader(isAgain = false): Promise<void> {
  coming ??= import('@/lib/business-card/draft').then(
    async (found) => {
      await still();
      reader = found;
      const { unread, draft } = get();
      if (!unread) return void whenIdle(() => reader!.retype(EMPTY, EXAMPLES[0].text));
      try {
        commit(reading(unread, draft.text));
      } catch {
        // an older version of this page may have written the rest of it
        commit(reading(EMPTY, draft.text));
      }
    },
    async () => {
      coming = undefined; // so that it can be tried again
      if (!get().unread) return; // nobody waits for it yet
      const trouble = await reasonNow();
      await still();
      if (!get().unread) return;
      if (isAgain && trouble === 'gone' && isKept) reload();
      else tell(EVERY, trouble);
    }
  );
  return coming;
}
/** The first text takes ten times as long as the next one. Nobody has to wait for that. */
const whenIdle = (work: () => void) =>
  typeof requestIdleCallback === 'function' ? requestIdleCallback(work) : setTimeout(work, 200);

/** This text in place of the one in `from`, read at once or as soon as that is possible. */
function reading(from: Draft, text: string): Partial<Tool> {
  if (!reader) {
    void bringReader();
    return { draft: { ...from, text }, unread: from };
  }
  const draft = reader.retype(from, text);
  const { person } = reader.resolve(draft);
  // another shape than the chosen one, when that one makes no sense for this text
  const isOut = Object.keys(person).length > 0 && !stylesFor(person).includes(get().style);
  return { draft, unread: null, ...(isOut && { style: 'yohaku' as const }) };
}

/** The page is open: nobody has to paste anything for the reader to be on its way. */
if (typeof window !== 'undefined') void bringReader();

// ---- from the state to the cards

const press = new Press({
  onCard: (key, made) =>
    set(({ cards, style, side }) => ({
      cards: { ...cards, [key]: made },
      ...(key === keyOf(style, side) && { shown: made }),
    })),
  onTrouble: tell,
});

/** While somebody types, only the card on show keeps up. The rest waits for a pause this long. */
const CALM = 250;

/** What the newest cards are made from. */
let content: Content | undefined;
export const isFresh = (made?: Made): made is Made => !!made && made.of === content;

/** Kana on their way to becoming kanji are no text yet. */
let isComposing = false;

function order(isOther: boolean, calm: number) {
  const state = get();
  if (isComposing) return;
  if (state.unread || isEmpty(state)) {
    content = undefined;
    press.cancel();
    if (!state.unread) set({ cards: {}, shown: undefined, missing: [], trouble: undefined });
    return;
  }
  const { style, side, ink, qr, resolved } = state;
  const there = cardOf(state, side);
  if (there) set({ shown: there });
  if (isOther || !content)
    content = { person: resolved.person, wording: resolved.wording, ink, qr };
  void press.order(content, { style, side }, calm);
}

/** So long after the last letter somebody has paused. */
const PAUSE = 1000;
let pause: ReturnType<typeof setTimeout> | undefined;
const typing = (): Pick<Tool, 'before'> => {
  clearTimeout(pause);
  pause = setTimeout(() => still().then(stopTyping), PAUSE);
  return { before: get().before ?? get().resolved };
};
/** Now is the time for questions. Not when the field is left: nothing may move under a press. */
export function stopTyping() {
  clearTimeout(pause);
  if (get().before) set({ before: null });
}

/** Every change goes through here: into the state, into the tab's memory, onto the cards. */
function commit(change: Partial<Tool>, calm = 0) {
  const before = get();
  set({
    before: null,
    ...change,
    ...(change.draft && { resolved: reader?.resolve(change.draft) ?? UNKNOWN }),
  });
  const now = get();
  const hasChanged = (...keys: (keyof Tool)[]) => keys.some((key) => now[key] !== before[key]);
  if (hasChanged(...KEPT)) keep(now);
  const isOther = hasChanged('draft', 'ink', 'qr');
  if (isOther || hasChanged('style', 'side')) order(isOther, calm);
}

/**
 * Both sides, or the front alone, as they are after the last change. Null when one
 * can't be made. Which sides is asked anew each time: whether a text has anything
 * for the back is known when it has been read.
 */
export function newest(sidesOf: (now: Tool) => readonly Side[]): Promise<Made[] | null> {
  return new Promise((done) => {
    const look = () => {
      const made = sidesOf(get()).map((side) => cardOf(get(), side));
      if (made.every(isFresh)) done(made);
      else if (get().trouble) done(null);
      else return false;
      return true;
    };
    if (look()) return;
    const stop = useTool.subscribe(() => {
      if (look()) stop();
    });
  });
}

/** Try once more what could not be loaded. */
export function retry() {
  set({ missing: [], trouble: undefined });
  void (reader ? press.retry() : bringReader(true));
}

/** The network came back, and something from before that may still be about to fail. */
let isBack = false;

/** Say what could not be loaded. What was lost with the old connection gets one more try first. */
function tell(missing: readonly Key[], trouble?: Trouble) {
  if (trouble === 'offline' && isBack) {
    isBack = false;
    retry();
  } else set({ missing, trouble });
}

/** The network is back: nobody has to press anything. */
export function reconnect() {
  isBack = get().trouble !== 'offline';
  if (!isBack) retry();
}

// ---- over a reload

const SLOT = 'business-card';
const KEPT = Object.keys(START) as (keyof Kept)[];
/** Whether a reload would bring everything back. Some browsers refuse to keep anything. */
let isKept = true;
export const survivesReload = (): boolean => isKept;

function keep(state: Tool) {
  try {
    const kept = Object.fromEntries(KEPT.map((key) => [key, state[key]]));
    if (isEmpty(state)) sessionStorage.removeItem(SLOT);
    else sessionStorage.setItem(SLOT, JSON.stringify(kept));
    isKept = true;
  } catch {
    isKept = false;
  }
}

function kept(): Kept | undefined {
  try {
    const found = JSON.parse(sessionStorage.getItem(SLOT) ?? 'null') as Kept | null;
    // an older version of this page may have written it: only what has every part counts
    const isWhole =
      !!found &&
      KEPT.every((key) => key in found) &&
      Object.keys(EMPTY).every((key) => key in found.draft);
    return isWhole ? found : undefined;
  } catch {
    return undefined;
  }
}

let hasBegun = false;

/** The page is ready. `typed` is what somebody typed or pasted before it was. */
export function begin(typed = '') {
  if (hasBegun) return;
  hasBegun = true;
  const before = kept();
  if (before) commit({ ...before, ...reading(before.draft, before.draft.text) });
  if (typed.trim() && typed !== before?.draft.text) paste(typed);
  void press.warmUp(get().style);
}

// ---- the text

/** Somebody types in the text, or pastes something into it. */
export function write(text: string) {
  const { draft, unread, isByHand } = get();
  commit(
    {
      ...reading(unread ?? draft, text),
      ...{ line: null, news: null, isByHand: isByHand || isEmpty(get()) },
      ...typing(),
    },
    CALM
  );
}

/** A whole signature takes the place of what is there. */
export function paste(pasted: string) {
  const { draft: old } = get();
  const text = pasted.replace(/\r\n?/g, '\n');
  const kept = shorten(text);
  commit({
    ...reading(EMPTY, kept),
    ...{ side: 'front', line: null, isByHand: false, entrance: 'fly' },
    previous: old.text.trim() && !isExample(old.text) ? old : null,
    // the text was longer than what is read, and this is the part that was kept
    news: kept === text ? null : 'cut',
  });
}

export function clear() {
  const previous = get().draft;
  commit({
    ...{ draft: EMPTY, unread: null, previous },
    ...{ line: null, side: 'front', isByHand: false, news: null },
  });
}

/** Say this about the text until it changes. */
export const say = (news: News | null) => set({ news });

/** Bring back what was cleared or replaced. */
export function undo() {
  const { previous } = get();
  if (previous)
    commit({ ...reading(previous, previous.text), ...{ previous: null, line: null, news: null } });
}

/** Kana are being turned into kanji: the cards wait until that is settled. */
export function compose(isOn: boolean) {
  if (isComposing === isOn) return;
  isComposing = isOn;
  if (isOn) clearTimeout(pause);
  else {
    if (get().before) set(typing());
    order(true, CALM);
  }
}

// ---- what the text can't say by itself. All of it needs a card, so the reader is there

export const place = (piece: string, part: Part) =>
  commit({ draft: reader!.place(get().draft, piece, part) });

/** One of the answers to a question about the text. Another person's card comes in as a whole. */
export const answer = (ask: Choice, option: string) =>
  commit({
    draft: reader!.answer(get().draft, ask, option),
    ...{ line: null, entrance: /^(?:person|place)$/.test(ask.kind) ? 'fly' : 'morph' },
  });

/** The country of the numbers that don't say it. */
export const locate = (country: string) => commit({ draft: reader!.locate(get().draft, country) });

/** The name in letters that can be printed: as it is read, or in Latin letters. */
export const respell = (part: 'yomi' | 'roma') =>
  commit({ draft: reader!.respell(get().draft, part), entrance: 'morph' });

// ---- one line of the card

const postalNow = () => press.postal(get().resolved.person);

/** How things stood before somebody began to type in the line. */
let base: Draft | undefined;

/** Correct this line. One that was left out comes back. Null closes the bar. */
export function select(line: Field | null, side: Side = get().side) {
  const { draft } = get();
  base = undefined;
  const isHidden = !!line && draft.hidden[side].includes(line);
  commit({ line, side, ...(isHidden && { draft: show(draft, side, line) }) });
}

/** What the fields of the line say. `parts` are the ones that are open already. */
export function inputs(parts?: readonly Part[]): Input[] {
  const { draft, side, line } = get();
  return line ? reader!.inputsOf(draft, side, line, postalNow(), parts) : [];
}

/** Somebody goes into one of the line's fields. */
export function beginLine() {
  base = get().draft;
}

export function writeLine(part: Part, text: string) {
  const { draft, side } = get();
  base ??= draft;
  commit({ draft: reader!.change(base, side, part, text, postalNow()), ...typing() }, CALM);
}

/** One line in full, by a button: 長谷川 太一 for 長谷川太一. */
export const rewrite = (side: Side, part: Part, text: string) =>
  commit({ draft: reader!.change(get().draft, side, part, text, postalNow()) });

/** Take back what was typed in the line, and close it. */
export function revertLine() {
  commit({ ...(base && { draft: base }), line: null });
  base = undefined;
}

export function leaveOut(side: Side, fields: readonly Field[]) {
  base = undefined;
  const draft = fields.reduce((now, field) => hide(now, side, field), get().draft);
  commit({ draft, line: null });
}

export const bringBack = (side: Side, field: Field) =>
  commit({ draft: show(get().draft, side, field) });

/** This line is right as it is. */
export function confirm(side: Side, field: Field) {
  base = undefined;
  commit({ draft: reader!.confirm(get().draft, side, field, postalNow()) });
}

// ---- the look

export function chooseStyle(style: StyleId) {
  const isOther = style !== get().style;
  commit({
    ...{ style, isChosen: true },
    ...(isOther && { entrance: 'morph' as const }),
    // the other shapes have no seal to write on
    ...(isOther && get().line === 'seal' && { line: null }),
  });
}
export const chooseInk = (ink: InkId | null) => commit({ ink, isChosen: true });
export const choosePages = (pages: Pages) => commit({ pages });
export const toggleQr = () => commit({ qr: !get().qr });
export const toggleGuide = () => commit({ guide: !get().guide });
export const turnTo = (side: Side) => commit({ side, line: null });
/** The card on show has come in. */
export const settle = () => set({ entrance: null });
