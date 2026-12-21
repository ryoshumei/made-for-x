'use client';

import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import ProgressBar from '@/components/ProgressBar';
import { shouldShowNewYearFeature } from '@/utils/feature-notifications';
import { MAIL_GENERATOR_CONSTANTS, UI_CONSTANTS } from '@/config/models';
import QuickActionTags from './QuickActionTags';
import NativeLanguageSurvey from '@/components/NativeLanguageSurvey';
import Step, { type StepState } from '@/components/ui/Step';
import CharMeter from './CharMeter';
import ResultPanel, { EXAMPLES } from './ResultPanel';
import PrivacyNote from './PrivacyNote';

interface FormData {
  receivedMail: string;
  text: string;
}

export default function ReplyForm() {
  const [formData, setFormData] = useState<FormData>({
    receivedMail: '',
    text: '',
  });
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [generatedFor, setGeneratedFor] = useState<FormData | null>(null);
  const [showSurvey, setShowSurvey] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);

  const maxLength = MAIL_GENERATOR_CONSTANTS.MAX_INPUT_LENGTH;

  // Which step is lit: the next thing the visitor should do.
  const hasMail = formData.receivedMail.trim().length > 0;
  const hasText = formData.text.trim().length > 0;
  const hasResult = result.length > 0;
  const fresh =
    hasResult &&
    generatedFor?.text === formData.text &&
    generatedFor?.receivedMail === formData.receivedMail;
  // Pasting the received mail is optional: done only when it is there,
  // receded (not checked) when the visitor skips straight to step 2.
  const step1: StepState = hasMail ? 'done' : hasText ? 'todo' : 'current';
  const step2: StepState =
    isLoading || (hasText && !fresh) || (hasMail && !hasText)
      ? 'current'
      : hasText
        ? 'done'
        : 'todo';
  const step3: StepState = isLoading || !hasResult ? 'todo' : step2 === 'done' ? 'current' : 'done';

  // Handle form field changes
  const handleInputChange = (field: keyof FormData, value: string) => {
    if (value.length > maxLength) {
      value = value.substring(0, maxLength);
    }
    if (field === 'text') setFieldError('');
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Generate reply
  const handleGenerateReply = async () => {
    if (!formData.text.trim()) {
      setFieldError('入力してください');
      textRef.current?.focus();
      return;
    }

    const requested = { ...formData };
    try {
      setShowSurvey(!localStorage.getItem('survey_native_language_completed'));
    } catch {
      // localStorage unavailable
    }
    setError('');
    setIsLoading(true);

    const el = resultRef.current;
    if (el && el.getBoundingClientRect().top > window.innerHeight - 160) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }

    try {
      const response = await fetch('/api/mail-generator/reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Failed to generate reply');
      }

      const data = await response.json();
      setResult(data.result);
      setGeneratedFor(requested);
    } catch (err) {
      console.error('Error:', err);
      setError('返信を作成できませんでした。通信状況を確認して、もう一度お試しください。');
    } finally {
      setIsLoading(false);
    }
  };

  // Add New Year greeting context to reply requirements
  const handleNewYearPreset = () => {
    const newYearContext = '年賀の挨拶を含めて返信してください。';
    const currentText = formData.text.trim();
    const newText = currentText ? `${newYearContext}\n${currentText}` : newYearContext;
    handleInputChange('text', newText);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
      <form
        className="flex min-w-0 flex-col gap-7 sm:gap-9"
        method="post"
        action=""
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleGenerateReply();
          return false;
        }}
        noValidate
      >
        <Step
          n={1}
          state={step1}
          title="受信したメールを貼り付け（任意）"
          id="step-received"
          aside={<CharMeter count={formData.receivedMail.length} id="received-count" />}
        >
          <label htmlFor="receivedMail" className="sr-only">
            受信したメール
          </label>
          <textarea
            id="receivedMail"
            rows={4}
            className="field h-[6.5rem] resize-y sm:h-auto sm:min-h-[9.5rem]"
            placeholder="受け取ったメールの本文をここに貼り付けます"
            value={formData.receivedMail}
            onChange={(e) => handleInputChange('receivedMail', e.target.value)}
            disabled={isLoading}
            aria-describedby="received-count"
          />
        </Step>

        <Step
          n={2}
          state={step2}
          title="返信の要点を書いて作成"
          id="step-reply"
          aside={
            fieldError ? (
              <p
                id="reply-error"
                role="alert"
                className="shrink-0 text-right text-sm font-semibold leading-tight text-danger"
              >
                {fieldError}
              </p>
            ) : (
              <CharMeter count={formData.text.length} id="reply-count" />
            )
          }
        >
          <div className="flex flex-col gap-4">
            {/* New Year Reply Feature - Time-limited until 2026-01-31 */}
            {shouldShowNewYearFeature() && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-rule bg-panel px-4 py-3">
                <p className="text-sm font-semibold text-ink">年賀の挨拶を追加（期間限定）</p>
                <button
                  type="button"
                  onClick={handleNewYearPreset}
                  className="btn-quiet min-h-[40px] px-4 text-sm"
                  disabled={isLoading}
                >
                  年賀挨拶を追加
                </button>
              </div>
            )}

            <QuickActionTags
              pageContext="reply"
              onTagClick={(promptText) => handleInputChange('text', promptText)}
              disabled={isLoading}
            />

            <div>
              <label htmlFor="requirements" className="sr-only">
                返信要件
              </label>
              <textarea
                ref={textRef}
                id="requirements"
                rows={4}
                className="field h-[6.5rem] resize-y sm:h-auto sm:min-h-[7.5rem]"
                placeholder="例：水曜15時でOK。資料は前日までに送ると伝えたい"
                value={formData.text}
                onChange={(e) => handleInputChange('text', e.target.value)}
                disabled={isLoading}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={fieldError ? 'reply-error' : 'reply-count'}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className={`${step2 === 'done' ? 'btn-quiet' : 'btn-sign'} min-h-[52px] w-full text-[1.0625rem] sm:w-auto sm:min-w-[13rem] sm:justify-start sm:self-start sm:pr-6`}
            >
              {step2 !== 'done' && (
                <span className="btn-sign__arrow">
                  <ArrowRight className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                </span>
              )}
              {isLoading ? '作成中...' : hasResult ? 'もう一度作成' : '返信を作成'}
            </button>

            <PrivacyNote poweredBy={UI_CONSTANTS.POWERED_BY_TEXT} />
          </div>
        </Step>
      </form>

      <div className="min-w-0">
        <ResultPanel
          ref={resultRef}
          n={3}
          state={step3}
          title="確認してコピー"
          status={isLoading ? 'loading' : hasResult ? 'ready' : 'empty'}
          result={result}
          onResultChange={setResult}
          example={EXAMPLES.reply}
          emptyText="ここに返信文が表示されます"
          loading={
            <ProgressBar
              isLoading={isLoading}
              message="返信生成中..."
              estimatedTime={8}
              additionalContent={showSurvey && isLoading ? <NativeLanguageSurvey /> : undefined}
            />
          }
          error={error ? { message: error, onRetry: handleGenerateReply } : null}
          copyLit={step3 === 'current'}
          textareaLabel="返信結果"
          placeholder="生成された返信結果がここに表示されます。直接編集も可能です。"
        />
      </div>
    </div>
  );
}
