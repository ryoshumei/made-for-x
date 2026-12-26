import { CircleHelp, Plus, X } from 'lucide-react';
import type { Side } from '@/lib/business-card';
import css from './BusinessCard.module.css';
import Pieces from './Pieces';
import Ways from './Ways';
import type { Act, Check, Place } from './checks';
import type { Cell, Proof as All, Row } from './rows';
import { useColumns } from './view';
import { ABSENT } from './words';
import { wrap } from './wrap';

const ICONS = { tip: Plus, ask: CircleHelp, stop: X };
const BEFORE = { tip: '', ask: '確認：', stop: '直す：' };

/** Do this. `at` is the row it was pressed in. */
type OnAct = (act: Act, at: Place) => void;

/** One question, or what stops the file, with its answers. */
export function Ask({ check, onAct }: { check: Check; onAct: OnAct }) {
  const { tone, text, detail, at } = check;
  const Icon = ICONS[tone];
  return (
    <div className={css.ask} data-tone={tone}>
      <p>
        <Icon strokeWidth={tone === 'stop' ? 3 : 2} aria-hidden="true" />
        <span>
          {BEFORE[tone] && <span className="sr-only">{BEFORE[tone]}</span>}
          {wrap(text)}
          {detail && <small>{detail}</small>}
        </span>
      </p>
      <Ways of={check} onAct={(act) => onAct(act, at)} />
    </div>
  );
}

interface TextProps {
  cell: Cell;
  side: Side;
  row: Row;
  /** Each side has a column of its own. Without them the back stands under the front. */
  hasColumns: boolean;
  onAct: OnAct;
}

/** What one side says in this line. Pressing it leads to where it is corrected. */
function Text({ cell, side, row: { at, name }, hasColumns, onAct }: TextProps) {
  const which = `${side === 'front' ? 'おもて' : 'うら'}の${name}`;
  // one line for both sides. In a column an empty place would say that the back lacks it
  if (cell.is === 'same' && !hasColumns) return <span className="sr-only">うらも同じです</span>;
  if (at === 'qr')
    return (
      <span className={css.plain} translate="no">
        {'text' in cell && cell.text ? wrap(cell.text) : ABSENT.nothing}
      </span>
    );
  const go = (act: Act, label: string) => ({
    ...{ type: 'button' as const, 'aria-label': label },
    onClick: () => onAct(act, at),
  });
  if (cell.is === 'hidden')
    return (
      <span className={css.absent}>
        {ABSENT.hidden}
        <button className="chip" {...go({ do: 'bring-back', side, field: at }, `${which}をのせる`)}>
          のせる
        </button>
      </span>
    );
  const correct: Act = { do: 'correct', side, field: at };
  if (cell.is === 'missing')
    return (
      <span className={css.absent} data-warn>
        {side === 'front' || hasColumns ? ABSENT.missing : ABSENT.noEnglish}
        <button className="chip" {...go(correct, `${which}を入れる`)}>
          入れる
        </button>
      </span>
    );
  if (cell.is === 'nothing') {
    // the English side has the reading in the name itself, and the seal is always on both
    if (side === 'back') return <span className={css.dash}>{ABSENT.nothing}</span>;
    return (
      <button className={css.said} {...go(correct, `${which}を書く`)}>
        {ABSENT.nothing}
      </button>
    );
  }
  return (
    <button
      type="button"
      className={css.said}
      data-guess={cell.isGuess}
      onClick={() => onAct(correct, at)}
    >
      <span translate="no" lang={side === 'back' && cell.is === 'said' ? 'en' : undefined}>
        {wrap(cell.text)}
      </span>
      <span className="sr-only">
        （{which}
        {cell.isGuess && '、自動の英語'}）を直す
      </span>
    </button>
  );
}

/** What will be printed, one line under the other, for the one person who knows what is right. */
export default function Proof({ of: proof, onAct }: { of: All; onAct: OnAct }) {
  const { top, rows, rest, restChecks, hasBack } = proof;
  const hasColumns = useColumns();
  return (
    <ul
      className={css.proof}
      aria-label="名刺に印刷する文字"
      data-next="button"
      data-two={hasBack || undefined}
    >
      {top.map((check) => (
        <li key={check.id} data-row="top" data-whole>
          <Ask check={check} onAct={onAct} />
        </li>
      ))}
      {rows.map((row) => (
        <li key={row.at} data-row={row.at} data-next="button">
          <span className={css.label}>{row.name}</span>
          {(['front', 'back'] as const).map((side) => {
            const cell = row[side];
            // the same element whatever is in it: whoever fills a gap finds the new words there
            return (
              cell && (
                <div key={side} className={css.cell} data-side={side} data-next="button">
                  <Text {...{ cell, side, row, hasColumns, onAct }} />
                </div>
              )
            );
          })}
          {row.checks.map((check) => (
            <Ask key={check.id} check={check} onAct={onAct} />
          ))}
        </li>
      ))}
      {(rest.length > 0 || restChecks.length > 0) && (
        <li data-row="rest" data-warn>
          <span className={css.label}>のせない</span>
          {restChecks.map((check) => (
            <Ask key={check.id} check={check} onAct={onAct} />
          ))}
          {rest.length > 0 && (
            <div data-next="select">
              <Pieces of={rest} first="のせる場所を選ぶ" />
            </div>
          )}
        </li>
      )}
    </ul>
  );
}
