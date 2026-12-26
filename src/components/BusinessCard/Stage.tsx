'use client';

import { useLayoutEffect, useMemo, useRef, type MouseEvent, type RefObject } from 'react';
import Image from 'next/image';
import { Plus, RotateCcw } from 'lucide-react';
import { BLEED, FIELDS, SAFE, textOn, type Card, type Field, type Side } from '@/lib/business-card';
import css from './BusinessCard.module.css';
import Picture from './Picture';
import { gapsOn, troubleOn } from './checks';
import { emptyPlaceOn, lineAt, linesOn } from './marks';
import { flip, fly, morph, spotsOf, type Spots } from './motion';
import { keyOf, type Trouble } from './press';
import { reload } from './reload';
import {
  isEmpty,
  isFresh,
  retry,
  select,
  settle,
  survivesReload,
  toggleGuide,
  toggleQr,
  turnTo,
  useTool,
} from './tool';
import { LINES, SIDES, TROUBLES } from './words';

interface StageProps {
  /** An empty layer over the whole tool, for words on their way to the card. */
  layer: RefObject<HTMLDivElement>;
  /** Somebody chose a line of the card. */
  onLine: (field: Field) => void;
}

/** The card, large, on its desk. */
export default function Stage({ layer, onLine }: StageProps) {
  const isBlank = useTool(isEmpty);
  const shown = useTool((state) => state.shown);
  const side = useTool((state) => state.side);
  const guide = useTool((state) => state.guide);
  // as the card on show is, until the next one comes
  const isUpright = useTool((state) =>
    state.shown
      ? state.shown.card.height > state.shown.card.width
      : state.style === 'tate' && !isEmpty(state)
  );
  const hasNoCode = useTool((state) => state.qr && !!state.shown?.card.noCode);
  const isOld = useTool((state) => !!troubleOn(state, [state.side]) && !isFresh(state.shown));
  const turning = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const spots = useRef<Spots>();

  // new words fly in, known ones move to their new place
  useLayoutEffect(() => {
    const [card, over] = [paper.current, layer.current];
    if (!card || !over || !shown) {
      spots.current = undefined;
      return;
    }
    const { entrance } = useTool.getState();
    if (entrance && isFresh(shown)) {
      if (entrance === 'fly')
        fly([...over.parentElement!.querySelectorAll<HTMLElement>('mark[data-f]')], card, over);
      else if (spots.current) morph(card, spots.current);
      settle();
    }
    spots.current = spotsOf(card);
  }, [shown, layer]);

  const onTap = ({ target, clientX, clientY, currentTarget }: MouseEvent<HTMLDivElement>) => {
    if (!shown) return;
    const own = (target as Element).closest<HTMLElement>('[data-line]')?.dataset.line as Field;
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const { card } = shown;
    const [x, y] = [
      ((clientX - left) / width) * card.width,
      ((clientY - top) / height) * card.height,
    ];
    const field = own ?? lineAt(card, x, y);
    if (field) onLine(field);
    else select(null);
  };

  return (
    <div className={css.stage}>
      <div className={css.tabs}>
        {isBlank ? (
          <p className={css.caption}>
            <span className={css.tag}>例</span>
            署名を貼ると、あなたの名刺になります
          </p>
        ) : (
          <>
            <div role="group" aria-label="名刺の面">
              {(['front', 'back'] as Side[]).map((one) => (
                <button
                  key={one}
                  type="button"
                  className={side === one ? css.here : 'step-edge'}
                  aria-pressed={side === one}
                  onClick={() => side !== one && flip(turning.current, () => turnTo(one))}
                >
                  {SIDES[one]}
                </button>
              ))}
            </div>
            <Switches />
          </>
        )}
      </div>

      <div className={css.desk} data-upright={isUpright || undefined}>
        <div ref={turning}>
          {isBlank ? (
            <div className={css.paper} style={{ aspectRatio: '91 / 55' }}>
              <Image
                src="/card-example/yohaku.svg"
                alt="名刺の例：株式会社みほん 営業部 課長 佐藤 健一"
                width={910}
                height={550}
                loading="eager"
                unoptimized
              />
            </div>
          ) : (
            <div
              ref={paper}
              className={css.paper}
              role="group"
              aria-label={`名刺の${SIDES[side]}`}
              data-guide={guide || undefined}
              data-old={isOld || undefined}
              style={{
                aspectRatio: shown
                  ? `${shown.card.width} / ${shown.card.height}`
                  : isUpright
                    ? '55 / 91'
                    : '91 / 55',
              }}
              onClick={onTap}
            >
              {shown && <Picture card={shown.card} bleed inset={past(shown.card)} />}
              {shown && <LineButtons card={shown.card} />}
              {shown && <Gaps card={shown.card} />}
              {shown && guide && <Guide card={shown.card} />}
            </div>
          )}
        </div>
        {hasNoCode ? (
          <p className={css.key} role="status">
            QRコードに入れるサイト・メール・電話がありません
          </p>
        ) : (
          guide &&
          !isBlank && (
            <p className={css.key}>
              <span data-cut>ここで切る</span>
              <span data-safe>文字はこの内側</span>
            </p>
          )
        )}
        <Waiting />
      </div>
    </div>
  );
}

/** The picture is 3 mm larger on every side; the paper hides what is cut off. */
const past = ({ width, height }: Card): string =>
  `${(BLEED / height) * -100}% ${(BLEED / width) * -100}%`;

