import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import * as fontkit from 'fontkit';
import { FONT_FILES } from '../../../../scripts/card-font-files';
import { Fonts, fromSite, makeCard } from '..';
import { decodeGlyph, encodeGlyph } from '../fonts/codec';
import { FACES, emOf, type FaceId } from '../fonts/faces';
import { FROM, leastSize } from '../fonts/fine';
import { LEAST, cjkSliceFinder, fileOf, filesFor, latinSlice } from '../fonts/slices';
import { PostalCodes, postalFromSite } from '../postal/store';
import { PT } from '../typeset';
import type { Cmd } from '../types';
import { PEOPLE } from './people';
import { flatten } from './print/flow';
import { asSteps } from './print/read';
import { isFiner } from './print/strokes';

const on = (x: number, y: number) => ({ x, y, on: true });
const off = (x: number, y: number) => ({ x, y, on: false });

describe('how an outline is stored', () => {
  test('lines, curves and the points TrueType leaves out', () => {
    const glyph = decodeGlyph(
      encodeGlyph(640, [[on(0, 0), on(100, 0), off(100, 700), off(0, 700)]])
    );
    expect(glyph.advance).toBe(640);
    expect(glyph.path).toEqual([
      ['M', 0, 0],
      ['L', 100, 0],
      ['Q', 100, 700, 50, 700], // half way between the two control points
      ['Q', 0, 700, 0, 0],
      ['Z'],
    ]);
  });

  test('a contour may start with a control point', () => {
    const { path } = decodeGlyph(encodeGlyph(0, [[off(50, 100), on(100, 0), on(0, 0)]]));
    expect(path).toEqual([['M', 100, 0], ['L', 0, 0], ['Q', 50, 100, 100, 0], ['Z']]);
  });

  test('steps of any length come back exactly', () => {
    const steps = [0, 1, -1, 31, 32, -32, -33, 1200, -1201, 2047, -2048, 4139, -4140];
    let [x, y] = [0, 0];
    const points = steps.flatMap((a) => steps.map((b) => on((x += a), (y += b))));
    const { path } = decodeGlyph(encodeGlyph(1000, [points]));
    expect(path.slice(0, -1).map(([, px, py]) => on(px!, py!))).toEqual(points);
  });

  test('the box is where the ink ends, not the control points', () => {
    const { box } = decodeGlyph(encodeGlyph(0, [[on(0, 0), off(50, 100), on(100, 0)]]));
    expect(box).toEqual([0, 0, 100, 50]);
    expect(decodeGlyph(encodeGlyph(250, [])).box).toBeNull();
  });
});

describe('which slice holds a character', () => {
  test('kanji and kana: the common ones first, the rest by code point', () => {
    const order = `${'々'.repeat(64)}あ`;
    const find = cjkSliceFinder({ order, ranges: [0x4e00, 0x4eff, 0x5000, 0x5fff] });
    expect(['あ', '一', '倀', '忀'].map(find)).toEqual([1, 2, 3, 3]);
    expect(['A', '伀', '龍', '𠮷'].map(find)).toEqual([null, null, null, null]);
  });

  test('letters: western Europe, then other accents, then other alphabets', () => {
    expect([...'Aé–’€'].map(latinSlice)).toEqual([0, 0, 0, 0, 0]);
    expect([...'łỹ'].map(latinSlice)).toEqual([1, 1]);
    expect([...'Яα'].map(latinSlice)).toEqual([2, 2]);
  });
});

describe('no file tells which letter it was asked for', () => {
  test.each<[letters: number[], files: string]>([
    [[64, 64, 0, 64], '1101'],
    // too few letters: together with what comes after
    [[64, 5, 20, 7, 64], '11<<1'],
    [[64, 5, 0, 64], '110<'],
    // and nothing comes after: together with what was before
    [[64, 64, 0, 9], '110<'],
    [[64, 20, 0, 9, 2], '1<0<<'],
    [[9], '1'],
    [[0, 0], '00'],
  ])('%j', (letters, files) => {
    expect(filesFor(letters)).toBe(files);
    letters.forEach((count, slice) => {
      const file = fileOf(files, slice);
      expect(file === null).toBe(!count);
      if (file !== null) expect(files[file]).toBe('1');
    });
  });

  test('a family that ends before the others has nothing there', () => {
    expect(fileOf('11', 2)).toBeNull();
  });

  // the family with the fewest letters, and the two that names fall back on
  test.each(['zen-400', 'udmincho-700', 'sans-jp-400', 'albert-400'])('%s', async (face) => {
    const root = join(process.cwd(), 'public/card-fonts');
    const { version } = JSON.parse(await readFile(join(root, 'index.json'), 'utf8'));
    const folder = join(root, version, face);
    const counts = (await readdir(folder)).map(async (file) => {
      const { glyphs } = JSON.parse(await readFile(join(folder, file), 'utf8'));
      return new Set(Object.keys(glyphs).map((key) => [...key][0])).size;
    });
    expect(Math.min(...(await Promise.all(counts)))).toBeGreaterThanOrEqual(LEAST);
  });
});

