/**
 * The print check is only worth something if it notices faults, so every rule
 * gets at least one file that breaks it, and must name that rule and no other.
 */
import { PDFName, PDFString, StandardFonts, rgb, type PDFDocument } from 'pdf-lib';
import qrcode from 'qrcode-generator';
import { cardPdf } from '..';
import { PEOPLE, SAYS, named } from './people';
import { broken, make } from './print/cards';
import { check, type Rule, type Wanted } from './print/check';
import { variantIn } from './print/glyphs';
import { isCode, isColour, moved, parts, redraw, tamper } from './print/tamper';

const plain: Wanted[] = [{ texts: SAYS.sato.front.texts }];
const coded: Wanted[] = [SAYS.chen.front];
let card: Uint8Array; // the employee's front in 余白: text and nothing else
let band: Uint8Array; // the same with a field of colour that reaches the edge
let code: Uint8Array; // a front with a QR code in the lower left corner

beforeAll(async () => {
  const front = { side: 'front' } as const;
  card = await cardPdf([await make(PEOPLE.sato, { ...front, style: 'yohaku' })]);
  band = await cardPdf([await make(PEOPLE.sato, { ...front, style: 'men' })]);
  code = await cardPdf([await make(PEOPLE.chen, { ...front, style: 'kado', qr: true })]);
});

const rules = async (pdf: Uint8Array | Promise<Uint8Array>, wanted = plain) =>
  broken(await check(await pdf, wanted));

test('the files are good to begin with, and taking them apart adds no fault', async () => {
  expect(await check(await tamper(card), plain)).toEqual([]);
  expect(await check(await tamper(band), plain)).toEqual([]);
  expect(await check(await tamper(code), coded)).toEqual([]);
});

test('a browser that can’t compress makes a larger file, just as good', async () => {
  const front = { side: 'front', style: 'yohaku' } as const;
  const own = globalThis.CompressionStream;
  try {
    Object.assign(globalThis, { CompressionStream: undefined });
    const plainFile = await cardPdf([await make(PEOPLE.sato, front)]);
    expect(plainFile.length).toBeGreaterThan(2 * card.length);
    expect(await check(plainFile, plain)).toEqual([]);
  } finally {
    Object.assign(globalThis, { CompressionStream: own });
  }
});

describe('the file', () => {
  const dict = (doc: PDFDocument, o: object) => doc.context.obj(o as Record<string, never>);

  test('file: the table of objects points to the wrong place', async () => {
    const text = Buffer.from(card)
      .toString('latin1')
      .replace(/(\d{10}) 00000 n/, '0000000019 00000 n');
    expect(await rules(Uint8Array.from(Buffer.from(text, 'latin1')))).toEqual(['file']);
  });

  test('file: the end is missing', async () => {
    expect(await rules(card.slice(0, -40))).toEqual(['file']);
  });

  test('encryption', async () => {
    const locked = tamper(card, ({ context }) => {
      const key = PDFString.of('x'.repeat(32));
      context.trailerInfo.Encrypt = context.register(
        context.obj({ Filter: 'Standard', V: 1, R: 2, O: key, U: key, P: -44 })
      );
    });
    expect(await rules(locked)).toEqual(['encryption', 'unknown']);
  });

  test('claim: says PDF/X without being one', async () => {
    const claims = tamper(card, ({ context }) => {
      const info = context.lookup(context.trailerInfo.Info!) as never as Map<PDFName, unknown>;
      info.set(PDFName.of('GTS_PDFXVersion'), PDFString.of('PDF/X-1a:2001'));
    });
    expect(await rules(claims)).toEqual(['claim', 'unknown']);
  });

  test('font: live text', async () => {
    const typed = tamper(card, async (doc, page) => {
      page.drawText('TEL', {
        x: 60,
        y: 60,
        size: 8,
        font: await doc.embedFont(StandardFonts.Helvetica),
      });
    });
    expect(await rules(typed)).toEqual(expect.arrayContaining(['font']));
  });

  test('image', async () => {
    const dot =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==';
    const pasted = tamper(card, async (doc, page) => {
      page.drawImage(await doc.embedPng(dot), { x: 60, y: 60, width: 20, height: 20 });
    });
    expect(await rules(pasted)).toEqual(expect.arrayContaining(['image']));
  });

  test.each<[string, Rule[], object]>([
    ['half opaque', ['transparency', 'unknown'], { ExtGState: { G: { ca: 0.5 } } }],
    ['multiply', ['transparency', 'unknown'], { ExtGState: { G: { BM: 'Multiply' } } }],
    ['a soft mask', ['transparency', 'unknown'], { ExtGState: { G: { SMask: { S: 'Alpha' } } } }],
    ['overprint', ['overprint', 'unknown'], { ExtGState: { G: { OP: true, op: true } } }],
    ['a colour profile', ['colour'], { ColorSpace: { C: ['ICCBased', { N: 3 }] } }],
  ])('%s', async (_, expected, resources) => {
    const changed = tamper(card, (doc, page) =>
      page.node.set(PDFName.of('Resources'), dict(doc, resources))
    );
    expect(await rules(changed)).toEqual(expect.arrayContaining(expected));
  });

  test('transparency: a group on the page', async () => {
    const grouped = tamper(card, (doc, page) =>
      page.node.set(PDFName.of('Group'), dict(doc, { S: 'Transparency' }))
    );
    expect(await rules(grouped)).toEqual(expect.arrayContaining(['transparency']));
  });

  test('annotation: a link', async () => {
    const linked = tamper(card, (doc, page) =>
      page.node.set(
        PDFName.of('Annots'),
        dict(doc, [{ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 9, 9] }])
      )
    );
    expect(await rules(linked)).toEqual(expect.arrayContaining(['annotation']));
  });

  test('script', async () => {
    const scripted = tamper(card, (doc) => doc.addJavaScript('hello', 'app.beep()'));
    expect(await rules(scripted)).toEqual(expect.arrayContaining(['script']));
  });

  test('unknown: layers', async () => {
    const layered = tamper(card, (doc) =>
      doc.catalog.set(PDFName.of('OCProperties'), dict(doc, { OCGs: [] }))
    );
    expect(await rules(layered)).toEqual(['unknown']);
  });
});

