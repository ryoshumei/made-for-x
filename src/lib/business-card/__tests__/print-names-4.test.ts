import { ACCENTS, named, saysNamed } from './people';
import { describePrinting } from './print/cards';

// the print check wants white between any two lines, so an accent can't touch the title above it
describe('accents and tails', () => {
  for (const who of ['capitals', 'ring', 'titled', 'icelandic', 'mixed'] as const) {
    const person = named(ACCENTS[who]);
    describePrinting(`${person.name} (${who})`, person, saysNamed(person));
  }
});