describe('how large a letter has to be so that ink doesn’t fill in its white strokes', () => {
  /** Some of a face’s slices, common letters and rare ones. */
  const lettersOf = async (face: FaceId) => {
    const root = join(process.cwd(), 'public/card-fonts');
    const { version } = JSON.parse(await readFile(join(root, 'index.json'), 'utf8'));
    const folder = join(root, version, face);
    const files = (await readdir(folder)).filter((_, i) => i % 40 === 7).slice(0, 4);
    const read = async (file: string) => JSON.parse(await readFile(join(folder, file), 'utf8'));
    const all = (await Promise.all(files.map(read))).flatMap(({ glyphs }) =>
      Object.entries(glyphs)
    );
    return (all as [string, string][]).filter(([letter]) => /^\p{Script=Han}$/u.test(letter));
  };
  const isTooFine = (face: FaceId, code: string, size: number) => {
    const k = (size * PT) / emOf(face);
    const path = decodeGlyph(code).path.map(([sign, ...at]) => [sign, ...at.map((v) => v * k)]);
    return isFiner(flatten(asSteps(path as unknown as Cmd[])), 0.17);
  };

  test.each(Object.entries(FROM) as [FaceId, number][])(
    'the list agrees with the outlines of %s',
    async (face, from) => {
      const letters = await lettersOf(face);
      expect(letters.length).toBeGreaterThan(150);
      const wrong = letters.filter(([letter, code]) => {
        const size = leastSize(face, [letter]);
        return isTooFine(face, code, size) || (size > from && !isTooFine(face, code, size - 0.25));
      });
      // if not, the fonts have changed: npx tsx scripts/measure-white-strokes.mts
      expect(wrong.map(([letter]) => letter)).toEqual([]);
    }
  );

  test('a line needs what its densest letter needs, and kana need nothing', () => {
    expect(leastSize('zen-700', [...'鷹匠'])).toBeGreaterThan(leastSize('zen-700', ['匠']));
    expect(leastSize('zen-700', [...'たカー'])).toBe(0);
    expect(leastSize('zen-500', ['鷹'])).toBe(0); // never printed white
  });
});