describe('the pages', () => {
  test('pages: one too many', async () => {
    expect(
      await rules(tamper(card, async (doc) => doc.addPage((await doc.copyPages(doc, [0]))[0])))
    ).toEqual(expect.arrayContaining(['pages']));
  });

  test('pages: nothing on it', async () => {
    expect(
      await rules(
        redraw(card, () => '\n'),
        [{ texts: [] }]
      )
    ).toEqual(['pages']);
  });

  test.each<[string, string, number[] | null]>([
    ['A4 paper', 'MediaBox', [0, 0, 595.28, 841.89]],
    ['no colour past the cut', 'MediaBox', [8.504, 8.504, 266.457, 164.409]],
    ['the bleed not given', 'BleedBox', null],
    ['the cut not given', 'TrimBox', null],
    ['the cut half a millimetre off', 'TrimBox', [9.921, 8.504, 267.874, 164.409]],
    ['cropped to the cut', 'CropBox', [8.504, 8.504, 266.457, 164.409]],
  ])('box: %s', async (_, name, value) => {
    const boxed = tamper(card, ({ context }, { node }) => {
      if (value) node.set(PDFName.of(name), context.obj(value));
      else node.delete(PDFName.of(name));
    });
    expect(await rules(boxed)).toEqual(expect.arrayContaining(['box']));
  });
});

describe('the ink', () => {
  const ink = (from: string, to: string) => redraw(card, (c) => c.replaceAll(from, to));
  test.each<[string, Rule[], string]>([
    ['RGB', ['colour'], '0.1 0.1 0.1 rg'],
    ['more than 300 %', ['black', 'ink'], '1 0.9 0.8 0.4 k'],
    ['black mixed from four inks', ['black'], '0.6 0.5 0.4 1 k'],
    ['a tint of 5 %', ['tint'], '0.15 0.9 0.05 0.5 k'],
  ])('%s', async (_, expected, to) => {
    expect(await rules(ink('0 0 0 1 k', to))).toEqual(expected);
  });

  test('RGB from another program', async () => {
    const red = tamper(card, (_, page) =>
      page.drawRectangle({ x: 60, y: 60, color: rgb(1, 0, 0) })
    );
    expect(await rules(red)).toEqual(expect.arrayContaining(['colour']));
  });
});

