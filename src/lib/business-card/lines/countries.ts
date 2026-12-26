/**
 * Which country an address is in. Its name at the end says so, or the shape of
 * its postcode, or a city that everybody knows. A phone number without a + is a
 * number of that country. Where nothing speaks for a country, there is none.
 */
import { isJapanese } from '../text';

interface Country {
  /** Two letters, as in ISO 3166. */
  iso: string;
  /** As people close an address with it. */
  names: string[];
  cities: string[];
  /** The code stands in front of the city: 10115 Berlin. */
  isCodeFirst: boolean;
}

/** Code, * where the postcode stands in front of the city; the names; the cities. */
const LIST = `
JP|Japan|Tokyo,Osaka,Kyoto,Yokohama,Nagoya,Sapporo,Fukuoka,Kobe,Sendai,Hiroshima,Nara,Okinawa,Hokkaido,Kawasaki,Saitama,Chiba,Kanagawa,Niigata,Kanazawa,Nagano,Shizuoka,Hamamatsu,Okayama,Kumamoto,Kagoshima,Naha,Kitakyushu
US|USA,U.S.A.,United States,United States of America|New York,Los Angeles,San Francisco,Chicago,Boston,Seattle,Austin,Houston,Dallas,Denver,Atlanta,Miami,Philadelphia,San Diego,Las Vegas,Honolulu,Brooklyn,Manhattan,Queens,Phoenix,Detroit,Minneapolis,Nashville,Baltimore,Pittsburgh,Cleveland,Sacramento,Oakland,Salt Lake City,New Orleans,Orlando,Tampa,Charlotte,Raleigh,Milwaukee,Kansas City,St. Louis,Cincinnati,Indianapolis,Santa Fe,Tucson,Albuquerque,Anchorage,Boise,Asheville
GB|UK,U.K.,United Kingdom,Great Britain,England,Scotland,Wales,Northern Ireland|London,Edinburgh,Glasgow,Manchester,Bristol,Leeds,Liverpool,Oxford,Brighton,Cardiff,Belfast,Sheffield,Nottingham,Newcastle upon Tyne,Leicester,Norwich,Exeter,Aberdeen,Dundee,Swansea,Southampton
IE|Ireland,Éire,Republic of Ireland|Dublin,Cork,Galway,Limerick
CA|Canada|Toronto,Montreal,Montréal,Vancouver,Ottawa,Calgary,Edmonton,Winnipeg,Halifax,Québec
AU|Australia|Sydney,Melbourne,Brisbane,Perth,Adelaide,Canberra,Hobart,Darwin
NZ|New Zealand,Aotearoa|Auckland,Wellington,Christchurch,Dunedin
DE*|Germany,Deutschland|Berlin,Munich,München,Hamburg,Cologne,Köln,Frankfurt,Frankfurt am Main,Stuttgart,Düsseldorf,Leipzig,Dresden,Hannover,Nürnberg,Nuremberg,Bremen,Essen,Dortmund,Bonn,Freiburg,Heidelberg,Mannheim,Karlsruhe,Augsburg,Münster,Kiel,Lübeck,Potsdam,Mainz,Göttingen,Jena,Weimar,Erfurt,Rostock,Kassel,Bochum,Bielefeld,Regensburg,Würzburg,Tübingen,Aachen
AT*|Austria,Österreich|Vienna,Wien,Graz,Linz,Salzburg,Innsbruck,Klagenfurt
CH*|Switzerland,Schweiz,Suisse,Svizzera|Zurich,Zürich,Geneva,Genève,Genf,Basel,Bern,Lausanne,Luzern,Lucerne,Winterthur,Lugano,St. Gallen
LI*|Liechtenstein|Vaduz
FR*|France|Paris,Lyon,Marseille,Toulouse,Bordeaux,Nantes,Lille,Strasbourg,Nice,Montpellier,Rennes,Grenoble,Dijon,Rouen,Angers,Reims,Nancy,Metz,Avignon
BE*|Belgium,België,Belgique,Belgien|Brussels,Bruxelles,Brussel,Antwerp,Antwerpen,Ghent,Gent,Bruges,Brugge,Liège,Leuven,Namur
NL*|Netherlands,The Netherlands,Nederland|Amsterdam,Rotterdam,Utrecht,Den Haag,The Hague,Eindhoven,Groningen,Leiden,Delft,Haarlem,Maastricht,Nijmegen,Arnhem,Tilburg,Breda
LU*|Luxembourg,Luxemburg|Luxembourg
IT*|Italy,Italia|Rome,Roma,Milan,Milano,Florence,Firenze,Naples,Napoli,Turin,Torino,Bologna,Venice,Venezia,Genova,Genoa,Verona,Palermo,Padova,Bari,Catania,Trieste,Pisa,Siena,Modena,Parma
ES*|Spain,España|Madrid,Barcelona,Valencia,Seville,Sevilla,Bilbao,Zaragoza,Málaga,Granada,Alicante,Palma,Girona,Salamanca
PT*|Portugal|Lisbon,Lisboa,Porto,Coimbra,Braga,Faro
SE*|Sweden,Sverige|Stockholm,Gothenburg,Göteborg,Malmö,Uppsala,Lund,Umeå,Linköping,Örebro,Västerås
NO*|Norway,Norge|Oslo,Bergen,Trondheim,Stavanger,Tromsø
DK*|Denmark,Danmark|Copenhagen,København,Aarhus,Odense,Aalborg
FI*|Finland,Suomi|Helsinki,Espoo,Tampere,Turku,Oulu
IS*|Iceland,Ísland|Reykjavik,Reykjavík
EE*|Estonia,Eesti|Tallinn,Tartu
LV|Latvia,Latvija|Riga,Rīga
LT*|Lithuania,Lietuva|Vilnius,Kaunas
PL*|Poland,Polska|Warsaw,Warszawa,Krakow,Kraków,Wrocław,Gdańsk,Poznań,Łódź,Katowice,Lublin
CZ*|Czechia,Czech Republic,Česko,Česká republika|Prague,Praha,Brno,Ostrava,Plzeň,Olomouc
SK*|Slovakia,Slovensko|Bratislava,Košice
HU*|Hungary,Magyarország|Budapest,Debrecen,Szeged,Pécs
RO*|Romania,România|Bucharest,București,Cluj-Napoca,Timișoara,Iași,Brașov
BG*|Bulgaria|Sofia,Plovdiv,Varna
GR*|Greece,Hellas|Athens,Thessaloniki,Patras,Heraklion
CY*|Cyprus|Nicosia,Limassol
HR*|Croatia,Hrvatska|Zagreb,Split
SI*|Slovenia,Slovenija|Ljubljana,Maribor
RS*|Serbia,Srbija|Belgrade,Beograd
BA|Bosnia and Herzegovina|Sarajevo
MK|North Macedonia|Skopje
AL|Albania|Tirana
UA|Ukraine|Kyiv,Kiev,Lviv,Odesa,Kharkiv
RU|Russia|Moscow,Saint Petersburg,St. Petersburg
GE||Tbilisi
AM|Armenia|Yerevan
KZ|Kazakhstan|Almaty,Astana
UZ|Uzbekistan|Tashkent
TR*|Türkiye,Turkey|Istanbul,İstanbul,Ankara,Izmir,İzmir,Antalya,Bursa
IL|Israel|Tel Aviv,Jerusalem,Haifa
LB|Lebanon|Beirut
JO||Amman
EG|Egypt|Cairo
SA|Saudi Arabia,KSA,K.S.A.|Riyadh,Jeddah
AE|United Arab Emirates,UAE,U.A.E.|Dubai,Abu Dhabi,Sharjah
QA|Qatar|Doha
KW|Kuwait|Kuwait City
BH|Bahrain|Manama
MT|Malta|Valletta
MC*|Monaco|
MU|Mauritius|Port Louis
AZ|Azerbaijan,Azərbaycan|Baku,Bakı
BY*|Belarus|Minsk
MD|Moldova|Chișinău,Chisinau
ME*|Montenegro|Podgorica
XK*|Kosovo|Pristina,Prishtina
JM|Jamaica|
TT|Trinidad and Tobago|Port of Spain
BB|Barbados|
BS|Bahamas,The Bahamas|
DO|Dominican Republic,República Dominicana|Santo Domingo
GT|Guatemala|Guatemala City
HN|Honduras|Tegucigalpa
SV|El Salvador|San Salvador
NI|Nicaragua|Managua
BO|Bolivia|La Paz
PY|Paraguay|Asunción
VE|Venezuela|Caracas
DZ*|Algeria,Algérie|Algiers,Alger
ZM|Zambia|Lusaka
ZW|Zimbabwe|Harare
BW|Botswana|Gaborone
NA|Namibia|Windhoek
MZ|Mozambique,Moçambique|Maputo
AO|Angola|Luanda
CM|Cameroon,Cameroun|Douala,Yaoundé
CI|Côte d'Ivoire,Ivory Coast|Abidjan
MG*|Madagascar|Antananarivo
SC|Seychelles|
MV|Maldives|Malé
BN|Brunei,Brunei Darussalam|Bandar Seri Begawan
FJ|Fiji|Suva
IQ|Iraq|Baghdad,Erbil
IR|Iran|Tehran
KG|Kyrgyzstan|Bishkek
BT|Bhutan|Thimphu
OM|Oman|Muscat
MA*|Morocco,Maroc|Casablanca,Rabat,Marrakech
TN*|Tunisia,Tunisie|Tunis
NG|Nigeria|Lagos,Abuja
GH|Ghana|Accra
KE|Kenya|Nairobi,Mombasa
TZ|Tanzania|Dar es Salaam
UG|Uganda|Kampala
ET|Ethiopia|Addis Ababa
RW|Rwanda|Kigali
SN|Senegal|Dakar
ZA|South Africa|Cape Town,Johannesburg,Durban,Pretoria
CN|China,PR China,P.R. China,P. R. China|Beijing,Shanghai,Shenzhen,Guangzhou,Chengdu,Hangzhou,Nanjing,Wuhan,Xi'an,Tianjin,Chongqing,Suzhou,Dalian,Qingdao,Xiamen
HK|Hong Kong|Kowloon,Hong Kong
MO|Macau,Macao|Macau
TW|Taiwan|Taipei,Kaohsiung,Taichung,Tainan,Hsinchu
KR|South Korea,Korea,Republic of Korea|Seoul,Busan,Incheon,Daegu,Daejeon,Gwangju,Suwon
SG|Singapore|Singapore
MY*|Malaysia|Kuala Lumpur,Penang,George Town,Johor Bahru
ID|Indonesia|Jakarta,Bandung,Surabaya,Yogyakarta,Denpasar,Ubud
TH|Thailand|Bangkok,Chiang Mai,Phuket
VN|Vietnam,Viet Nam,Việt Nam|Hanoi,Hà Nội,Ho Chi Minh City,Hồ Chí Minh,TP. Hồ Chí Minh,TP.HCM,Saigon,Sài Gòn,Da Nang,Đà Nẵng
PH|Philippines|Manila,Quezon City,Makati,Makati City,Taguig,Pasig,Cebu City
KH|Cambodia|Phnom Penh,Siem Reap
LA|Laos|Vientiane
MM|Myanmar|Yangon
MN|Mongolia|Ulaanbaatar
IN|India|Mumbai,Delhi,New Delhi,Bangalore,Bengaluru,Chennai,Kolkata,Hyderabad,Pune,Ahmedabad,Jaipur,Kochi
PK|Pakistan|Karachi,Lahore,Islamabad
BD|Bangladesh|Dhaka
LK|Sri Lanka|Colombo,Kandy
NP|Nepal|Kathmandu
MX*|Mexico,México|Mexico City,Ciudad de México,CDMX,Guadalajara,Monterrey,Oaxaca
BR|Brazil,Brasil|São Paulo,Sao Paulo,Rio de Janeiro,Brasília,Curitiba,Porto Alegre,Recife,Belo Horizonte,Florianópolis
AR*|Argentina|Buenos Aires,Rosario
CL*|Chile|Santiago de Chile,Valparaíso
CO|Colombia|Bogotá,Bogota,Medellín
PE|Peru,Perú|Lima,Cusco
EC|Ecuador|Quito,Guayaquil
UY|Uruguay|Montevideo
CR|Costa Rica|San José
PA|Panama,Panamá|Panama City
CU|Cuba|Havana,La Habana`;

