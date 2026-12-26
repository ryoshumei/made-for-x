import { cardPdf, stylesFor } from '..';
import { MORE_NAMES, named, saysNamed } from './people';
import { describePrinting, make } from './print/cards';
import { check } from './print/check';

describe('other variants, and letters that look like others', () => {
  for (const who of ['kanda', 'katsuragi2', 'sakaki', 'mendeleev', 'gagami'] as const) {
    const person = named(MORE_NAMES[who]);
    describePrinting(`${person.name} (${who})`, person, saysNamed(person));
  }

  test('a form that only one typeface draws: the other styles say so', async () => {
    const person = named(MORE_NAMES.watanabe3);
    const missing = (field: 'name' | 'seal') => [
      { kind: 'missing', field, chars: ['邉\u{E0102}'] },
    ];
    const fine: string[] = [];
    for (const style of stylesFor(person)) {
      const plan = await make(person, { style, side: 'front' });
      // on this one the name is fine, only the seal isn't: another one, and the name stays
      if (style === 'in') {
        expect(plan.problems).toEqual(missing('seal'));
        const again = await make({ ...person, seal: '渡辺' }, { style, side: 'front' });
        expect(again.problems).toEqual([]);
      } else if (plan.problems.length) expect(plan.problems).toEqual(missing('name'));
      else {
        fine.push(style);
        const { texts } = saysNamed(person).front;
        expect(await check(await cardPdf([plan]), [{ texts, plan }])).toEqual([]);
      }
    }
    expect(fine).toEqual(['tate']);
  });

  // two letters with one code are set as two, or the initials would be four on a seal for two
  const person = named(['\u01C5emal \u01C8ubić', '\u01C5emal \u01C8ubić']);
  const says = saysNamed(named(['Džemal Ljubić', 'Džemal Ljubić']));
  describePrinting('two letters with one code', person, says);
});