describe('places and sizes', () => {
  /** Shift every outline but the field of colour. */
  const shift = (x: number, y: number, scale = 1) =>
    redraw(card, (c) => moved(c, x, y, scale, 48.5, 30.5));

  test('safe: text a millimetre outside', async () => {
    expect(await rules(shift(-5.1, 0))).toEqual(['safe']);
    expect(await rules(shift(0, -5))).toEqual(['safe']);
  });

  test('bleed: colour that stops at the cut', async () => {
    const [w, edge] = [274.961, 266.457];
    const short = redraw(band, (c) => c.replace(new RegExp(`^${w} `, 'gm'), `${edge} `));
    expect(await rules(short)).toEqual(['bleed']);
  });

  test('bleed: colour that stops half way to the edge', async () => {
    const short = redraw(band, (c) => c.replace(/^274.961 /gm, '270.5 '));
    expect(await rules(short)).toEqual(['bleed']);
  });

  test('type size: everything a tenth smaller', async () => {
    expect(await rules(shift(0, 0, 0.9))).toEqual(['type size']);
  });

  test('line: a tenth of a millimetre, drawn or filled', async () => {
    const stroke = (c: string) => `${c}0.283 w 0 0 0 1 K 60 100 m 120 100 l S\n`;
    expect(await rules(redraw(card, stroke))).toEqual(['line']);
    const rule = (c: string) => `${c}60 100 60 0.283 re f\n`;
    expect(await rules(redraw(card, rule))).toEqual(['line']);
  });
});

describe('the text', () => {
  const letters = (c: string) => parts(c).filter((p) => !isColour(p));

  test('text: one character dropped', async () => {
    const dropped = redraw(card, (c) => c.replace(letters(c)[3], ''));
    expect(await rules(dropped)).toEqual(['text']);
  });

  test('text: an empty box instead of a character', async () => {
    const box = '40 60 m 46 60 l 46 67 l 40 67 l h 41 61 m 41 66 l 45 66 l 45 61 l h\nf\n';
    expect(await rules(redraw(card, (c) => c.replace(letters(c)[3], box)))).toEqual(['text']);
  });

  test('text: a look-alike instead of the character that was typed', async () => {
    const printed = await cardPdf([
      await make(named(['高橋 健一', '']), { style: 'yohaku', side: 'front' }),
    ]);
    const texts = plain[0].texts.map((t) =>
      t === PEOPLE.sato.name ? '髙橋 健一' : t === PEOPLE.sato.mail ? 'mail@example.co.jp' : t
    );
    expect(await rules(printed, [{ texts }])).toEqual(['text']);
    const right = texts.map((t) => t.replace('髙', '高'));
    expect(await rules(printed, [{ texts: right }])).toEqual([]);
  });

  test('text: the normal form instead of the variant', async () => {
    const [variant, normal] = ['辻\u{E0100} 葵', '辻 葵'];
    const printed = await cardPdf([await make({ name: normal }, { style: 'men', side: 'front' })]);
    expect(await rules(printed, [{ texts: [variant] }])).toEqual(['text']);
    expect(await rules(printed, [{ texts: [normal] }])).toEqual([]);
  });

  test('text: another name on the seal, or none', async () => {
    const seal = async (texts: string[], says: string | undefined) => {
      const printed = await make({ name: '佐藤 健一' }, { style: 'in', side: 'front' });
      return rules(cardPdf([printed]), [{ texts, seal: says }]);
    };
    expect(await seal(['佐藤 健一'], '佐藤')).toEqual([]);
    for (const other of ['佐', '佐藤健', '藤佐', undefined])
      expect(await seal(['佐藤 健一'], other)).toEqual(['text']);
  });

  // the numbers are those of the glyphs macOS picks (CoreText, the same in all weights)
  test.each([
    ['辻\u{E0100}', { 'sans-jp-500': 16244, 'serif-jp-500': 16258, 'udmincho-700': 11682 }],
    ['葛\u{E0100}', { 'sans-jp-500': 16220, 'serif-jp-500': 16235, 'udmincho-700': 11615 }],
  ])('variant forms are read as macOS reads them: %s', (text, glyphs) => {
    for (const [face, glyph] of Object.entries(glyphs)) expect(variantIn(face, text)).toBe(glyph);
  });

  test('overlap: a character on top of another', async () => {
    const twice = redraw(card, (c) => c + moved(letters(c)[0], 0.4, 0));
    expect(await rules(twice)).toEqual(['overlap', 'text']);
  });

  test('thin: white strokes that ink would run into', async () => {
    const small = redraw(band, (c) =>
      parts(c)
        .map((p) => (isColour(p) ? p : moved(p, 0, 0, 0.5, 9, 50)))
        .join('')
    );
    expect(await rules(small)).toEqual(expect.arrayContaining(['thin']));
  });

  test('contrast: white type where the colour is missing', async () => {
    const bare = redraw(band, (c) => c.replace(parts(c)[1], ''));
    expect(await rules(bare)).toEqual(['contrast']);
  });
});

