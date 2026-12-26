import { CHAINS, type Role } from '../fonts/faces';
import { charsOf } from '../lines/pauses';
import { clean } from '../text';
import { PT, draw, setColumn, setLine, type Line, type Type } from '../typeset';
import { openFonts } from './print/cards';
import { apart, flatten } from './print/flow';
import { asSteps, boundsOf } from './print/read';

/** Set one line in a style's faces. Positions are in em. */
async function set(
  text: string,
  { role = 'text', down = false, ...type }: Partial<Type> & { role?: Role; down?: boolean } = {}
) {
  const fonts = await openFonts();
  const chars = charsOf('company', text);
  const [[faces]] = await fonts.pick([[{ chain: CHAINS[role], chars }]]);
  const line = (down ? setColumn : setLine)(chars, { ...type, faces }, fonts);
  return { line, faces, fonts };
}
const width = ({ box }: Line) => box[2] - box[0];

/** White between neighbours, outline to outline, in em. */
function whites(line: Line): number[] {
  const { outlines } = draw(line, 1 / PT, 0, 0); // one em is one millimetre
  const shapes = outlines.map((outline) => {
    const path = asSteps(outline);
    return { box: boundsOf(path), lines: flatten(path) };
  });
  return shapes.slice(1).map((shape, i) => apart(shapes[i], shape, 1));
}