const COUNTRIES: readonly Country[] = LIST.trim()
  .split('\n')
  .map((line) => {
    const [iso, names, cities] = line.split('|');
    const list = (words: string) => words.split(',').filter(Boolean);
    return {
      iso: iso.slice(0, 2),
      isCodeFirst: iso.endsWith('*'),
      names: list(names),
      cities: list(cities),
    };
  });

/** Every country and city of the list, for whoever wants to know what is a place. */
export const PLACES: readonly string[] = COUNTRIES.flatMap(({ names, cities }) => [
  ...names,
  ...cities,
]);

const escaped = (name: string): string => name.replace(/\./g, '\\.');
const closing = (isWanted: (country: Country) => boolean): RegExp => {
  const names = COUNTRIES.filter(isWanted).flatMap((country) => country.names.map(escaped));
  // the longer name first: South Korea before Korea
  // Kingdom of Bahrain, State of Qatar
  return RegExp(
    `,? (?:(?:the )?(?:kingdom|state|sultanate|principality|(?:federal |islamic )?republic) of )?(${names.sort((a, b) => b.length - a.length).join('|')})\\.?$`,
    'i'
  );
};
/** A country at the end of an address, behind a space. */
export const COUNTRY = closing(({ isCodeFirst }) => !isCodeFirst);
/** One that writes the postcode in front of the city. */
export const CODE_FIRST = closing(({ isCodeFirst }) => isCodeFirst);

