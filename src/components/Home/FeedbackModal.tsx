'use client';

import React, { useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import {
  CheckRow,
  FeedbackActions,
  FeedbackHeader,
  FeedbackThanks,
} from '@/components/ui/FeedbackParts';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FeedbackTypes {
  usability: boolean;
  newFeature: boolean;
  bugReport: boolean;
  toolSpecific: boolean;
  other: boolean;
}

const TOOL_OPTIONS = [
  { value: 'mail-generator', label: 'Japanese Email Generator (メール作成 AI)' },
  { value: 'shipping-calculator', label: 'Mercari Shipping Calculator (配送料金計算器)' },
  { value: 'korea-visa', label: 'Korea Visa Application Filler (韓国ビザ申請書 入力ツール)' },
  { value: 'business-card', label: 'Business Card Maker (名刺作成ツール)' },
  { value: 'homepage', label: 'Homepage (ホームページ)' },
  { value: 'general', label: 'General Platform (プラットフォーム全般)' },
];

const EMPTY_TYPES: FeedbackTypes = {
  usability: false,
  newFeature: false,
  bugReport: false,
  toolSpecific: false,
  other: false,
};

export default function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
  const [feedbackTypes, setFeedbackTypes] = useState<FeedbackTypes>(EMPTY_TYPES);
  const [toolFeedback, setToolFeedback] = useState('');
  const [customFeedback, setCustomFeedback] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleFeedbackTypeChange = (type: keyof FeedbackTypes) => {
    setFeedbackTypes((prev) => ({
      ...prev,
      [type]: !prev[type],
    }));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          feedbackTypes,
          toolFeedback: toolFeedback || null,
          customFeedback: customFeedback.trim() || null,
          userAgent: navigator.userAgent,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit feedback');
      }

      setIsSubmitted(true);

      // Auto close after showing success message
      setTimeout(() => {
        onClose();
        // Reset state when closing
        setTimeout(() => {
          setIsSubmitted(false);
          setFeedbackTypes(EMPTY_TYPES);
          setToolFeedback('');
          setCustomFeedback('');
        }, 300);
      }, 2500);
    } catch (error) {
      console.error('Error submitting feedback:', error);
      alert(
        'フィードバックの送信に失敗しました。もう一度お試しください。\nFailed to submit feedback. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasSelectedFeedback = Object.values(feedbackTypes).some(Boolean) || customFeedback.trim();

  return (
    <Dialog open={isOpen} onClose={onClose} labelledBy="home-feedback-title" locked={isSubmitting}>
      {isSubmitted ? (
        <FeedbackThanks title="フィードバックありがとうございます！">
          <p className="text-ink-2">
            お送りいただいたフィードバックは今後のサービス改善に活用させていただきます。
          </p>
          <p className="mt-1 text-sm text-ink-3" lang="en">
            Thank you for your feedback! We&apos;ll use it to improve our services.
          </p>
        </FeedbackThanks>
      ) : (
        <>
          <FeedbackHeader
            id="home-feedback-title"
            title={
              <>
                フィードバック <span className="font-medium text-ink-3">/ Feedback</span>
              </>
            }
            onClose={onClose}
            disabled={isSubmitting}
          />

          <div className="space-y-6 px-5 py-5">
            <fieldset>
              <legend className="label mb-2">
                該当する項目を選択してください / Select applicable items
              </legend>
              <div className="-mx-2">
                <CheckRow
                  checked={feedbackTypes.usability}
                  onChange={() => handleFeedbackTypeChange('usability')}
                  disabled={isSubmitting}
                >
                  使いやすさの改善 / Usability improvements
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.newFeature}
                  onChange={() => handleFeedbackTypeChange('newFeature')}
                  disabled={isSubmitting}
                >
                  新機能の要望 / Feature requests
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.bugReport}
                  onChange={() => handleFeedbackTypeChange('bugReport')}
                  disabled={isSubmitting}
                >
                  バグ・問題の報告 / Bug reports
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.toolSpecific}
                  onChange={() => handleFeedbackTypeChange('toolSpecific')}
                  disabled={isSubmitting}
                >
                  特定ツールについて / Specific tool feedback
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.other}
                  onChange={() => handleFeedbackTypeChange('other')}
                  disabled={isSubmitting}
                >
                  その他 / Other
                </CheckRow>
              </div>
            </fieldset>

            {/* Tool selection - only show when toolSpecific is selected */}
            {feedbackTypes.toolSpecific && (
              <div>
                <label htmlFor="toolFeedback" className="label">
                  どのツールについてですか？ / Which tool is this about?
                </label>
                <select
                  id="toolFeedback"
                  value={toolFeedback}
                  onChange={(e) => setToolFeedback(e.target.value)}
                  className="field"
                  disabled={isSubmitting}
                >
                  <option value="">選択してください / Select a tool</option>
                  {TOOL_OPTIONS.map((tool) => (
                    <option key={tool.value} value={tool.value}>
                      {tool.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="customFeedback" className="label">
                {feedbackTypes.other
                  ? 'ご意見・ご要望を詳しく教えてください / Please provide details'
                  : 'その他のご意見・ご要望（任意） / Additional comments (optional)'}
              </label>
              <textarea
                id="customFeedback"
                rows={4}
                value={customFeedback}
                onChange={(e) => setCustomFeedback(e.target.value)}
                className="field resize-y"
                placeholder="具体的なご意見やご要望をお聞かせください...&#10;Please share your specific feedback or suggestions..."
                disabled={isSubmitting}
              />
            </div>

            <FeedbackActions
              onCancel={onClose}
              onSubmit={handleSubmit}
              canSubmit={Boolean(hasSelectedFeedback)}
              isSubmitting={isSubmitting}
              cancelLabel="キャンセル / Cancel"
              submitLabel="送信 / Send"
              sendingLabel="送信中... / Sending..."
            />
          </div>
        </>
      )}
    </Dialog>
  );
}
