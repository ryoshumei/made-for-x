import { PEOPLE, SAYS } from './people';
import { describePrinting } from './print/cards';

describePrinting('a freelancer', PEOPLE.hayashi, SAYS.hayashi);
describePrinting('someone with a reading and no website', PEOPLE.chen, SAYS.chen);
describePrinting('letters only', PEOPLE.dubois, SAYS.dubois);
describePrinting('a name and a mail address', PEOPLE.mori, SAYS.mori);
