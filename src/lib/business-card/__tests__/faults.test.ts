/**
 * Faults that somebody else thought of: the fresh reviewer of the first
 * version, whose list the check then missed more than half of. Each is a good
 * card changed in one way that a print shop, or the person holding the card,
 * would notice.
 */
import { PDFName, PDFNumber } from 'pdf-lib';
import { cardPdf, type CardOptions } from '..';
import type { Side } from '../types';
import { PEOPLE, SAYS } from './people';
import { broken, make } from './print/cards';
import { check, type Rule } from './print/check';
import { isCode, isColour, moved, parts, redraw, tamper } from './print/tamper';

type Sample = 'sato' | 'yamada';
type Change = (code: string) => string;
const draw = async (who: Sample, options: Partial<CardOptions> = {}) =>
  cardPdf([await make(PEOPLE[who], { style: 'yohaku', side: 'front', ...options })]);

/** What the page should say. There is no code on these cards. */
const wanted = (who: Sample, side: Side = 'front') => [{ texts: SAYS[who][side].texts }];

const pt = (mm: number) => ((mm * 72) / 25.4).toFixed(3);
/** A filled box, in mm from the lower left corner of the page. */
const box = (x: number, y: number, w: number, h: number) =>
  `${[x, y, w, h].map(pt).join(' ')} re f\n`;
const line = (width: number, x: number, y: number, to: number) =>
  `${pt(width)} w 0 0 0 1 K ${pt(x)} ${pt(y)} m ${pt(to)} ${pt(y)} l S\n`;

const lettersOf = (code: string) => parts(code).filter((p) => !isColour(p));
/** Change some letters, counted in the order they are painted: the company first. */
const change =
  (from: number, to: number, how: (letter: string) => string): Change =>
  (code) => {
    let n = -1;
    return parts(code)
      .map((p) => (!isColour(p) && ++n >= from && n < to ? how(p) : p))
      .join('');
  };
