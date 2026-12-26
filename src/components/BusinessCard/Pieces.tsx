import { useState } from 'react';
import type { Part } from '@/lib/business-card';
import css from './BusinessCard.module.css';
import { place } from './tool';
import { PARTS } from './words';
import { wrap } from './wrap';

/** So many are shown at first. */
const MOST = 3;

interface PiecesProps {
  /** What is on no line of the card. */
  of: readonly { text: string; at: readonly [number, number] }[];
  /** What the choice says as long as nobody has made it. */
  first: string;
}

/** Nothing somebody wrote disappears without a word: every piece with a place to put it. */
export default function Pieces({ of: pieces, first }: PiecesProps) {
  const [isLong, setIsLong] = useState(false);
  return (
    <>
      <ul className={css.pieces} data-next="select">
        {pieces.slice(0, isLong ? undefined : MOST).map(({ at, text }) => (
          <li key={`${at[0]}-${text}`}>
            <span translate="no">{wrap(text)}</span>
            <select
              aria-label={`「${text}」をのせる場所`}
              value=""
              onChange={({ target }) => place(text, target.value as Part)}
            >
              <option value="">{first}</option>
              {PARTS.map(({ side, parts }) => (
                <optgroup key={side} label={side === 'front' ? 'おもて' : 'うら'}>
                  {parts.map(([part, name]) => (
                    <option key={part} value={part}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </li>
        ))}
      </ul>
      {!isLong && pieces.length > MOST && (
        <button type="button" className={`step-link ${css.link}`} onClick={() => setIsLong(true)}>
          あと{pieces.length - MOST}行も見る
        </button>
      )}
    </>
  );
}
