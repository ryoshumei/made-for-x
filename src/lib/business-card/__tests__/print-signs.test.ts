import type { Person, Side } from '../types';
import { PEOPLE, SAYS, type Says } from './people';
import { describePrinting } from './print/cards';

/** The employee's card with other lines, and what these say where it isn't what was typed. */
function describeWith(what: string, more: Person, prints: Partial<Record<Side, Says['lines']>>) {
  const { front, back } = SAYS.sato;
  describePrinting(
    what,
    { ...PEOPLE.sato, ...more },
    {
      front: { ...front, lines: { ...front.lines, ...prints.front } },
      back: { ...back, lines: { ...back.lines, ...prints.back } },
    }
  );
}

// from a reviewer's lists: signs and small kana bring white of their own, which the setting takes
// back, and still a space that was typed has to be seen
describe('signs beside spaces', () => {
  const company = 'R&D “みほん” センター';
  describeWith('quotes', { company }, { front: { company } });

  for (const sign of ['·', '•', '›', '»']) {
    const title = `シニアマネージャー ${sign} Brand Design and Communication Lead`;
    const titleEn = 'Senior Manager';
    describeWith(sign, { title, titleEn }, { front: { title }, back: { title: titleEn } });
  }

  const [name, yomi] = ['佐藤 Ken太郎', 'さとう ゃゅょ'];
  const roma = 'Kentaro Sato';
  describeWith(
    'a Latin word in a name, and small kana at the start',
    { name, yomi, roma },
    { front: { name, yomi }, back: { name: roma } }
  );

  const addr = '東京都渋谷区神南0-0-0 みほんビル ⁄Tower A⁄ 3F';
  describeWith(
    'the slash of a fraction',
    { addr },
    { front: { addr: `〒150-0041 ${addr.replace(/⁄/g, '/')}` } }
  );
});