function Switches() {
  // with nothing to hold there is no code, whatever was asked for
  const qr = useTool((state) => state.qr && !state.shown?.card.noCode);
  const guide = useTool((state) => state.guide);
  return (
    <div role="group" aria-label="名刺に加えて見るもの">
      <button
        type="button"
        className={qr ? 'step-ink' : 'step-edge'}
        aria-pressed={qr}
        onClick={toggleQr}
      >
        QR
      </button>
      <button
        type="button"
        className={guide ? 'step-ink' : 'step-edge'}
        aria-pressed={guide}
        onClick={toggleGuide}
      >
        切る線
      </button>
    </div>
  );
}

/** Every line of the card as a button, for the mouse, the keyboard and screen readers. */
function LineButtons({ card }: { card: Card }) {
  const line = useTool((state) => state.line);
  const lines = useMemo(
    () => linesOn(card).sort((a, b) => FIELDS.indexOf(a.field) - FIELDS.indexOf(b.field)),
    [card]
  );
  return (
    <>
      <Guesses card={card} />
      {lines.map(({ field, box: [left, top, right, bottom], isOnColour }) => {
        const isGuess = card.guessed.includes(field);
        return (
          <button
            key={field}
            type="button"
            className={css.line}
            data-line={field}
            data-on-colour={isOnColour || undefined}
            aria-pressed={line === field}
            aria-label={`${LINES[field]}：${textOn(card, field)}。${isGuess ? '自動の英語です。確かめる' : '直す'}`}
            style={{
              left: `${(left / card.width) * 100}%`,
              top: `${(top / card.height) * 100}%`,
              width: `${((right - left) / card.width) * 100}%`,
              height: `${((bottom - top) / card.height) * 100}%`,
            }}
          />
        );
      })}
    </>
  );
}

/** What the English side doesn't say yet, in the empty place on its paper. None of this is printed. */
function Gaps({ card }: { card: Card }) {
  const state = useTool();
  const [left, top, right, bottom] = useMemo(() => emptyPlaceOn(card), [card]);
  const gaps = gapsOn(state, card);
  if (!gaps.length) return null;
  return (
    <div
      className={css.gaps}
      style={{
        left: `${(left / card.width) * 100}%`,
        top: `${(top / card.height) * 100}%`,
        width: `${((right - left) / card.width) * 100}%`,
        height: `${((bottom - top) / card.height) * 100}%`,
      }}
    >
      {gaps.map(({ field, text }) => (
        <button key={field} type="button" data-line={field} aria-pressed={state.line === field}>
          <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
          {text}
        </button>
      ))}
    </div>
  );
}

/** A broken line under every word that is only a guess. */
function Guesses({ card }: { card: Card }) {
  const words = card.shapes.filter(
    (s) => s.kind === 'text' && !s.isLabel && s.field && card.guessed.includes(s.field)
  );
  return (
    <svg className={css.guesses} viewBox={`0 0 ${card.width} ${card.height}`} aria-hidden="true">
      {words.map(({ box: [left, , right, bottom], ink }, i) => (
        <path
          key={i}
          data-on-colour={ink.rgb === '#ffffff' || undefined}
          d={`M${left} ${bottom + 0.5}H${right}`}
        />
      ))}
    </svg>
  );
}

/** Where the card is cut, and the line that letters keep inside of. */
function Guide({ card: { width: w, height: h } }: { card: Card }) {
  const [sx, sy] = h > w ? [SAFE.short, SAFE.long] : [SAFE.long, SAFE.short];
  const corner = (x: number, y: number) =>
    `M${x ? w + 1 : -1} ${y ? h : 0}h${x ? 2 : -2}M${x ? w : 0} ${y ? h + 1 : -1}v${y ? 2 : -2}`;
  return (
    <svg className={css.guide} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <rect data-cut width={w} height={h} />
      <path data-cut d={[0, 1].flatMap((x) => [0, 1].map((y) => corner(x, y))).join('')} />
      <rect data-safe x={sx} y={sy} width={w - 2 * sx} height={h - 2 * sy} />
    </svg>
  );
}

/** Why there is no card to see: it is on its way, or it can't come. */
function Waiting() {
  const isBlank = useTool(isEmpty);
  const isUnread = useTool(({ unread }) => !!unread);
  const isThere = useTool((state) => {
    const made = state.cards[keyOf(state.style, state.side)];
    return isFresh(made) && state.shown === made;
  });
  const hasOld = useTool((state) => !!state.shown);
  const trouble = useTool((state) => troubleOn(state, [state.side]));
  if (isBlank || (isThere && !trouble)) return null;
  if (trouble) return <NoCard why={trouble} />;
  return (
    <p className={css.waiting} data-small={hasOld || undefined}>
      {isUnread ? '署名を読みとっています…' : '書体を読み込んでいます…'}
    </p>
  );
}

function NoCard({ why }: { why: Trouble }) {
  const what = {
    offline: `${TROUBLES.offline}。名刺はまだ作れません。入力した文章は残っています。`,
    gone: survivesReload()
      ? `${TROUBLES.gone}。読み込み直すと続けられます。入力した文章は残ります。`
      : `${TROUBLES.gone}。署名の文章をコピーしてから、読み込み直してください。`,
    fault: `${TROUBLES.fault}。直前に直したところを戻すか、もう一度試してください。`,
  }[why];
  return (
    <div className={css.trouble} role="alert">
      <p>{what}</p>
      <button type="button" className="btn-quiet" onClick={why === 'gone' ? reload : retry}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        {why === 'gone' ? '読み込み直す' : 'もう一度試す'}
      </button>
    </div>
  );
}