/** The edges of a letter's outline, in mm. */
function edges(letter: string) {
  const points = [...letter.matchAll(/(-?[\d.]+) (-?[\d.]+) (?=[mlc]\n|-?[\d.]+)/g)];
  const [xs, ys] = [1, 2].map((i) => points.map((p) => (+p[i] * 25.4) / 72));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

describe('what somebody would see', () => {
  const lying: Change = change(2, 3, (letter) => {
    const [l, b, r, t] = edges(letter);
    const [x, y] = [(l + r) / 2, (b + t) / 2];
    return `q 0 -1 1 0 ${pt(x - y)} ${pt(y + x)} cm\n${letter}Q\n`;
  });
  const large: Change = change(2, 3, (letter) => {
    const [l, b, r, t] = edges(letter);
    return moved(letter, 0, 0, 1.5, (l + r) / 2, (b + t) / 2);
  });
  test.each<[string, Rule[], Change]>([
    ['a white patch over the name', ['overlap'], (c) => `${c}0 0 0 0 k\n${box(8, 7, 36, 12)}`],
    [
      'a dark patch over the address',
      ['overlap'],
      (c) => `${c}0.8 0.35 0.7 0.5 k\n${box(50, 22, 45, 14)}`,
    ],
    ['the company off the page', ['safe'], change(0, 7, (p) => moved(p, -150, 0))],
    ['one letter half off the paper', ['safe', 'setting'], change(0, 1, (p) => moved(p, -10.8, 0))],
    ['a line through the name', ['line'], (c) => c + line(0.3, 9, 12.5, 45)],
    ['a stroke that hides half the card', ['line'], (c) => c + line(30, -5, 20, 60)],
    [
      'all text fattened by an outline',
      ['line'],
      (c) => `${pt(0.3)} w 0 0 0 1 K\n${c.replace(/\nf\n/g, '\nB\n')}`,
    ],
    ['a stray 0 in the empty space', ['text'], (c) => c + moved(lettersOf(c)[9], -30, 5)],
    [
      'the company twice',
      ['text'],
      (c) =>
        c +
        lettersOf(c)
          .slice(0, 7)
          .map((p) => moved(p, 0, -12))
          .join(''),
    ],
    ['one letter 1 mm above its line', ['setting'], change(2, 3, (p) => moved(p, 0, 1))],
    ['one letter half as large again', ['setting'], large],
    ['one letter on its side', ['setting'], lying],
    ['two letters that touch', ['white'], change(3, 4, (p) => moved(p, -0.35, 0))],
    ['two lines run together', ['overlap', 'setting'], change(7, 15, (p) => moved(p, 0, -2.75))],
    ['four inks for small text', ['palette'], (c) => c.replace(/0 0 0 1 k/g, '0.5 0.4 0.4 0.6 k')],
    ['small text in pale grey', ['palette'], (c) => c.replace(/0 0 0 1 k/g, '0 0 0 0.6 k')],
  ])('%s', async (_, rules, how) => {
    const bad = await redraw(await draw('sato'), how);
    expect(broken(await check(bad, wanted('sato')))).toEqual(expect.arrayContaining(rules));
  });

  test('the space between two names is lost: KenichiSato', async () => {
    const good = await draw('sato', { side: 'back' });
    const bad = await redraw(good, (code) => {
      const all = lettersOf(code).map(edges);
      // the name is the largest line; its second word begins after the widest gap
      const name = all.flatMap(([l, b, , t], i) => (t - b > 2.6 && l < 45 && b < 14 ? [i] : []));
      const second = name.find((i) => i > name[0] && all[i][0] - all[i - 1][2] > 0.9)!;
      const gap = all[second][0] - all[second - 1][2] - 0.35;
      return change(second, second + 4, (p) => moved(p, -gap, 0))(code);
    });
    expect(broken(await check(bad, wanted('sato', 'back')))).toEqual(['setting']);
  });

  test('the labels of telephone and fax are exchanged', async () => {
    const bad = await redraw(await draw('yamada'), (code) => {
      const all = lettersOf(code).map(edges);
      let isGrey = false;
      let n = -1;
      const labels = new Map<number, number[]>(); // letters by the height of their row
      for (const p of parts(code))
        if (isColour(p)) isGrey = p.includes('0 0 0 0.75');
        else if ((n++, isGrey)) {
          const row = Math.round(all[n][1] * 2);
          labels.set(row, [...(labels.get(row) ?? []), n]);
        }
      const rows = [...labels.entries()].sort(([a], [b]) => b - a).map(([, at]) => at);
      const [tel, fax] = [rows[0], rows[rows.length - 1]];
      const down = all[tel[0]][1] - all[fax[0]][1];
      const shift = (at: number[], by: number): Change =>
        change(at[0], at[at.length - 1] + 1, (p) => moved(p, 0, by));
      return shift(fax, down)(shift(tel, -down)(code));
    });
    expect(broken(await check(bad, wanted('yamada')))).toEqual(['setting']);
  });

  test('half of the reading no longer stands beside its half of the name', async () => {
    const good = await draw('yamada', { style: 'tate' });
    expect(broken(await check(good, wanted('yamada')))).toEqual([]);
    // painted in the order one reads it, and right after the name: ヤマダ タロウ
    const { company, dept, title, name } = PEOPLE.yamada;
    const from = [company, dept, title, name, 'ヤマダ'].join('').replace(' ', '').length;
    for (const by of [2, -1]) {
      const bad = await redraw(
        good,
        change(from, from + 3, (p) => moved(p, 0, by))
      );
      expect(broken(await check(bad, wanted('yamada')))).toContain('setting');
    }
  });

  test('filled by the rule that leaves holes where strokes cross', async () => {
    const bad = await redraw(await draw('sato', { style: 'men' }), (c) =>
      c.replace(/\nf\n/g, '\nf*\n')
    );
    expect(broken(await check(bad, wanted('sato')))).toEqual(['fill']);
  });
});

describe('something is not straight', () => {
  test('the edge of the colour is 0.15 mm lower at one side', async () => {
    const bad = await redraw(await draw('sato', { style: 'men' }), (code) =>
      code.replace(
        /^0 ([\d.]+) m\n([\d.]+) \1 l\n\2 ([\d.]+) l\n/m,
        (_, top, right, bottom) =>
          `0 ${top} m\n${right} ${top} l\n${right} ${+bottom - +pt(0.15)} l\n`
      )
    );
    expect(broken(await check(bad, wanted('sato')))).toEqual(['edge']);
  });

  test('the code is turned by 1 degree', async () => {
    const [cos, sin] = [Math.cos(Math.PI / 180), Math.sin(Math.PI / 180)];
    const bad = await redraw(await draw('sato', { qr: true }), (code) =>
      parts(code)
        .map((p) => {
          if (!isCode(p)) return p;
          const [l, b, r, t] = edges(p);
          const [x, y] = [(l + r) / 2, (b + t) / 2];
          const to = [x - cos * x + sin * y, y - sin * x - cos * y].map(pt).join(' ');
          const turn = [cos, sin, -sin, cos].map((v) => v.toFixed(6)).join(' ');
          return `q ${turn} ${to} cm\n${p}Q\n`;
        })
        .join('')
    );
    const says = [{ ...wanted('sato')[0], qr: SAYS.sato.front.qr }];
    expect(broken(await check(bad, says))).toEqual(expect.arrayContaining(['qr content']));
  });
});

describe('what only another program would notice', () => {
  test.each<[string, Rule, string, number]>([
    ['the page turned', 'unknown', 'Rotate', 90],
    ['the page scaled', 'unknown', 'UserUnit', 2],
  ])('%s', async (_, rule, key, value) => {
    const bad = await tamper(await draw('sato'), (_doc, page) =>
      page.node.set(PDFName.of(key), PDFNumber.of(value))
    );
    expect(broken(await check(bad, wanted('sato')))).toEqual([rule]);
  });

  test.each<[string, Change]>([
    [
      'a stream shorter than it says',
      (s) => s.replace(/\/Length (\d+)/, (_, n) => `/Length ${`${+n - 400}`.padStart(n.length)}`),
    ],
    ['another version of the format', (s) => s.replace('%PDF-1.3', '%PDF-1.7')],
  ])('%s', async (_, how) => {
    const text = how(Buffer.from(await draw('sato')).toString('latin1'));
    const bad = Uint8Array.from(Buffer.from(text, 'latin1'));
    expect(broken(await check(bad, wanted('sato')))).toEqual(['file']);
  });
});
