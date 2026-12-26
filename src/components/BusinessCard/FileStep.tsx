'use client';

import { Fragment, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowDown, Check as Tick, Share } from 'lucide-react';
import { BLEED, type Card, type Side } from '@/lib/business-card';
import { save } from '@/lib/save-file';
import css from './BusinessCard.module.css';
import Picture from './Picture';
import Proof, { Ask } from './Proof';
import {
  cardsOf,
  checksOf,
  pagesOf,
  printOf,
  sidesOf,
  troubleOn,
  type Act,
  type Place,
} from './checks';
import { fileName, makeFile, share, type Pack } from './file';
import type { Trouble } from './press';
import { proofOf } from './rows';
import {
  choosePages,
  isEmpty,
  newest,
  retry,
  stopTyping,
  useTool,
  type Pages,
  type Tool,
} from './tool';
import { show, showBoth, unfold } from './view';
import { PAGES, SIDES, TROUBLES } from './words';

/** What one file holds. */
const sidesIn = (pack: Pack): Side[] => (pack === 'both' ? ['front', 'back'] : [pack]);
const packsOf = (pages: Pages): Pack[] =>
  pages === 'apart' ? ['front', 'back'] : [pages === 'both' ? 'both' : 'front'];

/** The cards a file was made from. As long as they are on show, the file is up to date. */
interface Got {
  cards: Card[];
  name: string;
  isShared: boolean;
}
type Saved = Partial<Record<Pack, Got>>;

const isCurrent = (state: Tool, pack: Pack, saved: Saved): boolean => {
  const cards = cardsOf(state);
  return !!saved[pack] && sidesIn(pack).every((side, i) => cards[side] === saved[pack]!.cards[i]);
};

export interface FileStepProps {
  /** Do what a button in the list says. `at` is its row. */
  onAct: (act: Act, at: Place) => void;
  /** Show this side large. */
  onLook: (side: Side) => void;
  saved: Saved;
  onSaved: (saved: Saved) => void;
  /** Where the file goes on this device, if it can be told. */
  device: 'apple' | 'android' | 'app' | 'computer';
  /** The device can hand a file to another app. */
  hasShare: boolean;
}

/** Everything that is asked for has been saved, as it is now. */
export const isSaved = (state: Tool, saved: Saved): boolean =>
  packsOf(pagesOf(state)).every((pack) => isCurrent(state, pack, saved));

/** Why there is no file after the button was pressed. */
type Failure = Trouble | 'closed' | 'not-taken';
const FAILURES: Record<Failure, string> = {
  offline: `${TROUBLES.offline}。つながったら、もう一度押してください。入力した文章は残っています。`,
  gone: `${TROUBLES.gone}。読み込み直してから、もう一度押してください。`,
  fault: 'PDFを作れませんでした。もう一度押してください。入力した文章は残っています。',
  closed: 'まだ送っていません。',
  'not-taken': 'アプリに送れませんでした。もう一度押してください。',
};