const byName = new Map(
  COUNTRIES.flatMap(({ iso, names }) => names.map((name) => [name.toLowerCase(), iso] as const))
);
const byCity = new Map<string, string>();
for (const { iso, cities } of COUNTRIES)
  for (const city of cities) byCity.set(city.toLowerCase(), iso);

/** Codes only one country writes like this. */
const CODES: [iso: string, code: RegExp][] = [
  ['GB', /(?:^|[ ,])[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}(?=[ ,]|$)/],
  ['CA', /(?:^|[ ,])[A-Z]\d[A-Z] ?\d[A-Z]\d(?=[ ,]|$)/],
  [
    'US',
    /(?:^|[ ,])(?:A[LKZR]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY]),? \d{5}(?:-\d{4})?(?=[ ,]|$)/,
  ],
  ['AU', /(?:^|[ ,])(?:NSW|VIC|QLD|WA|SA|TAS|ACT|NT) \d{4}(?=[ ,]|$)/],
  ['NL', /(?:^|[ ,])[1-9]\d{3} ?[A-Z]{2} \p{Lu}/u],
  ['BR', /(?:^|[ ,])\d{5}-\d{3}(?=[ ,]|$)/],
  ['PT', /(?:^|[ ,])\d{4}-\d{3}(?=[ ,]|$)/],
  ['PL', /(?:^|[ ,])\d{2}-\d{3} \p{Lu}/u],
  ['JP', /(?:^|[ ,])\d{3}-\d{4}(?=[ ,]|$)/],
];
/** Kinsale, Co. Cork: the counties in Ireland, and those in the north. */
const COUNTIES: [iso: string, county: RegExp][] = [
  [
    'GB',
    /(?:^|[ ,])(?:Co\.?|County) (?:Antrim|Armagh|(?:London)?derry|Down|Fermanagh|Tyrone|Durham)(?=[ ,]|$)/i,
  ],
  [
    'IE',
    /(?:^|[ ,])(?:Co\.?|County) (?:Carlow|Cavan|Clare|Cork|Donegal|Dublin|Galway|Kerry|Kildare|Kilkenny|Laois|Leitrim|Limerick|Longford|Louth|Mayo|Meath|Monaghan|Offaly|Roscommon|Sligo|Tipperary|Waterford|Westmeath|Wexford|Wicklow)(?=[ ,]|$)/i,
  ],
];
/** Streets that say in which language, with a code of that many digits. */
const STREETS: [iso: string, digits: number, street: RegExp][] = [
  ['DE', 5, /stra(?:ß|ss)e|str\.|platz|allee|gasse|weg(?=[ ,])|damm|ufer/i],
  ['FR', 5, /(?:^|[ ,])(?:rue|quai|chemin|impasse|boulevard|place|cours|all[ée]e)(?=[ ,])/i],
  ['IT', 5, /(?:^|[ ,])(?:via|viale|piazza|piazzale|corso|vicolo|largo)(?=[ ,])/i],
  ['ES', 5, /(?:^|[ ,])(?:calle|c\/|avda|avenida|paseo|plaza|carrer|ronda)(?=[ ,.])/i],
  ['FI', 5, /katu(?=[ ,])|tie(?=[ ,])/i],
];

