'use client';

import type { CSSProperties } from 'react';
import Image from 'next/image';
import { RotateCcw } from 'lucide-react';
import { INKS, OWN_INK, stylesFor, type InkId, type StyleId } from '@/lib/business-card';
import css from './BusinessCard.module.css';
import Picture from './Picture';
import { keyOf } from './press';
import { chooseInk, chooseStyle, isEmpty, retry, useTool } from './tool';
import { INK_NAMES, STYLES } from './words';

/** Step 2: the shapes, set in the person's own words, and the colours. */
export default function Look() {
  const isBlank = useTool(isEmpty);
  const style = useTool((state) => state.style);
  const ink = useTool((state) => state.ink);
  const person = useTool((state) => state.resolved.person);
  const isMissing = useTool(({ missing, style: chosen, side }) =>
    missing.some(
      (key) => key !== keyOf(chosen, 'front') && key !== keyOf(chosen, 'back') && key.endsWith(side)
    )
  );
  const styles = isBlank ? (Object.keys(STYLES) as StyleId[]) : stylesFor(person);
  return (
    <div data-next=":checked">
      <fieldset className={css.shapes}>
        <legend className="sr-only">名刺のかたち</legend>
        {styles.map((id) => (
          <Shape key={id} id={id} isBlank={isBlank} isChosen={style === id} />
        ))}
      </fieldset>
      {isMissing && (
        <p className={css.hint} data-warn>
          他のかたちを読み込めませんでした。
          <button type="button" className={`step-link ${css.link}`} onClick={retry}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            もう一度試す
          </button>
        </p>
      )}
      <fieldset className={css.inks}>
        <legend className="sr-only">色</legend>
        <label className={css.auto}>
          <input
            type="radio"
            name="card-ink"
            value=""
            className="sr-only"
            checked={!ink}
            onChange={() => chooseInk(null)}
          />
          <span style={{ '--own': INKS[OWN_INK[style]].rgb } as CSSProperties}>おまかせ</span>
        </label>
        {(Object.keys(INKS) as InkId[]).map((id) => (
          <label key={id} className={css.ink} title={INK_NAMES[id]}>
            <input
              type="radio"
              name="card-ink"
              value={id}
              className="sr-only"
              checked={ink === id}
              onChange={() => chooseInk(id)}
            />
            <span style={{ '--own': INKS[id].rgb } as CSSProperties} />
            <span className="sr-only">{INK_NAMES[id]}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

interface ShapeProps {
  id: StyleId;
  isBlank: boolean;
  isChosen: boolean;
}

function Shape({ id, isBlank, isChosen }: ShapeProps) {
  const card = useTool((state) => state.cards[keyOf(id, state.side)]?.card);
  const isUpright = id === 'tate';
  return (
    <label className={css.shape}>
      <input
        type="radio"
        name="card-shape"
        value={id}
        className="sr-only"
        checked={isChosen}
        onChange={() => chooseStyle(id)}
      />
      <span className={css.tile}>
        <span className={css.small} data-upright={isUpright || undefined} aria-hidden="true">
          {isBlank ? (
            <Image
              src={`/card-example/${id}.svg`}
              alt=""
              width={isUpright ? 550 : 910}
              height={isUpright ? 910 : 550}
              unoptimized
            />
          ) : (
            card && <Picture card={card} grid={100} />
          )}
        </span>
      </span>
      <span>{STYLES[id]}</span>
    </label>
  );
}
