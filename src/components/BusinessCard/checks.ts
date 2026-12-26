/** What the page says about the file before it is made: facts, questions, and what is in the way. */
import {
  BLEED,
  QR_SIZE,
  stylesFor,
  textOf,
  textOn,
  understand,
  wordsOf,
  type Card,
  type Choice,
  type Field,
  type Part,
  type Problem,
  type Side,
  type StyleId,
  type What,
} from '@/lib/business-card';
import { hasOwnEnglish, isSure, keyTo } from '@/lib/business-card/drafts/state';
import { keyOf, type Made, type Trouble } from './press';
import { cardOf, isFresh, type Pages, type Tool } from './tool';
import {
  LINES,
  STYLES,
  TROUBLES,
  WHAT,
  WITHOUT,
  askOf,
  countryWithCode,
  letterOf,
  linesOf,
  questionOf,
  type Asked,
} from './words';

/** What a button beside a check does. */
export type Act =
  /** `isNew`: there is something to write, and not only to look at. */
  | { do: 'correct'; side: Side; field: Field; isNew?: true }
  | { do: 'leave-out'; side: Side; fields: Field[] }
  | { do: 'bring-back'; side: Side; field: Field }
  | { do: 'confirm'; side: Side; field: Field }
  | { do: 'write'; side: Side; part: Part; text: string }
  | { do: 'respell'; part: 'yomi' | 'roma' }
  | { do: 'answer'; ask: Choice; option: string }
  | { do: 'locate'; country: string }
  | { do: 'style'; style: StyleId }
  | { do: 'no-qr' }
  | { do: 'retry' }
  | { do: 'reload' };

export interface Way {
  label: string;
  act: Act;
  /** This is what the card says until somebody answers. */
  isNow?: true;
}

/**
 * Where step 3 says it: in the row of a line, in the one of the QR code or of
 * what is on no line, above all rows when it is about the whole card, and
 * below them when it is about the network.
 */
export type Place = Field | 'qr' | 'rest' | 'top' | 'end';

export interface Check {
  id: string;
  at: Place;
  /**
   * `stop`: no file can be made yet. `ask`: it can, but the person should have
   * a look. `tip`: nothing is wrong, and more is possible.
   */
  tone: 'tip' | 'ask' | 'stop';
  text: string;
  /** What else there is to say about it, in small letters. */
  detail?: string;
  ways?: Way[];
  /** The answer can be any country in the world. */
  isCountry?: true;
  /** A side lacks this line: its place in the list says so already. */
  isGap?: true;
}

type Cards = Record<Side, Card | undefined>;

export const cardsOf = (state: Tool): Cards => ({
  front: cardOf(state, 'front')?.card,
  back: cardOf(state, 'back')?.card,
});

/** What one side says, line by line, and what is asked about it. */
const saidOn = ({ of, postal, card: { side } }: Made) =>
  wordsOf(understand(of.person, postal), side, of.wording[side]);

/** What the English side comes to, as far as that is known before it is made. */
const backOf = ({ resolved: { person, wording } }: Tool) =>
  wordsOf(understand(person), 'back', wording.back);

/** The English side is worth printing when it is in English only here, and says who it is. */
function hasBack(state: Tool): boolean {
  if (!isInJapanese(state)) return false;
  const { words, untranslated } = backOf(state);
  return !!(words.name || words.company) && !untranslated.includes('name');
}
const isInJapanese = ({ resolved }: Tool): boolean => stylesFor(resolved.person).includes('tate');

/** What goes to the printer: as the person said, or else what makes sense. */
export const pagesOf = (state: Tool): Pages => state.pages ?? (hasBack(state) ? 'both' : 'front');

export const sidesOf = (pages: Pages): Side[] =>
  pages === 'front' ? ['front'] : ['front', 'back'];

/** Why these sides can't be made as things are. */
export const troubleOn = (
  { missing, trouble, style }: Pick<Tool, 'missing' | 'trouble' | 'style'>,
  sides: readonly Side[]
): Trouble | undefined =>
  sides.some((side) => missing.includes(keyOf(style, side))) ? trouble : undefined;