describe('the QR code', () => {
  /** Replace the code, or draw it elsewhere. */
  const recode = (change: (part: string) => string) =>
    redraw(code, (c) =>
      parts(c)
        .map((p) => (isCode(p) ? change(p) : p))
        .join('')
    );
  // where kado puts it: 13 mm, from 5.8 mm and 6.1 mm of the card's lower left corner
  const [left, bottom, side] = [3 + 5.8, 3 + 6.1, 13];
  const [cx, cy] = [left + side / 2, bottom + side / 2];

  /** A code of our own, every square or every row of squares by itself. */
  const own = (text: string, by: 'square' | 'row') => () => {
    const qr = qrcode(0, 'M');
    qr.addData(text, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    const u = (side / n) * (72 / 25.4);
    const [x0, y0] = [(left * 72) / 25.4, ((bottom + side) * 72) / 25.4];
    let out = '';
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue;
        let end = x + 1;
        if (by === 'row') while (end < n && qr.isDark(y, end)) end++;
        const [l, r] = [x0 + x * u, x0 + end * u];
        const [t, b] = [y0 - y * u, y0 - (y + 1) * u];
        out += `${[l, r, t, b].map((v) => v.toFixed(3)).join(' ')} `.replace(
          /(\S+) (\S+) (\S+) (\S+) /,
          '$1 $4 m $2 $4 l $2 $3 l $1 $3 l h\nf\n'
        );
        x = end - 1;
      }
    return out;
  };
  const latin = 'MECARD:N:Chen Meiling;TEL:+818000000000;EMAIL:mei@example.com;;';

  test('qr content: says something else than it should', async () => {
    expect(await rules(code, [{ ...coded[0], qr: SAYS.chen.back.qr }])).toEqual(['qr content']);
  });

  test('qr content: there is none', async () => {
    expect(
      await rules(
        recode(() => ''),
        coded
      )
    ).toEqual(['qr content']);
  });

  test('qr size: 9 mm, and 11 mm for a dense one', async () => {
    const at = (mm: number) => recode((p) => moved(p, 0, 0, mm / side, cx, cy));
    expect(await rules(at(11.5), coded)).toEqual(['qr size']); // 33 squares: dense
    expect(await rules(at(9), coded)).toEqual(['qr size', 'qr squares']);
  });

  test('qr squares: too small for a phone', async () => {
    const long = `${latin} `.repeat(3);
    expect(await rules(recode(own(long, 'square')), [{ ...coded[0], qr: long }])).toEqual([
      'qr seams',
      'qr squares',
    ]);
  });

  test('qr seams: squares or rows painted side by side', async () => {
    const wanted = [{ ...coded[0], qr: latin }];
    expect(await rules(recode(own(latin, 'square')), wanted)).toEqual(['qr seams']);
    expect(await rules(recode(own(latin, 'row')), wanted)).toEqual(['qr seams']);
  });

  test('qr border: something closer than four squares', async () => {
    const near = recode((p) => `${p}64 40 m 69 40 l 69 45 l 64 45 l h\nf\n`);
    expect(await rules(near, coded)).toEqual(expect.arrayContaining(['qr border']));
    expect(
      await rules(
        recode((p) => moved(p, -5, 0)),
        coded
      )
    ).toEqual(['qr border', 'safe']);
  });

  test('qr ink: in colour', async () => {
    const violet = recode((p) => `0.7 0.75 0.15 0 k\n${p}0 0 0 1 k\n`);
    expect(await rules(violet, coded)).toEqual(['qr ink']);
  });
});

describe('against the plan', () => {
  const planned = async (change: (code: string) => string) => {
    const plan = await make(PEOPLE.sato, { side: 'front', style: 'yohaku' });
    return rules(redraw(card, change), [{ ...plain[0], plan }]);
  };
  const letters = (c: string) => parts(c).filter((p) => !isColour(p));

  test('plan: one letter a hair off its place', async () => {
    const nudge = (c: string) => c.replace(letters(c)[3], moved(letters(c)[3], 0.01, 0));
    expect(await rules(redraw(card, nudge))).toEqual([]);
    expect(await planned(nudge)).toEqual(['plan']);
  });

  test('plan: another ink of the design', async () => {
    expect(await planned((c) => c.replace('0 0 0 1 k', '0 0 0 0.75 k'))).toEqual(['plan']);
  });

  test('plan: an outline more', async () => {
    expect(await planned((c) => c + moved(letters(c)[0], 0, 0))).toEqual(
      expect.arrayContaining(['plan'])
    );
  });
});
