'use client';

import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, CircleAlert, Copy, RotateCcw } from 'lucide-react';
import Step, { type StepState } from '@/components/ui/Step';

// Layout effect on the client (no flash), plain effect during SSR.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const EXAMPLES = {
  email: `件名：打ち合わせ日程のご相談

株式会社〇〇
山田様

いつもお世話になっております。
△△株式会社の佐藤です。

来週のお打ち合わせについて、日程のご相談をさせてください。
火曜または水曜の午後で、ご都合はいかがでしょうか。

どうぞよろしくお願いいたします。`,
  reply: `山田様

ご連絡ありがとうございます。
ご提案いただいた水曜15時で問題ございません。
当日はどうぞよろしくお願いいたします。

佐藤`,
  chat: `お疲れさまです。
明日のリリースは予定どおり15時から始めます。
確認したいことがあれば、このスレッドに書いてください。`,
} as const;

interface ResultPanelProps {
  n: number;
  state: StepState;
  title: string;
  status: 'empty' | 'loading' | 'ready';
  result: string;
  onResultChange: (value: string) => void;
  /** labelled example shown before the first result */
  example: string;
  /** what the visitor gets, one line, shown above the example */
  emptyText: string;
  loading: ReactNode;
  error: { message: string; onRetry?: () => void } | null;
  /** extra actions next to copy (more polite, add emoji) */
  refine?: ReactNode;
  /** copy is the lit (primary) action once a fresh result is in */
  copyLit: boolean;
  textareaLabel: string;
  placeholder: string;
}

/**
 * Step 3: the place the result appears. Before anything is written it shows a
 * labelled example, so a first-time visitor can see what the tool makes.
 */
const ResultPanel = forwardRef<HTMLElement, ResultPanelProps>(function ResultPanel(
  {
    n,
    state,
    title,
    status,
    result,
    onResultChange,
    example,
    emptyText,
    loading,
    error,
    refine,
    copyLit,
    textareaLabel,
    placeholder,
  },
  ref
) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const textRef = useRef<HTMLTextAreaElement>(null);

  // The result box grows with its text (floor of about six lines), so a short
  // reply is not lost in a tall empty box and a long email needs no inner scroll.
  useIsomorphicLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + 2}px`;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [result, status]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setCopyState('copied');
    } catch (err) {
      console.error('Copy error:', err);
      setCopyState('error');
    }
    setTimeout(() => setCopyState('idle'), 2000);
  };

  return (
    <Step n={n} state={state} title={title} id="step-result" ref={ref}>
      <div className="panel overflow-hidden">
        {error && (
          <div role="alert" className="border-b border-rule p-4 sm:p-5">
            <div className="flex items-start gap-3 rounded-control bg-danger-bg p-4 text-danger">
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold leading-snug">{error.message}</p>
                {error.onRetry && (
                  <button
                    type="button"
                    onClick={error.onRetry}
                    className="btn-quiet mt-3 min-h-[44px]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    もう一度試す
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {status === 'loading' && <div className="p-4 sm:p-5">{loading}</div>}

        {status === 'empty' && !error && (
          <div className="p-4 sm:p-5">
            <p className="mb-3 flex items-center gap-2 text-sm text-ink-3">
              <span className="rounded-[3px] border border-ink-3/60 px-1.5 text-xs font-semibold leading-5">
                例
              </span>
              {emptyText}
            </p>
            <p className="whitespace-pre-wrap text-[0.9375rem] leading-[1.85] text-ink-3">
              {example}
            </p>
          </div>
        )}

        {status === 'ready' && (
          <>
            <label htmlFor="result" className="sr-only">
              {textareaLabel}
            </label>
            <textarea
              ref={textRef}
              id="result"
              rows={6}
              className="block min-h-[13rem] w-full resize-none overflow-hidden border-0 bg-transparent p-4 text-[0.9375rem] leading-[1.85] text-ink placeholder:text-ink-3 focus-visible:outline-offset-[-3px] sm:p-5"
              value={result}
              onChange={(e) => onResultChange(e.target.value)}
              placeholder={placeholder}
            />
            <div className="flex flex-wrap items-center gap-2 border-t border-rule bg-panel-2 p-3">
              {refine}
              <span className="hidden grow sm:block" />
              <button
                type="button"
                onClick={handleCopy}
                disabled={!result}
                className={`${copyLit ? 'btn-sign' : 'btn-quiet'} w-full sm:w-auto`}
              >
                {copyLit && (
                  <span className="btn-sign__arrow">
                    {copyState === 'copied' ? (
                      <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
                    ) : (
                      <Copy className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                )}
                {!copyLit &&
                  (copyState === 'copied' ? (
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  ))}
                <span aria-live="polite">
                  {copyState === 'copied'
                    ? 'コピーしました'
                    : copyState === 'error'
                      ? 'コピーできませんでした'
                      : 'コピー'}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </Step>
  );
});

export default ResultPanel;
