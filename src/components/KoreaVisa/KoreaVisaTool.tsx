'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, CircleAlert, Download, Info, Trash2, TriangleAlert } from 'lucide-react';
import { useKoreaVisaStore } from '@/lib/korea-visa/form/state';
import { useFilledPdf } from '@/lib/korea-visa/fill/useFilledPdf';
import { isAppleTouch, save } from '@/lib/save-file';
import { FormView } from './FormView';
import { PdfPreview } from './PdfPreview';

const PDF_URL = '/samples/visa-application.pdf';
const OFFICIAL_PORTAL_URL = 'https://overseas.mofa.go.kr/';
const FORM_REFERENCE_URL = 'https://overseas.mofa.go.kr/jp-ja/brd/m_1106/view.do?seq=758554&page=1';
const FORM_VERSION_JA =
  '収録様式: 사증발급신청서 — 出入国管理法施行規則 別紙第17号書式（2022年2月7日改正）・2026-07-19収録';
const FORM_VERSION_EN =
  'Bundled form: Visa Application Form, MOJ Enforcement Rule attachment No. 17 (rev. 2022-02-07, bundled 2026-07-19)';

/** Safari there asks whether it may save the file, and tells nobody what the answer was. */
const isAskedFirst = () => isAppleTouch(navigator.userAgent, navigator.maxTouchPoints);