/** Step 3: what will be printed, line by line, and the file. */
export default function FileStep(props: FileStepProps) {
  const { onAct, onLook, saved, onSaved, device, hasShare } = props;
  const isBlank = useTool(isEmpty);
  const state = useTool();
  const pages = pagesOf(state);
  const packs = packsOf(pages);
  /** A single button stays the same one, whether there is a back or not. */
  const buttonFor = (pack: Pack): Pack => (packs.length > 1 ? pack : 'both');
  const checks = checksOf(state);
  const isOut = !!troubleOn(state, sidesOf(pages));
  // without a network nothing is wrong with the card, and the button is one more try
  const stops = isOut ? [] : checks.filter(({ tone }) => tone === 'stop');
  const proof = useMemo(() => (isOut ? undefined : proofOf(state)), [state, isOut]);
  const print = printOf(state);
  const list = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  const [busy, setBusy] = useState<Pack | 'share' | null>(null);
  const [failed, setFailure] = useState<Failure | null>(null);
  // the network is back, and so is everything that was missing
  const isOver = (failed === 'offline' || failed === 'gone') && !state.trouble;
  const failure = isOver ? null : failed;

  /** The sentence under the button, which a phone may have at its lower edge. */
  const answer = () => {
    if (note.current) show(note.current);
  };
  /** To the first thing that is in the way. */
  const lead = () => {
    const stop = list.current?.querySelector<HTMLElement>('[data-tone=stop]');
    if (!stop || !note.current) return;
    stop.querySelector('button')?.focus({ preventScroll: true });
    showBoth(stop, note.current);
  };

  /** Make these files, and save them or hand them on. Returns why that didn't happen. */
  const make = async (asked: Pack[], isShared: boolean): Promise<Failure | 'stopped' | null> => {
    if (isOut) retry();
    // pressed before the text was read: then it is what the page offers as soon as it is
    const isOpen = !!state.unread && !state.pages;
    const pagesIn = (now: Tool) => (isOpen ? pagesOf(now) : pages);
    const made = await newest((now) => sidesOf(pagesIn(now)));
    if (!made) return useTool.getState().trouble ?? 'fault';
    const wanted = isOpen ? packsOf(pagesIn(useTool.getState())) : asked;
    const cards = made.map(({ card }) => card);
    // the back may have been on its way still when the button was pressed
    if (cards.some(({ problems }) => problems.length > 0)) return 'stopped';
    // what the back says in English comes from the list for its postcode
    const of = { ...made[0].of, postal: made[made.length - 1].postal };
    const files = await Promise.all(
      wanted.map(async (pack) => {
        const own = cards.filter(({ side }) => sidesIn(pack).includes(side));
        const name = fileName(of.person, pages === 'apart' ? pack : 'both');
        return { pack, cards: own, file: await makeFile(own, of, name) };
      })
    );
    if (isShared) {
      const end = await share(files.map(({ file }) => file));
      if (end !== 'taken') return end === 'closed' ? 'closed' : 'not-taken';
    } else for (const { file } of files) save(file, device === 'apple');
    const now = files.map(({ pack, cards: own, file }) => [
      pack,
      { cards: own, name: file.name, isShared },
    ]);
    onSaved({ ...saved, ...Object.fromEntries(now) });
    return null;
  };

  const get = async (asked: Pack[], isShared = false) => {
    stopTyping();
    if (stops.length) return lead();
    if (busy) return;
    setBusy(isShared ? 'share' : buttonFor(asked[0]));
    setFailure(null);
    const end = await make(asked, isShared).catch(() => 'fault' as const);
    flushSync(() => {
      setBusy(null);
      if (end !== 'stopped') setFailure(end);
    });
    if (end === 'stopped') lead();
    else answer();
  };

  if (isBlank)
    return (
      <div className={css.last}>
        <p className={css.hint}>貼ると、印刷する文字をここで1行ずつ確かめられます。</p>
        <div>
          <button type="button" className={`btn-quiet min-h-[52px] ${css.wide}`} disabled>
            入稿用PDFをダウンロード
          </button>
        </div>
        <Rules />
      </div>
    );

  const canMake = !isOut && !stops.length;
  const done = packs.flatMap((pack) => (isCurrent(state, pack, saved) ? saved[pack]! : []));
  const isShared = !!done.at(-1)?.isShared;
  // a browser inside another app may not save anything, and the page can't tell
  const isInApp = device === 'app' && hasShare && canMake;
  // one button is lit: the first one that has not been pressed yet, once there is a file to get
  const next = isInApp
    ? !(isShared && done.length === packs.length) && 'share'
    : packs.find((pack) => !isCurrent(state, pack, saved));
  const lit = canMake && next;
  // Safari asks whether it may save the file, and doesn't tell the page what the answer was
  const isOpen = (device === 'apple' || device === 'app') && !isShared;
  const look = (one: Pack | 'share') =>
    one === lit
      ? { button: `btn-sign text-lg min-h-[52px] ${css.wide}`, icon: 'btn-sign__arrow' }
      : { button: `btn-quiet ${one === 'share' ? '' : 'min-h-[52px]'} ${css.wide}` };
  const downloads = packs.map((pack) => (
    <button
      key={buttonFor(pack)}
      type="button"
      className={look(pack).button}
      aria-disabled={stops.length > 0 || undefined}
      aria-describedby="card-file-note"
      aria-busy={busy === buttonFor(pack) || undefined}
      onClick={() => get([pack])}
    >
      <span className={look(pack).icon}>
        <ArrowDown className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
      </span>
      {labelOf(pack, pages, isCurrent(state, pack, saved) && !saved[pack]!.isShared)}
    </button>
  ));
  const send = hasShare && canMake && (
    <button
      key="share"
      type="button"
      className={look('share').button}
      aria-busy={busy === 'share' || undefined}
      onClick={() => get(packs, true)}
    >
      <span className={look('share').icon}>
        <Share className="h-5 w-5" aria-hidden="true" />
      </span>
      {packs.length > 1
        ? '2つともアプリに送る（メールなど）'
        : 'アプリに送る（メール・ファイルなど）'}
    </button>
  );
  const atTheEnd = checks.filter(({ at }) => at === 'end');
  return (
    <div data-next="[aria-describedby=card-file-note]">
      {/* above everything that gets longer or shorter with it: what is pressed stays where it is */}
      <fieldset className={css.options}>
        <legend>PDFに入れる面</legend>
        {(Object.keys(PAGES) as Pages[]).map((one) => (
          <label key={one}>
            <input
              type="radio"
              name="card-pages"
              className="sr-only"
              checked={pages === one}
              onChange={() => choosePages(one)}
            />
            <span className={pages === one ? css.here : 'step-edge'}>{PAGES[one]}</span>
          </label>
        ))}
      </fieldset>
      <div ref={list}>
        {proof && (
          <div className={css.sheet} data-two={proof.hasBack || undefined}>
            <Both onLook={onLook} />
            <p className={css.how}>
              この文字のとおりに印刷されます。1行ずつ見て、違うところは押して直してください。
              {proof.hasGuess && <span>点線は、自動でつけた英語です。</span>}
            </p>
            <Proof of={proof} onAct={onAct} />
          </div>
        )}
        {!proof && !atTheEnd.length && <p className={css.hint}>確かめています…</p>}
        <div className={css.last}>
          <div>
            {atTheEnd.map((check) => (
              <Ask key={check.id} check={check} onAct={onAct} />
            ))}
            {print && (
              <p className={css.fine}>
                <Tick strokeWidth={3} aria-hidden="true" />
                印刷の決まりに合っています
                <small>{print}</small>
              </p>
            )}
          </div>
          <div>
            <div className={css.files}>{isInApp ? [send, downloads] : [downloads, send]}</div>
            <p
              ref={note}
              id="card-file-note"
              className={`${css.hint} ${css.got}`}
              role="status"
              data-warn={(!!failure && failure !== 'closed') || undefined}
              data-done={(done.length > 0 && !failure && !isOpen) || undefined}
            >
              {failure ? (
                FAILURES[failure]
              ) : stops.length ? (
                `赤い印のところを直すと、ダウンロードできます（あと${stops.length}か所）。`
              ) : done.length ? (
                <Whereabouts files={done} device={device} />
              ) : (
                ''
              )}
            </p>
          </div>
          <Rules />
        </div>
      </div>
    </div>
  );
}