describe('a line', () => {
  test('kanji stand square by square', async () => {
    const { line } = await set('東京都渋谷区');
    expect(line.letters.map((l) => l.x)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test.each(['エンジニア', 'さくら', 'ヤマダ・タロウ', '（株）みほん、「まるや」', 'ト一ト'])(
    'white beside kana and signs is closed up, without touching: %s',
    async (text) => {
      const { line } = await set(text);
      const ink = line.letters.map(({ glyph, em, x }) => [
        x + glyph!.box![0] / em,
        x + glyph!.box![2] / em,
      ]);
      expect(line.letters[line.letters.length - 1].x).toBeLessThan(line.letters.length - 1.1);
      ink.slice(1).forEach(([left], i) => expect(left).toBeGreaterThan(ink[i][0]));
      expect(line.letters.every((l, i) => !i || l.x - line.letters[i - 1].x <= 1)).toBe(true);
    }
  );

  test('a space between names is a third of a character, or what the style asks for', async () => {
    const plain = (await set('佐藤 健一', { role: 'medium' })).line;
    const wide = (await set('佐藤 健一', { role: 'medium', gap: 0.5 })).line;
    expect(plain.letters[2].x).toBeCloseTo(2.33);
    expect(width(wide) - width(plain)).toBeCloseTo(0.17);
  });

  test('letterspacing goes between characters and not after the last', async () => {
    const plain = (await set('健一')).line;
    const loose = (await set('健一', { tracking: 0.2 })).line;
    expect(width(loose) - width(plain)).toBeCloseTo(0.2);
  });

  test('a hyphen hangs at the middle of the digits around it, and stays low in words', async () => {
    const { line, fonts, faces } = await set('03-0000 a-b');
    const middle = (at: number) => {
      const { glyph, em, y } = line.letters[at];
      return (glyph!.box![1] + glyph!.box![3]) / 2 / em - y;
    };
    const [, bottom, , top] = fonts.glyph(faces.latin, '0')!.box!;
    expect(middle(2)).toBeCloseTo((bottom + top) / 2 / 1000);
    expect(line.letters[8].y).toBeCloseTo(0);
  });

  test('ffi is one drawing, unless the letters are spaced out', async () => {
    const office = await set('office', { role: 'mincho' });
    expect(office.line.letters).toHaveLength(4);
    const spaced = await set('office', { role: 'mincho', tracking: 0.05 });
    expect(spaced.line.letters).toHaveLength(6);
  });

  test('letters pasted as one drawing are set in the font of the word', async () => {
    const [pasted, typed] = [await set(clean('Griﬃth Oﬃce')), await set('Griffith Office')];
    expect(pasted.line).toEqual(typed.line);
  });

  // the fonts' own tables bring the E of NGUYỄN so close that its accent runs into the Y
  test.each([
    ['NGUYỄN VĂN ẤN', 'NGUYEN VAN AN'],
    ['Wäger Tö Yön', 'Wager To Yon'],
    ['Đặng Hữu Phước', 'Đang Huu Phuoc'],
    ['VÁCLAV KÝ ÅÄÖ', 'VACLAV KY AAO'],
  ])('an accent keeps clear of the letter beside it: %s', async (text, plain) => {
    for (const role of ['text', 'medium', 'bold', 'mincho', 'roman'] as const) {
      const bare = whites((await set(plain, { role })).line);
      whites((await set(text, { role })).line).forEach((white, i) =>
        expect(white).toBeGreaterThan(Math.min(0.03, bare[i] - 0.002))
      );
    }
  });

  // in Garamond the serifs of these run into each other
  test.each(['WV', 'WWW MMM', 'AVALA', 'KIM'])('capitals never touch: %s', async (text) => {
    for (const role of ['text', 'bold', 'mincho', 'seal'] as const)
      for (const white of whites((await set(text, { role })).line))
        expect(white).toBeGreaterThan(0.03);
  });

  // Shippori Mincho draws ゛ over the kana before it, which is a blot if that has one already
  test.each(['が゛み', 'ぱ゜り', 'ぎ゜'])(
    'a stray mark is not printed over another: %s',
    async (text) => {
      for (const role of ['text', 'medium', 'bold', 'black', 'mincho', 'seal'] as const)
        for (const white of whites((await set(text, { role })).line))
          expect(white).toBeGreaterThan(0.03);
    }
  );

  test('a dash beside a Latin word is drawn like the word', async () => {
    const { line, fonts, faces } = await set('みほん — Tokyo', { role: 'bold' });
    expect(line.letters[3].glyph).toBe(fonts.glyph(faces.latin, '—'));
  });
});

describe('a column', () => {
  const column = async (text: string) => set(text, { role: 'mincho', down: true });

  test.each([...'ー、。（）「」・〜ッョ'])('%s takes its upright form', async (sign) => {
    const { line, fonts, faces } = await column(`ア${sign}ア`);
    const upright = fonts.glyph(faces.cjk, sign, true);
    expect(line.letters[1].glyph).toBe(upright);
    if (sign !== '・') expect(upright).not.toBe(fonts.glyph(faces.cjk, sign));
  });

  test('a long mark runs down', async () => {
    const [l, b, r, t] = (await column('ター')).line.letters[1].glyph!.box!;
    expect(t - b).toBeGreaterThan(3 * (r - l));
  });

  test('one or two digits share a square, longer numbers stand one above the other', async () => {
    const two = (await column('第12課')).line.letters.slice(1, 3);
    expect(two[0].y).toBe(two[1].y);
    const many = (await column('第123課')).line.letters.slice(1, 4);
    expect(many[1].y - many[0].y).toBeGreaterThan(0.7);
    expect(many.some((l) => l.turned)).toBe(false);
  });

  test.each([...'¥²“”′⁄'])('%s stands on the middle line, narrow as it is', async (sign) => {
    const { glyph, em, x } = (await column(`み${sign}ほ`)).line.letters[1];
    expect(x + (glyph!.box![0] + glyph!.box![2]) / 2 / em).toBeCloseTo(0, 1);
  });

  test('a middle dot is as close to an upright letter as to kana', async () => {
    const { letters } = (await column('ジョン・F・ケラー')).line;
    const ink = ({ glyph, em, y }: (typeof letters)[number]) =>
      [y - glyph!.box![3] / em, y - glyph!.box![1] / em] as const;
    const [n, dot, f, next, ke] = letters.slice(2, 7).map(ink);
    expect(f[0] - dot[1]).toBeCloseTo(next[0] - f[1], 1);
    expect(f[0] - dot[1]).toBeLessThan(0.15 + Math.max(dot[0] - n[1], ke[0] - next[1]));
  });

  test.each(['JUN', 'QOO', 'JJ', 'みほんQ企画', 'AJ企画'])(
    'the tail of J and Q leaves the next letter its room: %s',
    async (text) => {
      for (const white of whites((await column(text)).line)) expect(white).toBeGreaterThan(0.09);
    }
  );

  test('short abbreviations stand upright, words lie on their side', async () => {
    expect((await column('SNS部')).line.letters.some((l) => l.turned)).toBe(false);
    const word = (await column('Web部')).line.letters;
    expect(word.map((l) => l.turned)).toEqual([true, true, true, false]);
    expect(word[0].x).toBe(word[2].x);
  });
});

test('the outlines are the line at its size and place, in mm', async () => {
  const { line } = await set('佐藤 健一');
  const { outlines, letters } = draw(line, 10, 20, 30);
  expect(letters).toEqual(['佐', '藤', '健', '一']);
  expect(outlines).toHaveLength(4);
  const points = outlines.flat().flatMap((s) => (s[0] === 'Z' ? [] : [s.slice(-2) as number[]]));
  const em = 10 * PT;
  expect(Math.min(...points.map(([x]) => x))).toBeCloseTo(20 + line.box[0] * em, 1);
  expect(Math.max(...points.map(([x]) => x))).toBeCloseTo(20 + line.box[2] * em, 1);
  expect(Math.min(...points.map(([, y]) => y))).toBeCloseTo(30 + line.box[1] * em, 1);
  expect(Math.max(...points.map(([, y]) => y))).toBeCloseTo(30 + line.box[3] * em, 1);
});

test('a character no font has leaves its gap and draws nothing', async () => {
  const { line, faces } = await set('みほん😀です');
  expect(faces.missing).toEqual(['😀']);
  expect(draw(line, 10, 0, 0).letters.join('')).toBe('みほんです');
});