export function KoreaVisaTool() {
  const s = useKoreaVisaStore();
  const { filledBytes, filling, stale, fillError } = useFilledPdf(
    s.pdfBytes,
    s.template,
    s.values,
    s.setFillWarnings
  );
  const [clearArmed, setClearArmed] = useState(false);

  // The page IS the form: fetch the bundled official PDF once on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(PDF_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (!cancelled) await useKoreaVisaStore.getState().loadPdf(bytes);
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          useKoreaVisaStore
            .getState()
            .setError(`公式PDFを読み込めませんでした / Failed to load the form PDF: ${msg}`);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Armed clear button disarms on its own after a few seconds.
  useEffect(() => {
    if (!clearArmed) return;
    const t = setTimeout(() => setClearArmed(false), 4000);
    return () => clearTimeout(t);
  }, [clearArmed]);

  const download = () => {
    if (!filledBytes || stale) return;
    const file = new File(
      [filledBytes.slice() as unknown as BlobPart],
      'visa-application-filled.pdf',
      { type: 'application/pdf' }
    );
    // as a PDF an iPhone would open it in this tab, over the form
    save(file, isAskedFirst());
    // Privacy wipe: once the user has the file, nothing personal stays behind. Whoever is
    // still asked may say no, so there what they typed stays on the page, and only there.
    s.completeDownload(isAskedFirst());
  };

  const onClearClick = () => {
    if (!clearArmed) {
      setClearArmed(true);
      return;
    }
    setClearArmed(false);
    s.clearAll();
  };

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 pb-6 pt-6 sm:px-6 sm:pt-8">
      <div className="mb-6 flex items-start gap-3 rounded-panel border border-rule bg-panel p-4 text-sm leading-relaxed text-ink-2 sm:p-5">
        <span className="picto mt-0.5 h-8 w-8" aria-hidden="true">
          <Info className="h-4 w-4" />
        </span>
        <div className="min-w-0 space-y-1.5">
          <p className="font-semibold text-ink">
            本ツールは非公式の入力補助ツールであり、韓国政府・大使館・領事館とは一切関係ありません。
            / Unofficial helper tool — not affiliated with the Korean government or any consulate.
          </p>
          <details className="group">
            <summary className="step-link inline-flex min-h-[32px] cursor-pointer list-none items-center gap-1.5 font-medium text-ink underline decoration-ink-3/60 [&::-webkit-details-marker]:hidden">
              最新の公式様式と収録版 / Official form &amp; bundled version
              <ChevronDown
                className="h-4 w-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-1.5 space-y-1.5">
              <p>
                <a
                  href={OFFICIAL_PORTAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="step-link font-medium text-ink underline decoration-ink-3/60"
                >
                  最新の公式様式はこちらで確認 / Verify the current official form here
                  (overseas.mofa.go.kr)
                </a>
              </p>
              <p className="text-xs leading-relaxed text-ink-3">
                {FORM_VERSION_JA} / {FORM_VERSION_EN}{' '}
                <a
                  href={FORM_REFERENCE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="step-link font-medium text-ink-2 underline decoration-ink-3/60"
                >
                  参照元 / Reference
                </a>
              </p>
            </div>
          </details>
        </div>
      </div>

      {s.stage === 'error' && (
        <div
          data-testid="load-error"
          role="alert"
          className="mb-4 flex items-start gap-3 rounded-panel bg-danger-bg px-4 py-3.5 text-sm font-medium text-danger"
        >
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{s.error}</span>
        </div>
      )}

      {s.stage === 'loading' && (
        <div
          className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,480px)]"
          role="status"
          aria-label="フォームを準備中… / Preparing the form…"
        >
          <div className="space-y-5">
            <div className="h-11 animate-pulse rounded-control bg-panel-2" />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 w-40 animate-pulse rounded bg-panel-2" />
                <div className="h-11 animate-pulse rounded-control bg-panel-2" />
              </div>
            ))}
            <p className="text-sm text-ink-3">フォームを準備中… / Preparing the form…</p>
          </div>
          <div className="hidden aspect-[595/841] animate-pulse rounded-panel bg-panel-2 lg:block" />
        </div>
      )}

      {s.stage === 'form' && s.template && (
        <>
          {fillError && (
            <div
              data-testid="fill-error"
              role="alert"
              className="mb-4 flex items-start gap-3 rounded-panel bg-danger-bg px-4 py-3.5 text-sm font-medium text-danger"
            >
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                PDFの生成に失敗しました。接続を確認してもう一度入力してください / Failed to generate
                the PDF — check your connection and edit a field to retry: {fillError}
              </span>
            </div>
          )}
          {/* Sticky at the top so download/clear stay reachable while scrolling the long form. */}
          <div
            className="on-frame sticky top-0 z-30 -mx-4 mb-6 flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm sm:-mx-6 sm:px-6"
            data-testid="toolbar"
          >
            {s.downloadNoticeVisible && (
              <span
                data-testid="download-notice"
                role="status"
                className="rounded-control bg-ok-bg px-2.5 py-1 text-xs font-semibold text-ok"
              >
                {isAskedFirst()
                  ? '確認が出たら「ダウンロード」を押してください。入力内容は、クリアするか、このページを離れるまで残ります / Tap Download when Safari asks — your entries stay until you clear them or leave this page'
                  : 'ダウンロードしました。入力内容は削除されました / Downloaded — your entered data has been cleared'}
              </span>
            )}
            {s.draftRestored && (
              <span
                data-testid="draft-banner"
                className="rounded-control bg-white/10 px-2.5 py-1 text-xs font-medium text-frame-ink"
              >
                下書きを復元しました / Draft restored
                {s.draftSavedAt ? ` · ${new Date(s.draftSavedAt).toLocaleString()}` : ''}
              </span>
            )}
            {s.fillWarnings.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-control bg-warn-bg px-2.5 py-1 text-xs font-semibold text-warn">
                <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                {s.fillWarnings.length}項目が枠に収まっていません / fields overflow their boxes
              </span>
            )}
            <span className="grow" />
            {s.draftSavedAt && (
              <span data-testid="draft-saved" className="text-xs text-frame-ink-2">
                自動保存済み / Auto-saved
              </span>
            )}
            <button
              type="button"
              data-testid="clear-all"
              onClick={onClearClick}
              onBlur={() => setClearArmed(false)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-control border px-3 text-xs font-semibold ${
                clearArmed
                  ? 'border-danger bg-danger-bg text-danger'
                  : 'step-ghost-frame border-frame-ink/30 text-frame-ink-2'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{clearArmed ? '本当に削除？' : 'クリア'}</span>
              <span className="hidden sm:inline">
                {clearArmed ? '本当に削除しますか？ / Sure?' : 'すべてクリア / Clear all'}
              </span>
            </button>
            <button
              type="button"
              data-testid="download"
              onClick={download}
              disabled={!filledBytes || stale}
              className="step-sign inline-flex min-h-[40px] items-center gap-2 rounded-control py-1 pl-1 pr-3.5 text-sm font-bold text-sign-ink disabled:opacity-50 disabled:hover:bg-sign"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] bg-sign-ink text-white">
                <Download className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="flex flex-col items-start text-left leading-tight sm:flex-row sm:gap-1">
                <span>記入済みPDFをダウンロード</span>
                <span className="text-xs font-semibold text-sign-ink-2 sm:text-sm sm:font-bold sm:text-sign-ink">
                  <span className="hidden sm:inline">/ </span>Download filled PDF
                </span>
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,480px)] lg:gap-10">
            <div className="min-w-0">
              <FormView
                template={s.template}
                values={s.values}
                warnings={s.fillWarnings}
                onChange={s.setValue}
              />
            </div>
            {/* top clears the sticky toolbar so the page tabs stay visible too. */}
            <div className="lg:sticky lg:top-20 lg:self-start">
              <PdfPreview
                bytes={filledBytes}
                pageCount={s.template.pdf.pageCount}
                filling={filling}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