const IN_LETTERS: [iso: string, words: RegExp][] = [
  ['KR', /\p{Script=Hangul}/u],
  // but 香港中路 is a street in 青岛
  ['HK', /(?:香港|九[龍龙])(?![东東西南北中]?路)|新界/],
  ['MO', /澳[門门](?![东東西南北中]?路)/],
  [
    'TW',
    /[臺台][北中南東灣湾]|新北市|桃園市|高雄|基隆|新竹|苗栗|彰化|南投|雲林|嘉義|屏東|宜蘭|花蓮|澎湖|金門/,
  ],
  ['VN', /(?:^|[ ,])(?:quận|phường|huyện|đường|thành phố|tỉnh)(?=[ ,])/iu],
  [
    'CN',
    /[省栋层厦]|(?:北京|上海|天津|重庆|广州|深圳|杭州|南京|成都|武汉|苏州|西安|青岛|大连|厦门)市?|[\p{Script=Han}]市[\p{Script=Han}]{1,4}区[^都道府県]*[路街]/u,
  ],
];

/** The country an address is in, as two letters. Undefined when it doesn't say. */
export function countryOf(address: string): string | undefined {
  const text = address.trim();
  if (!text) return undefined;
  if (isJapanese(text) && /〒|[ぁ-んァ-ヶ]|丁目|番地|県|東京都|北海道|京都府|大阪府/.test(text))
    return 'JP';
  const letters = IN_LETTERS.find(([, words]) => words.test(text));
  if (letters) return letters[0];
  // 渋谷区神南0-0-0, 札幌市中央区
  if (isJapanese(text)) return /[ぁ-んァ-ヶ]|[市区町村郡]/.test(text) ? 'JP' : undefined;
  const name = [COUNTRY, CODE_FIRST].map((names) => names.exec(` ${text}`)?.[1]).find(Boolean);
  if (name) return byName.get(name.toLowerCase());
  const code = [...CODES, ...COUNTIES].find(([, shape]) => shape.test(text));
  if (code) return code[0];
  const parts = text.split(/, ?/).map((part) => part.replace(/(?:^| )[\d-]*\d(?= |$)/g, '').trim());
  const city = parts.map((part) => byCity.get(part.toLowerCase())).findLast(Boolean);
  if (city) return city;
  const digits = [...text.matchAll(/(?:^|[ ,])(\d{4,5})(?=[ ,])/g)].map(
    ([, code_]) => code_.length
  );
  return STREETS.find(([, count, street]) => digits.includes(count) && street.test(text))?.[0];
}
