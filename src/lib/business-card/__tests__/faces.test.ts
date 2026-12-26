import { cardPdf } from '..';
import type { Person } from '../types';
import { PEOPLE, RARE_NAMES, SAYS, named, saysNamed } from './people';
import { make } from './print/cards';
import { check, readings } from './print/check';

describe('a line is set in one family', () => {
  /** The faces the name and the address were printed in, read from the PDF. */
  const faces = async (person: Person) => {
    const card = await make(person, { style: 'yohaku', side: 'front' });
    const { texts } = saysNamed(person).front;
    const [page] = await readings(await cardPdf([card]), [{ texts }]);
    const said = page.map((r) => r.text).join('');
    const family = (text: string) => {
      const from = said.indexOf(text.replace(/ /g, ''));
      const to = from + text.replace(/ /g, '').length;
      let at = 0;
      const own = page.filter((r) => {
        const here = at;
        at += r.text.length;
        return here >= from && here < to;
      });
      return [...new Set(own.map((r) => r.face))];
    };
    return { name: family(person.name!), address: family('東京都渋谷区神南') };
  };

  test('髙 is in the style’s own face, so nothing changes', async () => {
    expect(await faces(named(['髙橋 健一', 'Kenichi Takahashi']))).toEqual({
      name: ['zen-500'],
      address: ['zen-400'],
    });
  });

  test('a variant form moves the whole name to Noto Sans JP', async () => {
    expect((await faces(named(RARE_NAMES.tsuji))).name).toEqual(['sans-jp-500']);
  });

  test('simplified characters move the name to Noto Sans SC and leave the Japanese lines', async () => {
    expect(await faces(named(RARE_NAMES.chenwei))).toEqual({
      name: ['sans-sc-500'],
      address: ['zen-400'],
    });
  });

  test('a sign between Japanese and Latin words looks the same wherever the line breaks', async () => {
    const company = '株式会社みほんサンプルデザイン研究所 × Tokyo Branch';
    for (const style of ['yohaku', 'dai', 'men', 'in', 'kado', 'tate'] as const) {
      const card = await make({ ...PEOPLE.sato, company }, { style, side: 'front', qr: true });
      expect(card.problems).toEqual([]);
      const texts = [...SAYS.sato.front.texts.slice(1), company];
      const [page] = await readings(await cardPdf([card]), [{ texts }]);
      expect(page.find((r) => r.text === '×')?.face).toMatch(/^zen/);
    }
  });

  test('a rare character in the address takes the other small lines along', async () => {
    const card = await make(
      { ...PEOPLE.sato, addr: '東京都渋谷区𠮷町0-0-0' },
      { style: 'yohaku', side: 'front' }
    );
    const texts = SAYS.sato.front.texts.concat('𠮷町');
    const [page] = await readings(await cardPdf([card]), [{ texts }]);
    const small = page.filter((r) => /\p{Script=Han}|\p{Script=Hiragana}/u.test(r.text));
    expect(new Set(small.map((r) => r.face))).toEqual(new Set(['sans-jp-400', 'zen-500']));
  });
});

describe('what no font has', () => {
  test.each([
    ['김민수', ['김', '민', '수']],
    ['山田 😀', ['😀']],
    ['𠮷田 伟', ['伟']],
    ['葛\u{E01EF}城 誠', ['葛\u{E01EF}']],
  ])('%s is reported and not printed', async (name, chars) => {
    const card = await make(named([name, 'Somebody']), { style: 'men', side: 'front' });
    expect(card.problems).toEqual([{ kind: 'missing', field: 'name', chars }]);
    await expect(cardPdf([card])).rejects.toThrow('missing');
  });

  test('a seal without its letters is reported on the back too', async () => {
    const person = { name: 'דוד כהן', roma: 'David Cohen' };
    const [seal, plain] = await Promise.all(
      (['in', 'yohaku'] as const).map((style) => make(person, { style, side: 'back' }))
    );
    expect(seal.problems).toEqual([{ kind: 'missing', field: 'seal', chars: ['ד', 'כ'] }]);
    expect(plain.problems).toEqual([]);
  });

  test('a variant that asks for the normal form is not a problem', async () => {
    // U+E0101 after 辻 means the two-dot form these fonts draw anyway
    const person = { name: '辻\u{E0101} 葵' };
    const card = await make(person, { style: 'men', side: 'front' });
    expect(card.problems).toEqual([]);
    expect(await check(await cardPdf([card]), [{ texts: ['辻 葵'] }])).toEqual([]);
  });
});
