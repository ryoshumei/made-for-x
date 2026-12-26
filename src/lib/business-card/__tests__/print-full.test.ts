import { PEOPLE, SAYS } from './people';
import { describePrinting } from './print/cards';

describePrinting('an employee', PEOPLE.sato, SAYS.sato);
describePrinting('a typical company signature', PEOPLE.yamada, SAYS.yamada);
