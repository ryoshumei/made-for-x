import { PEOPLE, SAYS } from './people';
import { describePrinting } from './print/cards';

describePrinting('more than a card can take', PEOPLE.hasegawa, SAYS.hasegawa, {
  mayOverflow: true,
});