describe('loading', () => {
  const read = async (path: string) =>
    JSON.parse(await readFile(join(process.cwd(), 'public/card-fonts', path), 'utf8'));
  /** The site's fonts, with a note of every file that is asked for. */
  const watched = async () => {
    const asked: string[] = [];
    const fonts = await Fonts.open((path) => {
      asked.push(path);
      return read(path);
    });
    return { fonts, asked };
  };
  const face = (path: string) => path.split('/')[1];

  test('a card loads the faces of its style, each file once', async () => {
    const { fonts, asked } = await watched();
    const front = { style: 'yohaku', side: 'front' } as const;
    await Promise.all([makeCard(PEOPLE.sato, front, fonts), makeCard(PEOPLE.sato, front, fonts)]);
    expect(new Set(asked.slice(1).map(face))).toEqual(
      new Set(['albert-400', 'zen-400', 'zen-500'])
    );
    expect(new Set(asked).size).toBe(asked.length);

    const before = asked.length;
    await makeCard({ ...PEOPLE.sato, name: '佐藤 一' }, front, fonts);
    expect(asked.length).toBe(before);
  });

  test('the addresses say which face and which slice, and nothing that was typed', async () => {
    const { fonts, asked } = await watched();
    for (const style of ['tate', 'in'] as const)
      await makeCard(PEOPLE.yamada, { style, side: 'front', qr: true }, fonts);
    const [index, ...slices] = asked;
    expect(index).toBe('index.json');
    for (const path of slices)
      expect(path).toMatch(/^[0-9a-f]{10}\/[a-z]+(-[a-z]+)?-\d00\/\d+\.json$/);
  });

  test('files are asked for in the order of their names, not of the letters typed', async () => {
    const order = async (name: string) => {
      const { fonts, asked } = await watched();
      await makeCard({ ...PEOPLE.sato, name }, { style: 'men', side: 'front' }, fonts);
      return asked.slice(1).filter((path) => face(path) === 'zen-700');
    };
    const [one, other] = [await order('鷹觜 龍之介'), await order('介之龍 觜鷹')];
    expect(one).toEqual(other);
    const numbers = one.map((path) => +/(\d+)\.json$/.exec(path)![1]);
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    expect(numbers.length).toBeGreaterThan(4);
  });

  test('the common kanji can be loaded before anything is typed', async () => {
    const { fonts, asked } = await watched();
    await fonts.ahead(['zen-400', 'albert-400']);
    const slices = asked.slice(1).map((path) => path.replace(/^\w+\//, ''));
    const common = Array.from({ length: 8 }, (_, n) => `zen-400/${n}.json`);
    expect(slices).toEqual(['albert-400/0.json', ...common]);
  });

  test('a download that failed is tried again', async () => {
    let broken = true;
    const fonts = await Fonts.open(async (path) => {
      if (broken && path !== 'index.json') throw new Error('offline');
      return read(path);
    });
    const card = () => makeCard(PEOPLE.mori, { style: 'dai', side: 'front' }, fonts);
    await expect(card()).rejects.toThrow('offline');
    broken = false;
    expect((await card()).problems).toEqual([]);
  });
});

describe('from the site', () => {
  const own = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = own;
  });
  const answer = (reply: () => Promise<Response>) => {
    const fetch = jest.fn(reply);
    globalThis.fetch = fetch;
    return fetch;
  };

  test('every request goes to this site, without cookies', async () => {
    const fetch = answer(async () => new Response('{}'));
    await fromSite('index.json');
    await postalFromSite('150');
    expect(fetch.mock.calls).toEqual([
      ['/card-fonts/index.json', { credentials: 'omit' }],
      ['/card-postal/150.json', { credentials: 'omit' }],
    ]);
  });

  test('a slice that is gone after an update, and no network, are told apart', async () => {
    answer(async () => new Response('', { status: 404 }));
    await expect(fromSite('x/zen-400/1.json')).rejects.toMatchObject({ why: 'gone' });
    answer(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(fromSite('x/zen-400/1.json')).rejects.toMatchObject({ why: 'offline' });
    answer(async () => new Response('', { status: 503 }));
    await expect(fromSite('x/zen-400/1.json')).rejects.toMatchObject({ why: 'offline' });
    answer(async () => new Response('{"glyphs": {"cut'));
    await expect(fromSite('x/zen-400/1.json')).rejects.toMatchObject({ why: 'offline' });
  });

  test('a site built without the postal list answers with nothing, and a failure is forgotten', async () => {
    answer(async () => new Response('', { status: 404 }));
    const codes = new PostalCodes();
    expect(await codes.around('1500041')).toBeNull();
    const later = new PostalCodes();
    answer(async () => new Response('', { status: 500 }));
    await expect(later.around('1500041')).rejects.toMatchObject({ why: 'offline' });
    answer(async () => new Response('{"cities": [], "codes": {}}'));
    expect(await later.around('1500041')).toEqual({ cities: [], codes: {} });
  });
});

test('the licence of each font comes with the notice the font itself carries', async () => {
  const notices = new Map<string, Set<string>>();
  for (const face of FACES) {
    const file = await readFile(join(process.cwd(), 'node_modules', FONT_FILES[face]));
    const { copyright } = fontkit.create(file) as unknown as { copyright: string };
    const family = FONT_FILES[face].split('/')[1];
    notices.set(family, (notices.get(family) ?? new Set()).add(copyright.trim()));
  }
  expect(notices.size).toBe(10);
  for (const [family, own] of notices) {
    const path = join(process.cwd(), 'public/card-fonts/licenses', `${family}.txt`);
    const [head, terms] = (await readFile(path, 'utf8')).split(/\n\n(?=This Font Software)/);
    expect(head.split('\n')).toEqual([...own]);
    expect(terms).toContain('SIL OPEN FONT LICENSE Version 1.1');
  }
});
