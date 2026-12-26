/**
 * Makes the cards the page shows, the most important ones first: the side on
 * show, then the other side, then the small pictures of the other shapes.
 *
 * Every change of the text brings new content, and a card belongs to the
 * content it was made from. What is made from older content is thrown away, so
 * an old card never takes the place of a newer one, however slow its letters
 * were to arrive.
 */
import {
  Fonts,
  LoadError,
  PostalCodes,
  facesOf,
  lettersFor,
  makeCard,
  stylesFor,
  understand,
  type Card,
  type FontSource,
  type InkId,
  type Person,
  type PostalSlice,
  type Side,
  type StyleId,
  type Wording,
} from '@/lib/business-card';
import { still } from './still';
import { STYLES } from './words';

/** What is on the cards, whatever their shape. */
export interface Content {
  person: Person;
  wording: Record<Side, Wording>;
  /** Null for the colour each shape wears by itself. */
  ink: InkId | null;
  qr: boolean;
}

export interface View {
  style: StyleId;
  side: Side;
}

export interface Made {
  card: Card;
  of: Content;
  /** The list for the postcode. Null when there is none; undefined when it could not be loaded. */
  postal: PostalSlice | null | undefined;
}

export type Key = `${StyleId}/${Side}`;
export const keyOf = (style: StyleId, side: Side): Key => `${style}/${side}`;
export const otherSide = (side: Side): Side => (side === 'front' ? 'back' : 'front');
/** Every card there can be. */
export const EVERY: readonly Key[] = (Object.keys(STYLES) as StyleId[]).flatMap((id) => [
  keyOf(id, 'front'),
  keyOf(id, 'back'),
]);

/**
 * Why there is no card: the site has a newer version, there is no connection,
 * or something is wrong with the tool itself.
 */
export type Trouble = LoadError['why'] | 'fault';

interface Audience {
  onCard(key: Key, made: Made): void;
  /** What could not be made, and why. Nothing when everything that was asked for is there. */
  onTrouble(missing: readonly Key[], why?: Trouble): void;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Let the page do something else first: draw what is there, answer a tap. */
const breathe = () =>
  new Promise<unknown>((done) =>
    typeof requestIdleCallback === 'function'
      ? requestIdleCallback(done, { timeout: 200 })
      : setTimeout(done, 1)
  );

const reasonOf = (error: unknown): Trouble => (error instanceof LoadError ? error.why : 'fault');

export class Press {
  private readonly made = new Map<Key, Made>();
  private readonly codes: PostalCodes;
  private opening?: Promise<Fonts>;
  private job?: { content: Content; view: View };

  constructor(
    private readonly audience: Audience,
    private readonly source: { fonts?: FontSource; codes?: PostalCodes } = {}
  ) {
    this.codes = source.codes ?? new PostalCodes();
  }

  private open(): Promise<Fonts> {
    this.opening ??= Fonts.open(this.source.fonts).catch((error) => {
      this.opening = undefined; // so that it can be tried again
      throw error;
    });
    return this.opening;
  }

  /** Load what most cards of this shape need, before anybody has typed anything. */
  async warmUp(style: StyleId): Promise<void> {
    try {
      await (await this.open()).ahead(facesOf(style));
    } catch {
      // nobody is waiting yet. The card asks again, and says so if it still fails
    }
  }

  /** The list for the postcode of this address, if it is here. */
  postal(person: Person): PostalSlice | null {
    const area = understand(person).addr?.area;
    return (area && this.codes.known(area)) || null;
  }

  /**
   * Make everything for this content, seen this way. `calm` is how long nothing
   * must happen, in milliseconds, before more than the card on show is made.
   */
  async order(content: Content, view: View, calm = 0): Promise<void> {
    const job = (this.job = { content, view });
    const isOver = () => this.job !== job;
    const missing = new Set<Key>();
    let why: Trouble | undefined;
    const make = (style: StyleId, side: Side) =>
      this.make(content, style, side).catch((error) => {
        missing.add(keyOf(style, side));
        why ??= reasonOf(error);
      });

    await make(view.style, view.side);
    await still();
    if (why && !isOver()) this.audience.onTrouble([...missing], why);
    if (calm) await sleep(calm);
    if (isOver()) return;
    await make(view.style, otherSide(view.side));

    // the small pictures load their letters together and are drawn one by one
    const small: Promise<void>[] = [];
    for (const style of stylesFor(content.person)) {
      await breathe();
      if (isOver()) return;
      small.push(make(style, view.side));
    }
    await Promise.all(small);
    await still();
    if (!isOver()) this.audience.onTrouble([...missing], why);
  }

  /** The text is gone: whatever is on its way belongs to nothing any more. */
  cancel() {
    this.job = undefined;
  }

  private async make(content: Content, style: StyleId, side: Side): Promise<void> {
    const key = keyOf(style, side);
    if (this.made.get(key)?.of === content) return;
    const { person, wording, ink, qr } = content;
    const options = {
      ...wording[side],
      ...{ style, side, qr, other: wording[otherSide(side)] },
      ...(ink && { ink }),
    };
    const area = understand(person).addr?.area;
    const opening = this.open();
    // all at once: on a slow phone each round takes long, however little it brings
    const [fonts, postal] = await Promise.all([
      opening,
      area ? this.codes.around(area).catch(() => undefined) : null,
      opening.then((letters) => lettersFor(person, options, letters)),
    ]);
    const card = await makeCard(person, { ...options, postal }, fonts);
    await still();
    if (this.job?.content !== content) return;
    const made: Made = { card, of: content, postal };
    this.made.set(key, made);
    this.audience.onCard(key, made);
  }

  /** Try once more what could not be loaded. */
  retry(): Promise<void> {
    const { content, view } = this.job ?? {};
    for (const [key, { postal }] of this.made) if (postal === undefined) this.made.delete(key);
    return content && view ? this.order(content, view) : Promise.resolve();
  }
}
