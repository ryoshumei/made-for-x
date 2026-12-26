import { useMemo } from 'react';
import css from './BusinessCard.module.css';
import type { Act, Check } from './checks';
import { allCountries, countryWithCode } from './words';

/** The answers to a question, or the ways out of what is wrong, as buttons. */
export default function Ways({ of, onAct }: { of: Check; onAct: (act: Act) => void }) {
  if (!of.ways?.length && !of.isCountry) return null;
  return (
    <span className={css.ways} role="group" aria-label={of.text}>
      {of.ways?.map(({ label, act, isNow }) => (
        <button
          key={label}
          type="button"
          className="chip"
          data-now={isNow}
          onClick={() => onAct(act)}
        >
          {label}
          {isNow && <span className="sr-only">（いまの名刺）</span>}
        </button>
      ))}
      {of.isCountry && <Countries onPick={(country) => onAct({ do: 'locate', country })} />}
    </span>
  );
}

/** Any country there is. `value` is the one that was picked before. */
export function Countries({ value, onPick }: { value?: string; onPick: (iso: string) => void }) {
  const all = useMemo(() => allCountries(), []);
  // these two share their name in the list
  const now = value === 'CA' ? 'US' : value;
  return (
    <select
      className={css.countries}
      aria-label="電話番号の国"
      value={now ?? ''}
      onChange={({ target }) => target.value && onPick(target.value)}
    >
      {!now && <option value="">他の国</option>}
      {now && !all.some(([iso]) => iso === now) && (
        <option value={now}>{countryWithCode(now)}</option>
      )}
      {all.map(([iso, name]) => (
        <option key={iso} value={iso}>
          {name}
        </option>
      ))}
    </select>
  );
}
