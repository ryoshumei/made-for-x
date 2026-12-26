'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ClipboardEvent,
  type FormEvent,
} from 'react';
import { ClipboardPaste, Lock } from 'lucide-react';
import {
  LONGEST_TEXT,
  type Choice,
  type InkId,
  type Part,
  type StyleId,
} from '@/lib/business-card';
import { listed, partOf } from '@/lib/business-card/drafts/state';
import css from './BusinessCard.module.css';
import Pieces from './Pieces';
import { Countries } from './Ways';
import { takeOver } from './early';
import { EXAMPLES, isExample } from './examples';
import { segmentsOf } from './marks';
import {
  answer,
  begin,
  chooseInk,
  chooseStyle,
  clear,
  compose,
  isEmpty,
  locate,
  paste,
  say,
  undo,
  useTool,
  write,
} from './tool';
import { show, unfold } from './view';
import { CHOICES, LINES, NEWS, type News } from './words';

/** Which line of the front a part of the text is on, so that a word knows where to fly. */
const lineOf = (part: Part): string =>
  part === 'zip' ? 'addr' : part === 'companyEn' ? 'company' : part === 'roma' ? 'name' : part;

/** Step 1: the text, what was understood of it, and what was not. */
export default function SignatureBox({ onPasted }: { onPasted: () => void }) {
  const draft = useTool((state) => state.draft);
  const resolved = useTool((state) => state.resolved);
  const isUnread = useTool(({ unread }) => !!unread);
  const isBlank = useTool(isEmpty);
  const isByHand = useTool((state) => state.isByHand);
  const hasPrevious = useTool(({ previous }) => !!previous);
  // nothing new opens under the box while somebody types in it
  const hasRest = useTool(({ resolved, before }) =>
    [resolved, before ?? resolved].every((one) => listed(one).length > 0)
  );
  const news = useTool((state) => state.news);
  const selected = useTool(
    ({ line, side, resolved }) => line && partOf(resolved.person, side, line)
  );
  const field = useRef<HTMLTextAreaElement>(null);
  const swap = useRef<HTMLButtonElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  /** The next thing that is pasted takes the place of everything. */
  const isWhole = useRef(false);
  /** A phone's keyboard was open when something was pasted, and would cover the card. */
  const isInTheWay = useRef(false);

  const { text } = draft;
  const segments = useMemo(() => segmentsOf(text, resolved), [text, resolved]);

  const take = useCallback(
    (whole: string) => {
      const box = field.current!;
      isInTheWay.current = navigator.maxTouchPoints > 0 && document.activeElement === box;
      // the new words set out from what can be seen of the text: its beginning
      box.value = '';
      box.scrollTop = 0;
      paste(whole);
      onPasted();
      // with the card beside it, the box is what one looks at: from its name on
      if (window.matchMedia('(min-width: 1024px)').matches)
        requestAnimationFrame(() => hint.current && show(hint.current));
    },
    [onPasted]
  );

  /** An answer to the button, which a small phone may have at its lower edge. */
  const reply = useCallback((what: News) => {
    say(what);
    if (hint.current) show(hint.current);
  }, []);

  const fromClipboard = useCallback(
    async (reading?: Promise<string>) => {
      let copied = '';
      say(null);
      try {
        copied = await (reading ?? navigator.clipboard.readText());
      } catch {
        // the browser doesn't have it, or the person said no
        field.current?.focus();
        return reply(window.matchMedia('(pointer: coarse)').matches ? 'hold' : 'keys');
      }
      if (!copied.trim()) reply('nothing');
      // what was pasted before the page was ready may be here already
      else if (!reading || copied !== useTool.getState().draft.text) take(copied);
    },
    [reply, take]
  );

  // once: what somebody did before the page was ready
  useEffect(() => {
    const { button, copied, picks = {} } = takeOver();
    begin(field.current?.value);
    const { 'card-shape': style, 'card-ink': ink } = picks;
    if (style) chooseStyle(style as StyleId);
    if (ink !== undefined) chooseInk((ink || null) as InkId | null);
    if (copied) void fromClipboard(copied);
    button?.click();
  }, [fromClipboard]);

  // the box keeps what is typed; whatever else changes the text is written into it here
  useEffect(() => {
    if (field.current!.value !== draft.text) field.current!.value = draft.text;
    if (isInTheWay.current) swap.current?.focus({ preventScroll: true });
    isInTheWay.current = false;
  }, [draft]);

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const { currentTarget: area, clipboardData } = event;
    if (!clipboardData.getData('text/plain')) {
      if (clipboardData.files.length) say('picture');
      return;
    }
    // an example gives way to somebody's own text
    if (isExample(area.value)) area.select();
    isWhole.current =
      !area.value.trim() || (area.selectionStart === 0 && area.selectionEnd === area.value.length);
  };

  const onInput = ({ currentTarget: area, nativeEvent }: FormEvent<HTMLTextAreaElement>) => {
    const { inputType = '' } = nativeEvent as InputEvent;
    const isPasted = /^insertFrom(?:Paste|Drop)/.test(inputType);
    const isTooLong = area.value.length > LONGEST_TEXT;
    if (isPasted && (isWhole.current || isTooLong)) take(area.value);
    else if (isTooLong) {
      // one letter too many: the text stays as it was
      const at = Math.max(0, (area.selectionStart ?? 1) - 1);
      area.value = text;
      area.setSelectionRange(at, at);
      say('full');
      return;
    } else write(area.value);
    isWhole.current = false;
  };

  const { corrected } = resolved;
  const reading = isUnread
    ? '読みとっています…'
    : segments.some(({ part }) => part)
      ? corrected.length
        ? '下線は読みとった行、消し線は直した行です。'
        : '下線のところを読みとりました。'
      : 'まだ読みとれる行がありません。';
  return (
    <div data-next="button">
      {/* it stays while somebody writes by hand: the box would jump under their fingers */}
      {(isBlank || isByHand) && (
        <button
          type="button"
          data-paste
          onClick={() => fromClipboard()}
          className={`${isBlank ? 'btn-sign text-lg' : 'btn-quiet'} min-h-[52px] ${css.wide}`}
        >
          <span className={isBlank ? 'btn-sign__arrow' : undefined}>
            <ClipboardPaste className="h-5 w-5" aria-hidden="true" />
          </span>
          コピーした署名を貼る
        </button>
      )}
      <p className={css.early}>準備しています。もう少しで動きます…</p>

      <div className={css.head}>
        <label htmlFor="card-text" className={css.name}>
          メールの署名
        </label>
        {hasPrevious && (
          <button type="button" onClick={undo} className={`step-link ${css.link}`}>
            元に戻す
          </button>
        )}
        {!isBlank && !isByHand && (
          <button
            ref={swap}
            type="button"
            onClick={() => fromClipboard()}
            className={`step-link ${css.link}`}
          >
            貼りかえる
          </button>
        )}
        {!isBlank && (
          <button type="button" onClick={clear} className={`step-link ${css.link}`}>
            消す
          </button>
        )}
      </div>
      {/* above the box: on a phone what is under it is off the screen */}
      <p ref={hint} id="card-text-hint" className={css.hint} data-warn={!!news || undefined}>
        {news
          ? NEWS[news]
          : !text
            ? '署名がなければ、1行ずつ書いてください。'
            : isExample(text)
              ? '例です。署名を貼ると入れかわります。'
              : reading}
      </p>
      <p className="sr-only" role="status">
        {news && NEWS[news]}
      </p>
      <div className={css.text} data-window>
        <div ref={mirror} className={css.mirror} aria-hidden="true" translate="no">
          {segments.map(({ text: piece, part, is }, i) =>
            part || is ? (
              <mark
                key={i}
                data-f={part && lineOf(part)}
                data-is={is}
                data-on={(part && part === selected) || undefined}
              >
                {piece}
              </mark>
            ) : (
              piece
            )
          )}
          {/* a line that is still empty has its height too */}
          {'\u200B'}
        </div>
        <textarea
          ref={field}
          id="card-text"
          defaultValue={text}
          placeholder=" "
          onInput={onInput}
          onPaste={onPaste}
          onDrop={() => (isWhole.current = false)}
          onCompositionStart={() => compose(true)}
          onCompositionEnd={() => compose(false)}
          onScroll={({ currentTarget }) => {
            if (mirror.current) mirror.current.scrollTop = currentTarget.scrollTop;
          }}
          aria-describedby="card-text-hint"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-gramm="false"
        />
        {/* seen as long as nothing is in the box, also before the page is ready */}
        <div className={css.example} aria-hidden="true" translate="no">
          {EXAMPLES[0].text}
          <span className={css.tag}>例</span>
        </div>
      </div>

      <Choices />
      {hasRest && (
        <div className={css.rest} data-next="select">
          <p>名刺にのせていない行があります。のせるときは、場所を選んでください。</p>
          <Pieces of={listed(resolved)} first="のせない" />
        </div>
      )}

      {isBlank && (
        <div className={css.examples}>
          <span>例で試す</span>
          {EXAMPLES.map(({ name, text: signature }) => (
            <button key={name} type="button" className="chip" onClick={() => take(signature)}>
              {name}
            </button>
          ))}
        </div>
      )}

      <PrivacyNote />
    </div>
  );
}

