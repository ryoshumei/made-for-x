'use client';

import { useId, useMemo, useState, type KeyboardEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { ChevronDown, CircleHelp, X } from 'lucide-react';
import { FIELDS, understand, type Field, type Part, type Side } from '@/lib/business-card';
import { reachOf } from '@/lib/business-card/drafts/state';
import css from './BusinessCard.module.css';
import Ways from './Ways';
import { askedOn, cardsOf, guessesOf, nextOn, type Act } from './checks';
import { isOn } from './marks';
import {
  beginLine,
  bringBack,
  confirm,
  inputs,
  isEmpty,
  leaveOut,
  revertLine,
  select,
  useTool,
  writeLine,
  type Tool,
} from './tool';
import { KEYS, LINES, SAMPLES, WITHOUT, noteOf, onSeal, reachIn } from './words';

interface LineBarProps {
  bar: RefObject<HTMLDivElement>;
  /** Go into the line that has just been chosen here. */
  begin: () => void;
  /** Go on in another line. */
  focus: () => void;
  /** The line is done: put the focus where it was. */
  back: (field: Field) => void;
  /** After one guess comes the next one, but not for people who came for this one. */
  goesOn: () => boolean;
  /** Do what the button beside a check says. */
  onAct: (act: Act) => void;
}

/** The bar under the card: what can be done here, or the line that is being corrected. */
export default function LineBar({ bar, begin, focus, back, goesOn, onAct }: LineBarProps) {
  const line = useTool((state) => state.line);
  const side = useTool((state) => state.side);
  const isBlank = useTool(isEmpty);
  return (
    <div ref={bar} className={css.bar} data-blank={(isBlank && !line) || undefined}>
      {line ? (
        <Correct key={`${side}-${line}`} {...{ side, focus, back, goesOn }} field={line} />
      ) : (
        <Idle begin={begin} onAct={onAct} />
      )}
    </div>
  );
}

/** Choose any line by its name: one on the card, one that was left out, or a new one. */
function LinePicker({ focus }: { focus: () => void }) {
  const line = useTool((state) => state.line);
  const side = useTool((state) => state.side);
  const hidden = useTool((state) => state.draft.hidden[state.side]);
  const card = useTool((state) => cardsOf(state)[state.side]);
  const there = FIELDS.filter((field) => isOn(card, field));
  const others = FIELDS.filter(
    // a seal belongs to one shape, and has it always
    (f) => !there.includes(f) && !hidden.includes(f) && f !== line && f !== 'seal'
  );
  // the English side has its reading in the name itself
  const missing = side === 'back' ? others.filter((field) => field !== 'yomi') : others;
  const shown = line && !there.includes(line) ? [...there, line] : there;
  const groups: [string, readonly Field[]][] = [
    ['名刺にある行', shown],
    ['のせていない行', hidden.filter((field) => field !== line)],
    ['まだない行', missing],
  ];
  return (
    <span className={css.picker} data-idle={!line || undefined}>
      <span aria-hidden="true">
        {line ? LINES[line] : '行を選ぶ'}
        <ChevronDown className="h-4 w-4" />
      </span>
      <select
        aria-label={line ? '直す行' : '直す行を選ぶ'}
        value={line ?? ''}
        onChange={({ target }) => {
          flushSync(() => select((target.value || null) as Field | null));
          focus();
        }}
      >
        {!line && <option value="">行を選ぶ</option>}
        {groups.map(
          ([name, fields]) =>
            fields.length > 0 && (
              <optgroup key={name} label={name}>
                {fields.map((field) => (
                  <option key={field} value={field}>
                    {LINES[field]}
                  </option>
                ))}
              </optgroup>
            )
        )}
      </select>
    </span>
  );
}

/** What can be done with the card on show. */
function hintOf(state: Tool): string {
  if (cardsOf(state)[state.side]?.problems.some(({ kind }) => kind === 'empty'))
    return 'まだ名刺にのせる行がありません。';
  return state.side === 'back' && guessesOf(state).length
    ? '点線は自動の英語です。押して確かめてください。'
    : '名刺の文字を押すと、直せます。';
}

/** One thing at a time: a question, what is in the way, or else what one can do here. */
function Idle({ begin, onAct }: Pick<LineBarProps, 'begin' | 'onAct'>) {
  const side = useTool((state) => state.side);
  const hidden = useTool((state) => state.draft.hidden[state.side]);
  const hint = useTool(hintOf);
  const state = useTool();
  const next = useMemo(() => nextOn(state), [state]);
  // no line can be chosen before the text was read
  if (isEmpty(state) || state.unread)
    return <p className={css.say}>貼った署名は、ここで1行ずつ直せます。</p>;
  const Icon = next?.tone === 'stop' ? X : CircleHelp;
  return (
    <>
      {next ? (
        <p className={css.next} data-tone={next.tone}>
          <Icon className="h-5 w-5" strokeWidth={next.tone === 'stop' ? 3 : 2} aria-hidden="true" />
          <span className="sr-only">{next.tone === 'stop' ? '直す：' : '確認：'}</span>
          {next.text}
          {next.detail && <small>{next.detail}</small>}
        </p>
      ) : (
        <p className={css.say}>{hint}</p>
      )}
      <LinePicker focus={begin} />
      {next && <Ways of={next} onAct={onAct} />}
      {hidden.length > 0 && (
        <p className={css.hidden}>
          {hidden.map((field) => (
            <button
              key={field}
              type="button"
              className={`step-link ${css.link}`}
              data-back={field}
              onClick={() => bringBack(side, field)}
            >
              {LINES[field]}をのせる
            </button>
          ))}
        </p>
      )}
    </>
  );
}

/** What the code holds of a card. */
const IN_CODE: readonly Field[] = ['tel', 'mobile', 'mail', 'url'];

interface CorrectProps extends Pick<LineBarProps, 'focus' | 'back' | 'goesOn'> {
  side: Side;
  field: Field;
}

function Correct({ side, field, focus, back, goesOn }: CorrectProps) {
  // the field somebody types in keeps what is typed; the state gets every step of it
  const [fields, setFields] = useState(() => inputs());
  const state = useTool();
  const hasLine = useTool((now) => isOn(cardsOf(now)[side], field));
  const isGuess = useTool((now) => side === 'back' && guessesOf(now).includes(field));
  const [wasGuess] = useState(isGuess);
  // what else a change changes depends on how things were before it
  const [reach] = useState(() => {
    const now = useTool.getState();
    return reachOf(now.resolved, side, field, guessesOf(now).includes(field));
  });
  const question = useMemo(
    () => (state.before ? undefined : askedOn(state, [side]).find((one) => one.field === field)),
    [state, side, field]
  );
  /** Nobody can say yes to: which country? */
  const isYes = isGuess || (!!question && question.ask !== 'country');
  /** What would bring the English: the reading, or the postcode. */
  const key = side === 'back' && fields.length > 1 ? fields[0].part : undefined;
  const id = useId();

  const type = (part: Part, text: string) => {
    writeLine(part, text);
    // whatever else is open says what the card says now
    const now = inputs(fields.map((one) => one.part));
    setFields(now.map((one) => (one.part === part ? { part, text } : one)));
  };
  /** It is right as it is; the next guess, if there is one, or done. */
  const settle = () => {
    if (isYes) confirm(side, field);
    const next =
      wasGuess && goesOn() && guessesOf(useTool.getState()).find((other) => other !== field);
    flushSync(() => select(next || null));
    if (next) focus();
    else back(field);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // Enter that only settles kana is not meant for us
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      settle();
    } else if (event.key === 'Escape') {
      flushSync(revertLine);
      back(field);
    }
  };
  const drop = () => {
    flushSync(() => leaveOut(side, [field]));
    back(field);
  };

  const note = question
    ? noteOf(question)
    : isGuess
      ? '自動の英語です。合っていれば「これでOK」。'
      : key && !fields[1].text
        ? `${WITHOUT[key === 'yomi' ? 'name' : 'addr']}。英語を自分で書いてもかまいません。`
        : field === 'seal'
          ? onSeal(!fields[0].text, side)
          : reachIn(reach, side, state.qr && IN_CODE.includes(field));
  return (
    <>
      <LinePicker focus={focus} />
      <div className={css.inputs} data-two={!!key || undefined}>
        {fields.map(({ part, text }, i) => {
          const name = key && (KEYS[part] ?? '英語');
          return (
            <span key={part} data-part={part}>
              {name && <label htmlFor={`${id}-${part}`}>{name}</label>}
              <input
                id={`${id}-${part}`}
                data-first={!i || undefined}
                value={text}
                placeholder={
                  field === 'seal'
                    ? understand(state.resolved.person).seal?.front
                    : sampleOf(part, side, state.resolved.person.name)
                }
                aria-label={
                  name
                    ? undefined
                    : part === 'zip'
                      ? '郵便番号'
                      : `${LINES[field]}${side === 'back' && field !== 'seal' ? '（英語）' : ''}`
                }
                aria-describedby={`${id}-note`}
                inputMode={
                  /^(?:tel|mobile|fax)$/.test(part) ? 'tel' : part === 'mail' ? 'email' : undefined
                }
                maxLength={400}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="done"
                onFocus={beginLine}
                onChange={({ target }) => type(part, target.value)}
                onKeyDown={onKeyDown}
              />
            </span>
          );
        })}
      </div>
      <div className={css.acts}>
        <button
          type="button"
          className={`step-quiet ${css.done}`}
          data-guess={isGuess || undefined}
          onClick={settle}
        >
          {isYes ? 'これでOK' : 'できた'}
        </button>
        {hasLine && field !== 'seal' && (
          <button type="button" className={`step-link ${css.link}`} onClick={drop}>
            のせない
          </button>
        )}
      </div>
      <p id={`${id}-note`} className={css.note} data-warn={isGuess || !!question || undefined}>
        {note}
      </p>
    </>
  );
}

/** An example of the line, for people who write one that isn't there yet. */
function sampleOf(part: Part, side: Side, name?: string): string {
  // a person with a name of their own doesn't need the reading or spelling of somebody else's
  if (name && part === 'yomi') return 'ひらがな';
  if (name && part === 'roma') return 'ローマ字';
  const sample = SAMPLES[side][part] ?? SAMPLES.front[part] ?? SAMPLES.back[part];
  return sample ? `例 ${sample}` : '';
}