const labelOf = (pack: Pack, pages: Pages, isAgain: boolean): string => {
  const side = pack === 'front' ? 'おもて' : 'うら';
  if (isAgain) return `${pages === 'apart' ? `${side}を` : ''}もう一度ダウンロード`;
  return `${pages === 'apart' ? `${side}のPDFを` : 'この内容で'}ダウンロード`;
};

/** Where to look for the files. A browser tells nobody whether it kept them. */
function Whereabouts({ files, device }: { files: readonly Got[]; device: string }) {
  const { isShared } = files[files.length - 1];
  const names = files
    .filter((file) => file.isShared === isShared)
    .map(({ name }, i) => (
      <Fragment key={name}>
        {i > 0 && 'と'}
        <span>「{name}」</span>
      </Fragment>
    ));
  if (isShared) return <>{names}をアプリに渡しました。</>;
  switch (device) {
    case 'apple':
      return (
        <>
          <span>確認が出たら「ダウンロード」を押してください。</span>
          {names}は、「ファイル」アプリの「ダウンロード」に入ります。
        </>
      );
    case 'android':
      return (
        <>{names}をダウンロードしました。「Files」などのアプリの「ダウンロード」に入っています。</>
      );
    case 'app':
      return (
        <>
          <span>アプリの中のブラウザでは、保存できたかどうかがわかりません。</span>
          {names}が見つからないときは、SafariやChromeでこのページを開いてください。
        </>
      );
    default:
      return <>{names}をダウンロードしました。ブラウザの「ダウンロード」に入っています。</>;
  }
}

