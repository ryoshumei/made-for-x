'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { ExternalLink } from 'lucide-react';
import type { Field, Side } from '@/lib/business-card';
import Step, { type StepState } from '../ui/Step';
import css from './BusinessCard.module.css';
import FileStep, { isSaved, type FileStepProps } from './FileStep';
import LineBar from './LineBar';
import Look from './Look';
import SignatureBox from './SignatureBox';
import Stage from './Stage';
import { checksOf, type Act, type Place } from './checks';
import { OUTSIDE, browserOf, canShare } from './file';
import { useFocusKept } from './focus';
import {
  answer,
  bringBack,
  cardOf,
  chooseStyle,
  confirm,
  isEmpty,
  isFresh,
  leaveOut,
  locate,
  paste,
  reconnect,
  respell,
  retry,
  rewrite,
  say,
  select,
  toggleQr,
  turnTo,
  useTool,
  type Tool,
} from './tool';
import { reload } from './reload';
import { comeBack, keepPlace, raise, reveal, show } from './view';
import { SIDES } from './words';

/** What doesn't change while the page is open, and what the server can't know. */
const never = () => () => {};
const useDevice = <T extends string | boolean>(read: () => T, before: T): T =>
  useSyncExternalStore(never, read, () => before);

const appHere = () => browserOf(navigator.userAgent, navigator.maxTouchPoints).app ?? '';
function deviceHere(): FileStepProps['device'] {
  const { app, isApple } = browserOf(navigator.userAgent, navigator.maxTouchPoints);
  if (app) return 'app';
  if (isApple) return 'apple';
  return /Android/.test(navigator.userAgent) ? 'android' : 'computer';
}
const shareHere = () =>
  navigator.maxTouchPoints > 0 &&
  canShare(new File(['%PDF'], 'meishi.pdf', { type: 'application/pdf' }));

/** What a screen reader says once a card is there. Nothing while somebody types, or one is on its way. */
function newsOf(state: Tool): string | null {
  if (isEmpty(state)) return '';
  if (state.before || !isFresh(cardOf(state, state.side))) return null;
  const count = (tone: string) => checksOf(state).filter((check) => check.tone === tone).length;
  const [stops, asks] = [count('stop'), count('ask')];
  return [
    `名刺の${SIDES[state.side]}ができました。`,
    stops ? `直すところが${stops}か所あります。` : '',
    asks ? `確かめるところが${asks}か所あります。` : '',
  ].join('');
}

