import { compare } from '../proofs/pasted';
import { readSignature } from '../signature';
import { clean, fold } from '../text';
import type { Part, Person } from '../types';
import { dropped } from './dropped';
import { MARKED } from './marked';

/** As typed, but in ordinary letters; a name in Latin letters is said once. */
function plain(person: Person): Person {
  const even: Person = {};
  for (const [part, value] of Object.entries(person))
    if (part !== 'family') even[part as Part] = clean(fold(String(value)));
  if (even.roma === even.name) delete even.roma;
  if (even.companyEn === even.company) delete even.companyEn;
  return even;
}

describe.each(MARKED)('$kind', ({ text, person, asks, listed }) => {
  const reading = readSignature(text);

  test('every part is on its line, and nothing else is', () => {
    expect(plain(reading.person)).toEqual(plain(person));
  });
  test('it asks what nobody can know, and nothing more', () => {
    expect(reading.asks.map(({ kind }) => kind)).toEqual(asks);
  });
  test('whatever is on no line is listed', () => {
    expect(dropped(text, reading)).toEqual([]);
    const { wrong, more } = compare(text, reading);
    expect([wrong, more.map((span) => text.slice(...span))]).toEqual([[], listed]);
  });
});

test('the marks speak of every part a card has', () => {
  const parts = new Set(MARKED.flatMap(({ person }) => Object.keys(person) as Part[]));
  expect([...parts].sort()).toEqual(
    [
      ...['company', 'companyEn', 'dept', 'deptEn', 'title', 'titleEn', 'name', 'yomi', 'roma'],
      ...['zip', 'addr', 'tel', 'mobile', 'fax', 'mail', 'url', 'sns'],
    ].sort()
  );
});
