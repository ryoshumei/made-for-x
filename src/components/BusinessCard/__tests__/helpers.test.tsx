import {
  Fonts,
  SAFE,
  makeCard,
  stylesFor,
  type Card,
  type Person,
  type Side,
  type StyleId,
} from '@/lib/business-card';
import { EMPTY, change, resolve, retype } from '@/lib/business-card/draft';
import { save } from '@/lib/save-file';
import { EXAMPLES } from '../examples';
import { browserOf, canShare, fileName, makeFile, share } from '../file';
import { emptyPlaceOn, lineAt, linesOn, segmentsOf } from '../marks';
import { fetchFromDisk } from './site';

const SATO = EXAMPLES[0].text;
const personIn = (text: string): Person => resolve(retype(EMPTY, text)).person;
const cardOf = async (person: Person, style: StyleId = 'yohaku', side: Side = 'front') => {
  globalThis.fetch = fetchFromDisk as typeof fetch;
  return makeCard(person, { style, side }, await Fonts.open());
};

describe('marks in the text', () => {
  test('every character is there once, whatever was understood', () => {
    for (const text of [...EXAMPLES.map((e) => e.text), '', 'x', `${SATO}\n\n猫とコーヒー\n`]) {
      const segments = segmentsOf(text, resolve(retype(EMPTY, text)));
      expect(segments.map((s) => s.text).join('')).toBe(text);
    }
  });

  test('what was read has its part, and what was not is marked too', () => {
    const text = `${SATO}\n猫とコーヒー`;
    const segments = segmentsOf(text, resolve(retype(EMPTY, text)));
    expect(segments.find((s) => s.part === 'mobile')?.text).toBe('090-0000-0000');
    expect(segments.filter((s) => s.is === 'left').map((s) => s.text)).toEqual(['猫とコーヒー']);
  });

  test('what the card says differently is no longer marked as read', () => {
    const draft = change(retype(EMPTY, SATO), 'front', 'title', '部長', null);
    const segments = segmentsOf(SATO, resolve(draft));
    expect(segments.map((s) => s.text).join('')).toBe(SATO);
    expect(segments.filter((s) => s.is === 'old').map((s) => s.text)).toEqual(['課長']);
    expect(segments.some((s) => s.part === 'title')).toBe(false);
    expect(segments.find((s) => s.part === 'dept')?.text).toBe('営業部');
  });
});

describe('room for a hint', () => {
  const edge = Math.min(SAFE.long, SAFE.short);
  test.each(stylesFor(personIn(SATO)))('%s: on paper, and on nothing else', async (style) => {
    for (const side of ['front', 'back'] as const) {
      const card = await cardOf(personIn(SATO), style, side);
      const [left, top, right, bottom] = emptyPlaceOn(card);
      expect((right - left) * (bottom - top)).toBeGreaterThan(200);
      expect(left).toBeGreaterThanOrEqual(edge);
      expect(right).toBeLessThanOrEqual(card.width - edge);
      const isFree = card.shapes.every(
        ({ box }) => box[2] <= left || box[0] >= right || box[3] <= top || box[1] >= bottom
      );
      expect(isFree).toBe(true);
    }
  });
});

describe('lines on the card', () => {
  test('a tap means the nearest line, the seal is one of them, far away means none', async () => {
    const card = await cardOf(personIn(SATO), 'in');
    for (const { field, box } of linesOn(card)) {
      const [left, top, right, bottom] = box;
      expect(lineAt(card, (left + right) / 2, (top + bottom) / 2)).toBe(field);
    }
    const seal = card.shapes.find((s) => s.kind === 'seal')!;
    expect(lineAt(card, seal.box[0] + 1, seal.box[1] + 1)).toBe('seal');
    expect(lineAt(card, 88, 30)).toBeNull();
  });
});

