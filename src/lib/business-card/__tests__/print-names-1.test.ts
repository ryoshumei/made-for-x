import { RARE_NAMES, named, saysNamed } from './people';
import { describePrinting } from './print/cards';

describe('old forms', () => {
  for (const who of ['takahashi', 'yamazaki', 'yoshida', 'watanabe'] as const) {
    const person = named(RARE_NAMES[who]);
    describePrinting(`${person.name} (${who})`, person, saysNamed(person));
  }
});