/** What is still a guess on the back. The card on show may be older than the last answer. */
export const guessesOf = (state: Tool): Field[] =>
  cardsOf(state).back?.guessed.filter(
    (field) => !hasOwnEnglish(state.resolved, field) && !state.draft.hidden.back.includes(field)
  ) ?? [];

// ---- ways out

const correct = (side: Side, field: Field, label = '直す'): Way => ({
  label,
  act: { do: 'correct', side, field },
});
const write = (side: Side, field: Field, label = '入れる'): Way => ({
  label,
  act: { do: 'correct', side, field, isNew: true },
});
const leaveOut = (side: Side, fields: Field[]): Way => ({
  label: `${fields.length > 1 || fields[0] === 'name' ? `${linesOf(fields)}を` : ''}のせない`,
  act: { do: 'leave-out', side, fields },
});
const change = (style: StyleId): Way => ({
  label: `「${STYLES[style]}」にする`,
  act: { do: 'style', style },
});
const withoutCode: Way = { label: 'QRコードをのせない', act: { do: 'no-qr' } };
/** It is right as it is. */
const agree = (side: Side, field: Field, label = 'これでOK'): Way => ({
  label,
  act: { do: 'confirm', side, field },
});

// ---- questions about the text

/** A piece stands in the line it is in now, and one that is in none with the others that are not. */
function placeOf({ kind, line, chosen }: Choice): Place {
  if (kind === 'person' || kind === 'place') return 'top';
  if (kind === 'name') return 'name';
  if (kind === 'whole') return line!;
  return chosen && chosen !== 'none' ? (chosen as Exclude<What, 'none'>) : 'rest';
}

/** Whose card, which office, which piece is the name, what is this piece. */
function choice(ask: Choice): Check {
  const { kind, about = '', options, chosen } = ask;
  const ways = options.map(
    (option): Way => ({
      label: kind === 'what' ? WHAT[option as What] : option,
      act: { do: 'answer', ask, option },
      ...(option === chosen && { isNow: true }),
    })
  );
  // one piece that may be the name: yes, or something else
  if (kind === 'name' && ways.length === 1) ways[0].label = 'これでOK';
  if (kind === 'name')
    ways.push(correct('front', 'name', ways.length > 1 ? 'どれでもない' : '直す'));
  return { id: `${kind}-${about}`, at: placeOf(ask), tone: 'ask', text: askOf(ask), ways };
}

const LIKELY = 3;
/** Which country the numbers are in: once for all of them. */
function country(asked: readonly Asked[]): Check[] {
  const all = asked.filter(({ ask }) => ask === 'country');
  if (!all.length) return [];
  const names = new Map(
    all.flatMap(({ choices = [] }) => choices).map((iso) => [countryWithCode(iso), iso])
  );
  const ways = [...names]
    .slice(0, LIKELY)
    .map(([label, iso]): Way => ({ label, act: { do: 'locate', country: iso } }));
  const [{ field: at }] = all;
  return [{ id: 'country', at, tone: 'ask', text: questionOf(all[0]), ways, isCountry: true }];
}

// ---- questions about a line

/** Questions nobody has answered yet, each with what the card says there. */
export function askedOn(state: Tool, sides: readonly Side[]): Asked[] {
  const all = sides.flatMap((side): Asked[] => {
    const made = cardOf(state, side);
    if (!made?.card.unclear.length) return [];
    const { words } = saidOn(made);
    return made.card.unclear.map((question) => ({
      ...question,
      side,
      says: textOf(words[question.field] ?? []),
    }));
  });
  // as the text is now, which the card on show may not have caught up with
  const lines = understand(state.resolved.person);
  return all.filter(({ side, field, ask }, i) => {
    const isOpen =
      ask === 'changed'
        ? lines[field]?.old === side
        : ask === 'left'
          ? !hasOwnEnglish(state.resolved, field)
          : !isSure(state.draft, lines, field);
    return isOpen && all.findIndex((other) => other.field === field && other.ask === ask) === i;
  });
}