describe('the file', () => {
  test.each<[string, string]>([
    [SATO, 'meishi-kenichi-sato.pdf'],
    ['Zoë Müller-Lüdenscheidt\nzoe@example.com', 'meishi-zoe-muller-ludenscheidt.pdf'],
    ['佐藤 健一\n03-0000-0000', 'meishi.pdf'],
  ])('is called after the person, in letters every form takes', (text, name) =>
    expect(fileName(personIn(text))).toBe(name)
  );
  test('one side by itself says so', () => {
    expect(fileName(personIn(SATO), 'back')).toBe('meishi-kenichi-sato-back.pdf');
  });

  describe('is made only of what was typed', () => {
    const person = personIn(SATO);
    const of = { person, wording: { front: {}, back: {} }, ink: null, qr: false };
    const names = { ...person, roma: 'Kana Sato' };
    const fileOf = async (...cards: Promise<Card>[]) =>
      makeFile(await Promise.all(cards), of, 'x.pdf');

    test('the front, the back, or both in this order', async () => {
      const [front, back] = [cardOf(person), cardOf(person, 'yohaku', 'back')];
      for (const cards of [[front], [back], [front, back]])
        expect((await fileOf(...cards)).type).toBe('application/pdf');
    });

    test.each<[what: string, cards: () => Promise<Card>[], why: string]>([
      ['another number', () => [cardOf({ ...person, tel: '03-0000-0009' })], 'tel'],
      ['somebody else’s name on the back', () => [cardOf(names, 'yohaku', 'back')], 'name'],
      ['two fronts', () => [cardOf(person), cardOf(person)], 'front and front'],
      [
        'the back first',
        () => [cardOf(person, 'yohaku', 'back'), cardOf(person)],
        'back and front',
      ],
      ['two shapes', () => [cardOf(person), cardOf(person, 'in', 'back')], 'front and back'],
      ['nothing at all', () => [], 'Not a card'],
    ])('never of %s', async (_, cards, why) => {
      await expect(fileOf(...cards())).rejects.toThrow(why);
    });
  });
});

describe('the way to the person', () => {
  const file = new File(['%PDF'], 'meishi.pdf', { type: 'application/pdf' });
  const setNavigator = (has: object) => Object.assign(navigator, has);

  test('Safari on an iPhone gets a file that it can only save', () => {
    const given: { blob: Blob; name: string }[] = [];
    let blob: Blob;
    URL.createObjectURL = (made) => {
      blob = made as Blob;
      return 'blob:card';
    };
    URL.revokeObjectURL = () => {};
    jest.useFakeTimers();
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      given.push({ blob, name: this.download });
    });
    save(file);
    save(file, true);
    click.mockRestore();
    jest.useRealTimers();
    expect(given.map(({ blob: { type, size }, name }) => [type, size, name])).toEqual([
      ['application/pdf', 4, 'meishi.pdf'],
      ['application/octet-stream', 4, 'meishi.pdf'],
    ]);
  });

  test.each<[what: string, answer: () => Promise<void>, end: string]>([
    ['an app took it', async () => {}, 'taken'],
    [
      'nobody chose one',
      () => Promise.reject(new DOMException('Share canceled', 'AbortError')),
      'closed',
    ],
    [
      'the browser refused',
      () => Promise.reject(new DOMException('No', 'NotAllowedError')),
      'failed',
    ],
  ])('the share sheet: %s', async (_, answer, end) => {
    const sheet = jest.fn(answer);
    setNavigator({ share: sheet });
    expect(await share([file, file])).toBe(end);
    expect(sheet).toHaveBeenCalledWith({ files: [file, file] });
  });

  test('a browser that can’t share files says so, or knows nothing of it', () => {
    expect(canShare(file)).toBe(false);
    setNavigator({ canShare: ({ files }: ShareData) => files?.length === 1 });
    expect(canShare(file)).toBe(true);
    expect(canShare(file, file)).toBe(false);
    setNavigator({
      canShare: () => {
        throw new TypeError('files');
      },
    });
    expect(canShare(file)).toBe(false);
  });
});

describe('browsers inside apps', () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8';
  test.each<[string, string, object]>([
    [
      'Safari',
      `${IPHONE} (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1`,
      { isApple: true },
    ],
    [
      'LINE on an iPhone',
      `${IPHONE} (KHTML, like Gecko) Mobile/15E148 Safari Line/14.10.0`,
      { isApple: true, app: 'line' },
    ],
    [
      'LINE on Android',
      `${ANDROID} Build/X; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 Line/14.0.0/IAB`,
      { isApple: false, app: 'line' },
    ],
    [
      'Instagram',
      `${IPHONE} (KHTML, like Gecko) Mobile/15E148 Instagram 300.0`,
      { isApple: true, app: 'other' },
    ],
    [
      'some app on Android',
      `${ANDROID} Build/X; wv) AppleWebKit/537.36 Version/4.0 Chrome/120 Mobile Safari/537.36`,
      { isApple: false, app: 'other' },
    ],
    [
      'Chrome on Android',
      `${ANDROID}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36`,
      { isApple: false },
    ],
    [
      'Chrome on an iPhone',
      `${IPHONE} (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1`,
      { isApple: true },
    ],
  ])('%s', (_, agent, wanted) => expect(browserOf(agent)).toEqual(wanted));
  test('an iPad that says it is a Mac', () => {
    const agent =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
    expect(browserOf(agent, 5)).toEqual({ isApple: true });
    expect(browserOf(agent, 0)).toEqual({ isApple: false });
  });
});
