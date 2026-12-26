import { RARE_NAMES, named, saysNamed } from './people';
import { describePrinting } from './print/cards';

describe('Chinese and Vietnamese', () => {
  for (const who of ['chenwei', 'liu', 'zhang', 'nguyen'] as const) {
    const person = named(RARE_NAMES[who]);
    describePrinting(`${person.name} (${who})`, person, saysNamed(person));
  }
});