/** 長谷川太一: 長, 長谷 or 長谷川. */
function families(name = ''): Way[] {
  const letters = [...name];
  const ways = letters.slice(0, Math.min(3, letters.length - 1)).map((_, i): Way => {
    const family = letters.slice(0, i + 1).join('');
    const text = `${family} ${letters.slice(i + 1).join('')}`;
    return { label: family, act: { do: 'write', side: 'front', part: 'name', text } };
  });
  // signed with the family name alone, and it is on no list
  return letters.length === 3 ? [...ways, agree('front', 'name', name)] : ways;
}

function about(state: Tool, asked: Asked): Check {
  const { side, field, ask } = asked;
  const waysFor = (): Way[] => {
    if (ask === 'family') return families(state.resolved.person.name);
    if (ask === 'left' || ask === 'japanese')
      return [
        ask === 'left' ? write(side, field) : correct(side, field),
        agree(side, field, 'このままでいい'),
      ];
    return [agree(side, field), correct(side, field)];
  };
  return {
    ...{ id: `${side}-${field}-${ask}`, at: field, tone: 'ask' },
    ...{ text: questionOf(asked), ways: waysFor() },
  };
}

// ---- what is in the way

/** Lines a card can do without. */
const SPARE: readonly Field[] = ['fax', 'url', 'addr', 'yomi', 'mobile', 'tel', 'sns'];

/** Another style that can print everything on this side, as far as the small pictures tell. */
function better({ cards, style, resolved }: Tool, side: Side): StyleId | undefined {
  return stylesFor(resolved.person).find((id) => {
    const made = cards[keyOf(id, side)];
    return id !== style && isFresh(made) && !made.card.problems.length;
  });
}

const where = (side: Side): string => (side === 'back' ? 'うらの' : '');
/** The seal can have too much on it, and the rest of the card as well. */
const isOfSeal = (problem: Problem): boolean =>
  problem.kind === 'overflow' && problem.fields[0] === 'seal';

function obstacle(state: Tool, side: Side, problem: Problem): Check {
  const id = `${side}-${problem.kind}${isOfSeal(problem) ? '-seal' : ''}`;
  const stop = { tone: 'stop' as const, id };
  switch (problem.kind) {
    case 'overflow': {
      const { fields, drop } = problem;
      const [at] = fields;
      const other = better(state, side);
      // nobody hands out a card without a name
      const fewer = drop.length && !drop.includes('name');
      const ways = [
        fewer
          ? { ...leaveOut(side, drop), label: `${linesOf(drop)}をのせない` }
          : correct(side, fields[0], '短くする'),
        ...(other ? [change(other)] : []),
      ];
      // better another shape than a card that doesn't say where someone works
      if (!drop.every((field) => SPARE.includes(field))) ways.reverse();
      return { ...stop, at, text: `${where(side)}${linesOf(fields)}が入りきりません`, ways };
    }
    case 'missing': {
      const { field, chars } = problem;
      const letters = chars.map((char) => `「${letterOf(char)}」`).join('');
      // each style has its own typefaces, and some rare kanji are in only one of them
      const other = better(state, side);
      const whose = other ? `「${STYLES[state.style]}」の` : 'ここにある';
      const { name, yomi, roma } = state.resolved.person;
      const spelled = (part: 'yomi' | 'roma', text?: string): Way[] =>
        text && text !== name && side === 'front' && field === 'name'
          ? [{ label: `「${text}」にする`, act: { do: 'respell', part } }]
          : [];
      return {
        ...stop,
        ...{ id: `${id}-${field}`, at: field },
        text: `${where(side)}${LINES[field]}の${letters}は、${whose}書体では印刷できません`,
        ways: [
          ...(other ? [change(other)] : []),
          ...spelled('yomi', yomi),
          ...spelled('roma', roma),
          correct(side, field),
          ...(field === 'name' || field === 'seal' ? [] : [leaveOut(side, [field])]),
        ],
      };
    }
    case 'qr':
      return {
        ...{ ...stop, at: 'qr' },
        text: `${where(side)}QRコードに入れる内容が長すぎて、読みとれる大きさになりません`,
        ways: [withoutCode],
      };
    case 'differs': {
      const { field } = problem;
      return {
        ...stop,
        ...{ id: `${id}-${field}`, at: field },
        text: `${where(side)}${
          field === 'qr' ? 'QRコード' : LINES[field]
        }が、入力したとおりになっていません（このツールの不具合です）`,
        ways: [field === 'qr' ? withoutCode : correct(side, field)],
      };
    }
    case 'empty':
      return {
        ...{ ...stop, at: 'name' },
        text: side === 'back' ? 'うらにのせる行がありません' : '名刺にのせる行がありません',
        ways: [write(side, 'name', '名前を入れる')],
      };
  }
}