/** What the text left open: who, where, which name. It can be changed as long as the text is there. */
function Choices() {
  const asks = useTool(({ resolved }) => resolved.asks);
  const before = useTool((state) => state.before);
  const country = useTool(({ draft }) => draft.country);
  const isOpen = ({ kind, options }: Choice) => kind !== 'what' && options.length > 1;
  const several = !before || before.asks.some(isOpen) ? asks.filter(isOpen) : [];
  if (!several.length && !country) return null;
  return (
    <div className={css.choices}>
      {several.map((ask) => (
        <Options key={`${ask.kind}-${ask.about ?? ''}`} ask={ask} />
      ))}
      {country && (
        <label className={css.where}>
          <span>{CHOICES.country}</span>
          <Countries value={country} onPick={locate} />
        </label>
      )}
    </div>
  );
}

function Options({ ask }: { ask: Choice }) {
  const { kind, about, line, options, chosen } = ask;
  return (
    <fieldset className={css.options}>
      <legend>{line ? LINES[line] : CHOICES[kind as keyof typeof CHOICES]}</legend>
      {options.map((option) => (
        <label key={option}>
          <input
            type="radio"
            name={`card-${kind}-${about ?? ''}`}
            className="sr-only"
            checked={option === chosen}
            onChange={() => answer(ask, option)}
          />
          <span className={option === chosen ? css.here : 'step-edge'} translate="no">
            {option}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** What happens to the text, in one line, and in full for people who want to know. */
function PrivacyNote() {
  return (
    <details className={css.promise} onToggle={unfold}>
      <summary>
        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          <span>入力した文章は送信しません。</span>
          <span>名刺は、お使いのブラウザの中で作ります。</span>
        </span>
        <span className={css.more}>くわしく</span>
      </summary>
      <div>
        <p>
          読みとりも、レイアウトも、PDFの作成も、お使いのブラウザの中で行います。入力した文章がこのサイトやほかの会社に届くことはありません。アクセス解析にも入りません。
        </p>
        <p>ただし、名刺を作るために、次の2つをこのサイトから読み込みます。</p>
        <ul>
          <li>
            書体：名刺に使う文字が入っているまとまり（1つに32文字以上）を読み込みます。よく使うまとまりは、何か貼る前に読み込んでおきます。
          </li>
          <li>
            住所の英語：郵便番号のはじめの3桁ごとにまとめた一覧を読み込みます。残りの4桁は送りません。
          </li>
        </ul>
        <p>どのまとまりと、どの3桁の一覧を読み込んだかは、このサイトのサーバーにわかります。</p>
        <p>
          入力した文章は、まちがえて再読み込みしても消えないように、このタブの中にだけ残ります。タブを閉じると消えます（ブラウザの「閉じたタブを開く」で開き直すと、戻ることがあります）。
        </p>
      </div>
    </details>
  );
}
