import { RARE_NAMES, named, saysNamed } from './people';
import { describePrinting } from './print/cards';

describe('old forms and variants', () => {
  for (const who of ['watanabe2', 'tsuji', 'katsuragi'] as const) {
    const person = named(RARE_NAMES[who]);
    describePrinting(`${person.name} (${who})`, person, saysNamed(person));
  }
});