// ---- what a side lacks

/** The front names nobody, and not because somebody left the name out. A card that says nothing at all is stopped. */
export const isNameless = ({ draft, resolved }: Tool, front: Card): boolean =>
  !textOn(front, 'name') &&
  !front.problems.some(({ kind }) => kind === 'empty') &&
  !(draft.hidden.front.includes('name') && understand(resolved.person).name);
/** Whoever is in a hurry doesn't see that a name was lost. A shop can do without: this is a remark, and no more. */
const nameless = (state: Tool, front: Card): Check[] =>
  isNameless(state, front)
    ? [
        {
          ...{ id: 'nameless', at: 'name', tone: 'ask', isGap: true },
          text: `${LINES.name}がまだありません`,
          ways: [write('front', 'name')],
        },
      ]
    : [];

/** Lines the front has and the English side doesn't: why, and what would bring them. */
function lacking(state: Tool, untranslated: readonly Field[]): Check[] {
  const lines = understand(state.resolved.person);
  const whyOf = (field: Field): keyof typeof WITHOUT =>
    keyTo(state.resolved.person, lines, field) ? (field as 'name' | 'addr') : 'words';
  return untranslated
    .filter((field) => !state.draft.hidden.back.includes(field))
    .map((field) => ({
      ...{ id: `without-${field}`, at: field, tone: 'ask', isGap: true },
      text: `うらの${LINES[field]}がまだありません`,
      detail: WITHOUT[whyOf(field)],
      ways: [write('back', field)],
    }));
}

// ---- all of it

/** Points, without a zero nobody needs. 7.25 is not 7.3 or more, so it is rounded down. */
const pt = (size: number): string => `${Math.floor(size * 10 + 1e-6) / 10}pt`;

/**
 * What a print shop wants to know, when nothing is in the way. The numbers are
 * the cards' own. Whether the text is right only the person can say: that is
 * what the list is for.
 */
export function printOf(state: Tool): string | undefined {
  const all = cardsOf(state);
  const cards = sidesOf(pagesOf(state)).map((side) => all[side]);
  const isReady = (card?: Card): card is Card => !!card && !card.problems.length;
  if (!cards.every(isReady) || checksOf(state).some(({ tone }) => tone === 'stop'))
    return undefined;
  const [{ width, height }] = cards;
  const shapes = cards.flatMap((card) => card.shapes);
  const sizes = shapes.flatMap(({ kind, size }) => (kind === 'text' && size ? [size] : []));
  return [
    `${width}×${height}mm`,
    `塗り足し${BLEED}mm`,
    ...(sizes.length ? [`文字は${pt(Math.min(...sizes))}以上`] : []),
    '切れない位置',
    ...(shapes.some(({ kind }) => kind === 'qr') ? [`QRコードは${QR_SIZE}mm`] : []),
  ].join('・\u200B'); // a line may end there, and in Safari nowhere else
}

/** The questions, in the order in which one answers them: what changes the whole card comes first. */
function questions(state: Tool, sides: readonly Side[]): { text: Check[]; lines: Check[] } {
  if (state.before) return { text: [], lines: [] };
  const asked = askedOn(state, sides);
  return {
    text: [
      ...state.resolved.asks.filter(({ isAnswered }) => !isAnswered).map(choice),
      ...country(asked),
    ],
    lines: asked
      .filter(({ ask }) => ask !== 'country')
      .sort((a, b) => Number(b.ask === 'changed') - Number(a.ask === 'changed'))
      .map((one) => about(state, one)),
  };
}