/** Paste a signature, get a business card. */
export default function BusinessCard() {
  const tool = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLElement>(null);
  /** The row of step 3 that sent somebody to the card, and how far down it was: it wants them back. */
  const from = useRef<{ at: Place; side: Side; top: number } | null>(null);
  const [saved, setSaved] = useState<FileStepProps['saved']>({});

  const hasLines = useTool(({ resolved }) => Object.keys(resolved.person).length > 0);
  const isChosen = useTool((state) => state.isChosen);
  const isReady = useTool(
    (state) =>
      isFresh(cardOf(state, 'front')) && !checksOf(state).some(({ tone }) => tone === 'stop')
  );
  const isDone = useTool((state) => !isEmpty(state) && isSaved(state, saved));
  const news = useTool(newsOf);
  const [status, setStatus] = useState('');
  if (news !== null && news !== status) setStatus(news);
  const app = useDevice(appHere, '');
  const device = useDevice(deviceHere, 'computer');
  const hasShare = useDevice(shareHere, false);
  useFocusKept(tool);
  useEffect(() => keepPlace(tool.current!), []);
  const toCard = useCallback(() => reveal(desk.current!), []);

  /**
   * Into the field of the chosen line. A phone opens its keyboard only for the
   * tap itself, and it would cover half the card: a guess that only wants a yes
   * gets the focus on its button there, and the card goes to the top.
   */
  const intoLine = useCallback((isNew = false) => {
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const [field, guess] = ['[data-first]', '[data-guess]'].map((which) =>
      bar.current?.querySelector<HTMLElement>(which)
    );
    (isTouch && guess && !isNew ? guess : field)?.focus();
    (isTouch ? raise : reveal)(desk.current!);
  }, []);

  const correct = useCallback(
    (side: Side, field: Field, isNew = false) => {
      flushSync(() => select(field, side));
      intoLine(isNew);
    },
    [intoLine]
  );
  const onLine = useCallback(
    (field: Field) => {
      from.current = null;
      correct(useTool.getState().side, field);
    },
    [correct]
  );

  /**
   * The line is done: back to the row that led here, or to its place on the
   * card. One that was left out is still there until the next card comes; what
   * stays is the way of bringing it back.
   */
  const backTo = useCallback((field: Field) => {
    if (from.current) {
      const { at, side, top } = from.current;
      from.current = null;
      const row = last.current?.querySelector<HTMLElement>(`[data-row="${at}"]`);
      const next =
        row?.querySelector<HTMLElement>(`[data-side=${side}] button`) ??
        row?.querySelector<HTMLElement>('button') ??
        last.current?.querySelector<HTMLElement>('[aria-describedby=card-file-note]');
      next?.focus({ preventScroll: true });
      if (row) comeBack(row, top);
      else show(last.current!, 'start');
      return;
    }
    const place =
      bar.current?.querySelector<HTMLElement>(`[data-back=${field}]`) ??
      desk.current?.querySelector<HTMLElement>(`[data-line=${field}]`) ??
      bar.current?.querySelector<HTMLElement>('select');
    place?.focus({ preventScroll: true });
  }, []);

  const look = (side: Side) => {
    turnTo(side);
    toCard();
  };

  const act = (what: Act) => {
    switch (what.do) {
      case 'correct':
        return correct(what.side, what.field, what.isNew);
      case 'leave-out':
        return leaveOut(what.side, what.fields);
      case 'bring-back':
        return bringBack(what.side, what.field);
      case 'confirm':
        return confirm(what.side, what.field);
      case 'write':
        return rewrite(what.side, what.part, what.text);
      case 'respell':
        return respell(what.part);
      case 'answer':
        return answer(what.ask, what.option);
      case 'locate':
        return locate(what.country);
      case 'style':
        return chooseStyle(what.style);
      case 'no-qr':
        return toggleQr();
      case 'retry':
        return retry();
      case 'reload':
        return reload();
    }
  };

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const { target, clipboardData } = event;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]'))
        return;
      const text = clipboardData?.getData('text/plain') ?? '';
      if (text.trim()) {
        event.preventDefault();
        paste(text);
        toCard();
      } else if (clipboardData?.files.length) {
        say('picture');
        show(document.querySelector<HTMLElement>('#card-text-hint')!);
      }
    };
    document.addEventListener('paste', onPaste);
    window.addEventListener('online', reconnect);
    return () => {
      document.removeEventListener('paste', onPaste);
      window.removeEventListener('online', reconnect);
    };
  }, [toCard]);

  // one step is lit: the first one that isn't done. The file can be had before that
  const states: [StepState, StepState, StepState] = !hasLines
    ? ['current', 'todo', 'todo']
    : isDone
      ? ['done', 'done', 'done']
      : isChosen
        ? ['done', 'done', isReady ? 'current' : 'todo']
        : ['done', 'current', isReady ? 'open' : 'todo'];
  return (
    <>
      {app && (
        <p className={css.outside}>
          {app === 'line'
            ? 'LINEの中では、できたPDFを保存できないことがあります。'
            : 'アプリの中のブラウザでは、できたPDFを保存できないことがあります。メニューの「ブラウザで開く」を選んでください。'}
          {app === 'line' && (
            <a href={OUTSIDE} className="step-link">
              いつものブラウザで開く
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </p>
      )}
      {/* before the page is ready, early.ts says here that a press was heard */}
      <div ref={tool} className={css.tool} data-tool suppressHydrationWarning>
        <div className={css.column}>
          <Step n={1} state={states[0]} title="署名を貼る" id="card-1">
            <SignatureBox onPasted={toCard} />
          </Step>
          <Step n={2} state={states[1]} title="かたちを選ぶ" id="card-2">
            <Look />
          </Step>
        </div>
        <div className={css.beside}>
          <div ref={desk} className={css.card} data-card data-next="select">
            <Stage layer={layer} onLine={onLine} />
            <LineBar
              bar={bar}
              begin={() => {
                from.current = null;
                intoLine();
              }}
              focus={intoLine}
              back={backTo}
              goesOn={() => !from.current}
              onAct={(what) => {
                from.current = null;
                act(what);
              }}
            />
          </div>
        </div>
        <Step
          ref={last}
          n={3}
          state={states[2]}
          title="入稿用PDFにする"
          id="card-3"
          className={css.file}
        >
          <FileStep
            onAct={(what, at) => {
              const row = last.current?.querySelector(`[data-row="${at}"]`);
              if (what.do === 'correct' && row)
                from.current = { at, side: what.side, top: row.getBoundingClientRect().top };
              act(what);
            }}
            onLook={look}
            saved={saved}
            onSaved={setSaved}
            device={device}
            hasShare={hasShare}
          />
        </Step>
        <p className="sr-only" role="status">
          {status}
        </p>
        <div ref={layer} className={css.layer} aria-hidden="true" translate="no" />
      </div>
    </>
  );
}
