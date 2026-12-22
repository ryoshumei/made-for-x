'use client';

import React, { useState } from 'react';
import { ShippingDimensions, ShippingResult } from './types';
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
  userDimensions: ShippingDimensions;
  calculationResult: ShippingResult | null;
}

interface FeedbackTypes {
  pricing: boolean;
  shippingInfo: boolean;
  sizeCalculation: boolean;
  newService: boolean;
  other: boolean;
}

const EMPTY_TYPES: FeedbackTypes = {
  pricing: false,
  shippingInfo: false,
  sizeCalculation: false,
  newService: false,
  other: false,
};

export default function FeedbackModal({
  isOpen,
  onClose,
  userDimensions,
  calculationResult,
}: FeedbackModalProps) {
  const [feedbackTypes, setFeedbackTypes] = useState<FeedbackTypes>(EMPTY_TYPES);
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
      const response = await fetch('/api/shipping/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userDimensions,
          calculationResult,
          feedbackTypes,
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
          setCustomFeedback('');
        }, 300);
      }, 2000);
    } catch (error) {
      console.error('Error submitting feedback:', error);
      alert('フィードバックの送信に失敗しました。もう一度お試しください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasSelectedFeedback = Object.values(feedbackTypes).some(Boolean) || customFeedback.trim();

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      labelledBy="shipping-feedback-title"
      locked={isSubmitting}
    >
      {isSubmitted ? (
        <FeedbackThanks title="フィードバックありがとうございます！">
          <p className="text-ink-2">
            お送りいただいたフィードバックは今後のサービス改善に活用させていただきます。
          </p>
        </FeedbackThanks>
      ) : (
        <>
          <FeedbackHeader
            id="shipping-feedback-title"
            title="フィードバック"
            onClose={onClose}
            disabled={isSubmitting}
          />

          <div className="space-y-6 px-5 py-5">
            {/* User input data display */}
            <div>
              <h3 className="label">入力された寸法</h3>
              <div className="tnum rounded-control bg-panel-2 px-3.5 py-2.5 text-sm text-ink">
                <span>
                  長さ: {userDimensions.length}cm × 幅: {userDimensions.width}cm × 高さ:{' '}
                  {userDimensions.height}cm
                </span>
              </div>
            </div>

            {/* Calculation result summary */}
            {calculationResult && (
              <div>
                <h3 className="label">計算結果</h3>
                <div className="rounded-control bg-panel-2 px-3.5 py-2.5 text-sm text-ink">
                  <span>{calculationResult.totalAvailable}件の配送方法が見つかりました</span>
                </div>
              </div>
            )}

            {/* Feedback type selection */}
            <fieldset>
              <legend className="label mb-2">該当する問題を選択してください</legend>
              <div className="-mx-2">
                <CheckRow
                  checked={feedbackTypes.pricing}
                  onChange={() => handleFeedbackTypeChange('pricing')}
                  disabled={isSubmitting}
                >
                  料金が実際と異なる
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.shippingInfo}
                  onChange={() => handleFeedbackTypeChange('shippingInfo')}
                  disabled={isSubmitting}
                >
                  配送方法の情報が間違っている
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.sizeCalculation}
                  onChange={() => handleFeedbackTypeChange('sizeCalculation')}
                  disabled={isSubmitting}
                >
                  サイズ制限の計算が正しくない
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.newService}
                  onChange={() => handleFeedbackTypeChange('newService')}
                  disabled={isSubmitting}
                >
                  新しい配送方法が表示されていない
                </CheckRow>
                <CheckRow
                  checked={feedbackTypes.other}
                  onChange={() => handleFeedbackTypeChange('other')}
                  disabled={isSubmitting}
                >
                  その他
                </CheckRow>
              </div>
            </fieldset>

            {/* Custom feedback textarea - only show when "その他" is selected */}
            {feedbackTypes.other && (
              <div>
                <label htmlFor="customFeedback" className="label">
                  その他のご意見・ご要望（任意）
                </label>
                <textarea
                  id="customFeedback"
                  rows={4}
                  value={customFeedback}
                  onChange={(e) => setCustomFeedback(e.target.value)}
                  className="field resize-y"
                  placeholder="具体的な問題や改善要望がございましたらお聞かせください..."
                  disabled={isSubmitting}
                />
              </div>
            )}

            <FeedbackActions
              onCancel={onClose}
              onSubmit={handleSubmit}
              canSubmit={Boolean(hasSelectedFeedback)}
              isSubmitting={isSubmitting}
              cancelLabel="キャンセル"
              submitLabel="送信"
              sendingLabel="送信中..."
            />
          </div>
        </>
      )}
    </Dialog>
  );
}