/** Everything that is asked or in the way: what stops the file first, then what changes the whole card. */
export function checksOf(state: Tool): Check[] {
  const known = lists.get(state);
  if (known) return known;
  const list = listAll(state);
  lists.set(state, list);
  return list;
}
/** Several parts of the page ask for the same list. */
const lists = new WeakMap<Tool, Check[]>();

function listAll(state: Tool): Check[] {
  const all = cardsOf(state);
  const sides = sidesOf(pagesOf(state));
  const trouble = troubleOn(state, sides);
  if (trouble)
    return [
      {
        ...{ id: 'trouble', at: 'end', tone: 'stop' },
        text: `${TROUBLES[trouble]}。まだ確かめられません`,
        ways: [
          trouble === 'gone'
            ? { label: '読み込み直す', act: { do: 'reload' } }
            : { label: 'もう一度試す', act: { do: 'retry' } },
        ],
      },
    ];
  const cards = sides.flatMap((side) => all[side] ?? []);
  if (!cards.length) return [];

  const stops = cards.flatMap(({ side, problems }) =>
    problems.map((one) => obstacle(state, side, one))
  );
  const { text, lines } = questions(state, sides);
  const list = [...stops, ...text, ...lines];
  if (all.front) list.push(...nameless(state, all.front));
  if (!sides.includes('back')) return [...list, ...backTip(state)];
  const { back } = all;
  if (!back) return list;
  if (cardOf(state, 'back')!.postal === undefined)
    list.push({
      ...{ id: 'postal', at: 'end', tone: 'ask', text: 'うらの住所の英語を読み込めませんでした' },
      ways: [{ label: 'もう一度試す', act: { do: 'retry' } }],
    });
  return [...list, ...lacking(state, back.untranslated)];
}

/** Only the front, because nobody can say the name in English: one word would change that. */
function backTip(state: Tool): Check[] {
  if (state.pages || !isInJapanese(state)) return [];
  const { person } = state.resolved;
  if (!backOf(state).untranslated.includes('name') || !keyTo(person, understand(person), 'name'))
    return [];
  return [
    {
      ...{ id: 'back', at: 'name', tone: 'tip', text: '英語のうら面もつけられます' },
      detail: `名前の${WITHOUT.name}`,
      ways: [write('back', 'name', 'よみを入れる')],
    },
  ];
}

/**
 * What comes first right under the card: a question that changes the whole card,
 * then what is in the way on the side on show, then its lines. A card that has
 * no line yet isn't wrong: somebody has only just begun to type.
 */
export function nextOn(state: Tool): Check | undefined {
  const { side } = state;
  const made = cardOf(state, side);
  if (!made || troubleOn(state, [side])) return undefined;
  const sides = sidesOf(pagesOf(state));
  const { text, lines } = questions(state, sides.includes(side) ? sides : [side]);
  if (text.length) return text[0];
  const problem = made.card.problems.find(({ kind }) => kind !== 'empty');
  if (problem) return obstacle(state, side, problem);
  // what was changed on one side is asked right there, and everything else beside its line
  const next = lines.find(({ id }) => id.endsWith('-changed') || id.startsWith(`${side}-`));
  if (next || side === 'front') return next;
  return lacking(state, made.card.untranslated).find(({ id }) => /-(?:name|addr)$/.test(id));
}

/** A line of the English side that isn't there yet, as a button in its place. */
export function gapsOn(state: Tool, card: Card): { field: Field; text: string }[] {
  if (card.side === 'front') return [];
  const lines = understand(state.resolved.person);
  return card.untranslated
    .filter((field) => !state.draft.hidden.back.includes(field))
    .map((field) => {
      const key = keyTo(state.resolved.person, lines, field);
      const what = key
        ? `${key === 'yomi' ? 'よみ' : '郵便番号'}を入れると英語になります`
        : '英語を入れる';
      return { field, text: `${LINES[field]}：${what}` };
    });
}