/**
 * The large card is far above. Both sides, small, right before they go into a
 * file: on a phone above the list, on a computer each over its column.
 */
function Both({ onLook }: Pick<FileStepProps, 'onLook'>) {
  const state = useTool();
  const cards = useMemo(() => cardsOf(state), [state]);
  return (
    <div className={css.both} role="group" aria-label="PDFに入る名刺">
      {sidesOf(pagesOf(state)).map((side) => (
        <button
          key={side}
          type="button"
          aria-label={`${SIDES[side]}を大きく見る`}
          onClick={() => onLook(side)}
        >
          <span
            className={css.small}
            data-upright={(cards[side]?.height ?? 0) > (cards[side]?.width ?? 0) || undefined}
          >
            {cards[side] && <Picture card={cards[side]!} grid={100} />}
          </span>
          {SIDES[side]}
        </button>
      ))}
    </div>
  );
}

/** What the file is, without promising more than has been tried. */
function Rules() {
  const [w, h] = useTool(({ style }) => style) === 'tate' ? [55, 91] : [91, 55];
  return (
    <div className={css.rules}>
      <p className={css.hint}>
        名刺のPDF入稿でよくある決まり（サイズ、塗り足し、CMYK、文字のアウトライン化）に合わせて作ります。注文する前に、印刷するお店の入稿の決まりと見比べてください。とくに両面の渡し方は、お店によって違います。
      </p>
      <details className={css.promise} onToggle={unfold}>
        <summary>
          <span>このPDFの中身</span>
          <span className={css.more}>くわしく</span>
        </summary>
        <dl>
          <dt>大きさ</dt>
          <dd>
            {`仕上がり ${w}×${h}mm。四辺に ${BLEED}mm の塗り足しがあり、ページは ${w + 2 * BLEED}×${h + 2 * BLEED}mm です。トンボはありません。`}
          </dd>
          <dt>色</dt>
          <dd>
            すべて
            CMYK。黒い文字は黒インクだけ（K100%）です。画面の色と印刷の色は、少し違って見えます。
          </dd>
          <dt>文字</dt>
          <dd>
            アウトライン化ずみです。お店に書体がなくても、見た目は変わりません。書体はすべて、仕事でも使えるオープンソースのものです（
            <a href="/card-fonts/licenses/README.txt" className="step-link underline">
              書体とライセンス
            </a>
            ）。
          </dd>
          <dt>両面</dt>
          <dd>
            1つのPDFにすると、1ページ目がおもて、2ページ目がうらです。面ごとにファイルを分けるお店もあります。
          </dd>
          <dt>形式</dt>
          <dd>
            PDF 1.3。透明の効果、画像、レイヤーは使っていません。PDF/X
            という規格を指定しているお店では、そのままでは受けつけてもらえないことがあります。
          </dd>
          <dt>情報</dt>
          <dd>名前や連絡先が、文字データとしてファイルに残ることはありません。</dd>
        </dl>
      </details>
    </div>
  );
}
