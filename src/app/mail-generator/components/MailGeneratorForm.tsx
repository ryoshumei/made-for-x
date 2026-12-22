'use client';

import { useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Languages, Smile, Sparkles } from 'lucide-react';
import ProgressBar from '@/components/ProgressBar';
import { shouldShowNewYearFeature } from '@/utils/feature-notifications';
import { MAIL_GENERATOR_CONSTANTS, UI_CONSTANTS } from '@/config/models';
import QuickActionTags from './QuickActionTags';
import type { PageContext } from '@/config/quick-action-tags';
import NativeLanguageSurvey from '@/components/NativeLanguageSurvey';
import Step, { type StepState } from '@/components/ui/Step';
import CharMeter from './CharMeter';
import ResultPanel, { EXAMPLES } from './ResultPanel';
import PrivacyNote from './PrivacyNote';

interface FormData {
  recipient: string;
  signature: string;
  text: string;
  lang: number;
}

interface MailGeneratorFormProps {
  mode?: 'email' | 'chat';
}

type Busy = 'generate' | 'emoji' | 'polite' | null;

export default function MailGeneratorForm({ mode = 'email' }: MailGeneratorFormProps) {
  const [formData, setFormData] = useState<FormData>({
    recipient: '',
    signature: '',
    text: '',
    lang: 1,
  });
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<{ message: string; retry?: Busy } | null>(null);
  const [fieldError, setFieldError] = useState('');
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);
  const [includeEmoji, setIncludeEmoji] = useState(false);
  const [showSurvey, setShowSurvey] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);

  const isLoading = busy !== null;
  const maxLength = MAIL_GENERATOR_CONSTANTS.MAX_INPUT_LENGTH;
  const charCount = formData.text.length;
  const messageType = mode === 'chat' ? 'チャット' : 'メール';

  // Which step is lit: the next thing the visitor should do.
  const hasText = formData.text.trim().length > 0;
  const hasResult = result.length > 0;
  const fresh = hasResult && generatedFor === formData.text;
  const generating = busy === 'generate';
  const step1: StepState = hasText ? 'done' : 'current';
  const step2: StepState = !hasText ? 'todo' : generating || !fresh ? 'current' : 'done';
  const step3: StepState =
    generating || !hasResult ? 'todo' : step2 === 'done' ? 'current' : 'done';

  // Handle form field changes
  const handleInputChange = (field: keyof FormData, value: string | number) => {
    if (field === 'text' && typeof value === 'string' && value.length > maxLength) {
      value = value.substring(0, maxLength);
    }
    if (field === 'text') setFieldError('');
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const revealResult = () => {
    const el = resultRef.current;
    if (!el || typeof window === 'undefined') return;
    // Phones: the result area sits below the form, so bring it into view.
    if (el.getBoundingClientRect().top > window.innerHeight - 160) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const startLoading = (kind: Busy) => {
    try {
      setShowSurvey(!localStorage.getItem('survey_native_language_completed'));
    } catch {
      // localStorage unavailable
    }
    setError(null);
    setBusy(kind);
  };

  // Generate email or chat
  const handleGenerate = async () => {
    if (!formData.text.trim()) {
      setFieldError('用件を入力してください。');
      textRef.current?.focus();
      return;
    }

    const requestedText = formData.text;
    startLoading('generate');
    revealResult();

    try {
      const endpoint =
        mode === 'chat' ? '/api/mail-generator/chat' : '/api/mail-generator/generate';
      const requestBody =
        mode === 'chat' ? { text: formData.text, lang: formData.lang, includeEmoji } : formData;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`Failed to generate ${messageType}`);
      }

      const data = await response.json();
      setResult(data.result);
      setGeneratedFor(requestedText);
    } catch (err) {
      console.error('Error:', err);
      setError({
        message: `${messageType}を作成できませんでした。通信状況を確認して、もう一度お試しください。`,
        retry: 'generate',
      });
    } finally {
      setBusy(null);
    }
  };

  // Rewrite the current result (add emoji / make more polite). On failure the
  // previous result stays as it was.
  const handleRefine = async (kind: 'emoji' | 'polite') => {
    if (!result || isLoading) return;
    const endpoint = kind === 'emoji' ? '/api/mail-generator/emoji' : '/api/mail-generator/polite';
    startLoading(kind);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: result, lang: formData.lang }),
      });

      if (!response.ok) {
        throw new Error(
          kind === 'emoji' ? 'Failed to add emojis' : 'Failed to make text more polite'
        );
      }

      const data = await response.json();
      setResult(data.result);
    } catch (err) {
      console.error('Error:', err);
      setError({
        message:
          kind === 'emoji'
            ? '絵文字を追加できませんでした。もう一度お試しください。'
            : '丁寧語に変換できませんでした。もう一度お試しください。',
        retry: kind,
      });
    } finally {
      setBusy(null);
    }
  };

  const retry = () => {
    if (error?.retry === 'emoji' || error?.retry === 'polite') handleRefine(error.retry);
    else handleGenerate();
  };

  // Pre-fill with New Year email content
  const handleNewYearPreset = () => {
    handleInputChange(
      'text',
      '年賀の挨拶メールを作成してください。新年のお祝いと今年もよろしくお願いしますという内容を含めてください。'
    );
  };

  const progressMessage =
    busy === 'emoji'
      ? '絵文字追加中...'
      : busy === 'polite'
        ? '丁寧語変換中...'
        : `${messageType}生成中...`;

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
      <form
        className="flex min-w-0 flex-col gap-7 sm:gap-9"
        method="post"
        action=""
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleGenerate();
          return false;
        }}
        noValidate
      >
        <Step
          n={1}
          state={step1}
          title="用件を書く"
          id="step-request"
          aside={
            fieldError ? (
              <p
                id="requirements-error"
                role="alert"
                className="shrink-0 text-right text-sm font-semibold leading-tight text-danger"
              >
                {fieldError}
              </p>
            ) : (
              <CharMeter count={charCount} id="requirements-count" />
            )
          }
        >
          <div className="flex flex-col gap-4">
            {/* New Year Email Feature - Time-limited until 2026-01-31 */}
            {mode === 'email' && shouldShowNewYearFeature() && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-rule bg-panel px-4 py-3">
                <p className="text-sm font-semibold text-ink">年賀メール作成機能（期間限定）</p>
                <button
                  type="button"
                  onClick={handleNewYearPreset}
                  className="btn-quiet min-h-[40px] px-4 text-sm"
                  disabled={isLoading}
                >
                  年賀メールを作成
                </button>
              </div>
            )}

            <QuickActionTags
              pageContext={mode as PageContext}
              onTagClick={(promptText) => handleInputChange('text', promptText)}
              disabled={isLoading}
            />

            <div>
              <label htmlFor="requirements" className="sr-only">
                要件
              </label>
              <textarea
                ref={textRef}
                id="requirements"
                rows={4}
                className="field h-[6.5rem] resize-y sm:h-auto sm:min-h-[9.5rem]"
                placeholder={
                  mode === 'chat'
                    ? '例：明日のリリースを15時から始めることをチームに伝えたい'
                    : '例：来週の打ち合わせの日程を調整したい。候補は火曜か水曜の午後'
                }
                value={formData.text}
                onChange={(e) => handleInputChange('text', e.target.value)}
                disabled={isLoading}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={fieldError ? 'requirements-error' : 'requirements-count'}
              />
            </div>
          </div>
        </Step>

        <Step n={2} state={step2} title="言語を選んで作成" id="step-generate">
          <div className="flex flex-col gap-4">
            {mode === 'chat' && (
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[0.9375rem] text-ink">
                <input
                  type="checkbox"
                  checked={includeEmoji}
                  onChange={(e) => setIncludeEmoji(e.target.checked)}
                  disabled={isLoading}
                  className="h-5 w-5 rounded-[3px]"
                />
                <span>絵文字を含める</span>
              </label>
            )}

            <div className="flex items-end gap-3">
              <div className="relative w-[8.25rem] shrink-0 sm:w-44">
                <label htmlFor="language" className="sr-only">
                  出力言語
                </label>
                <Languages
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                  aria-hidden="true"
                />
                <select
                  id="language"
                  className="field min-h-[52px] pl-9"
                  title="出力言語"
                  value={formData.lang}
                  onChange={(e) => handleInputChange('lang', parseInt(e.target.value))}
                  disabled={isLoading}
                >
                  <option value={1}>日本語</option>
                  <option value={2}>English</option>
                  <option value={3}>简体中文</option>
                  <option value={4}>繁體中文</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className={`${step2 === 'done' ? 'btn-quiet' : 'btn-sign'} min-h-[52px] flex-1 justify-start pr-4 text-lg sm:flex-none sm:min-w-[13rem] sm:pr-6`}
              >
                {step2 !== 'done' && (
                  <span className="btn-sign__arrow">
                    <ArrowRight className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                )}
                {isLoading
                  ? '作成中...'
                  : hasResult
                    ? 'もう一度作成'
                    : mode === 'chat'
                      ? 'チャットを作成'
                      : 'メールを作成'}
              </button>
            </div>

            {mode === 'email' && (
              <details className="group rounded-control border border-control bg-panel">
                <summary className="step-ghost flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 rounded-[3px] px-4 text-[0.9375rem] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  宛先・署名を入れる（任意）
                  <ChevronDown
                    className="h-5 w-5 shrink-0 text-ink-3 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="grid gap-4 border-t border-rule px-4 pb-4 pt-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="recipient" className="label">
                      宛先
                    </label>
                    <input
                      type="text"
                      id="recipient"
                      className="field"
                      placeholder="例：株式会社〇〇 山田様"
                      value={formData.recipient}
                      onChange={(e) => handleInputChange('recipient', e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div>
                    <label htmlFor="signature" className="label">
                      署名
                    </label>
                    <input
                      type="text"
                      id="signature"
                      className="field"
                      placeholder="例：△△株式会社 佐藤"
                      value={formData.signature}
                      onChange={(e) => handleInputChange('signature', e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </details>
            )}

            <PrivacyNote poweredBy={UI_CONSTANTS.POWERED_BY_TEXT} />
          </div>
        </Step>
      </form>

      <div className="min-w-0 lg:pt-0">
        <ResultPanel
          ref={resultRef}
          n={3}
          state={step3}
          title="確認してコピー"
          status={isLoading ? 'loading' : hasResult ? 'ready' : 'empty'}
          result={result}
          onResultChange={setResult}
          example={mode === 'chat' ? EXAMPLES.chat : EXAMPLES.email}
          emptyText={
            mode === 'chat'
              ? 'ここにメッセージができあがります'
              : 'ここに完成したメールが表示されます'
          }
          loading={
            <ProgressBar
              isLoading={isLoading}
              message={progressMessage}
              estimatedTime={10}
              additionalContent={showSurvey && isLoading ? <NativeLanguageSurvey /> : undefined}
            />
          }
          error={error ? { message: error.message, onRetry: retry } : null}
          copyLit={step3 === 'current'}
          textareaLabel="生成結果"
          placeholder="生成された結果がここに表示されます。直接編集も可能です。"
          refine={
            <>
              <button
                type="button"
                onClick={() => handleRefine('polite')}
                disabled={isLoading || !result}
                className="btn-quiet min-h-[44px] flex-1 px-4 text-[0.9375rem] sm:flex-none"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                もっと丁寧に
              </button>
              <button
                type="button"
                onClick={() => handleRefine('emoji')}
                disabled={isLoading || !result}
                className="btn-quiet min-h-[44px] flex-1 px-4 text-[0.9375rem] sm:flex-none"
              >
                <Smile className="h-4 w-4" aria-hidden="true" />
                絵文字を追加
              </button>
            </>
          }
        />
      </div>
    </div>
  );
}
