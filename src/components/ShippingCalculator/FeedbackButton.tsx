'use client';

import React, { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import FeedbackModal from './FeedbackModal';
import { ShippingDimensions, ShippingResult } from './types';

interface FeedbackButtonProps {
  userDimensions: ShippingDimensions;
  calculationResult: ShippingResult | null;
}

export default function FeedbackButton({ userDimensions, calculationResult }: FeedbackButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Only show feedback button if user has input some dimensions
  const hasInput =
    userDimensions.length > 0 || userDimensions.width > 0 || userDimensions.height > 0;

  if (!hasInput) {
    return null;
  }

  return (
    <>
      {/* Inline, after the results: a floating button would cover the prices. */}
      <div className="mt-10 flex flex-col gap-3 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-2">料金や配送方法が実際と違うときは、教えてください。</p>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="btn-quiet shrink-0 min-h-[44px] px-4 text-[0.9375rem]"
          aria-label="フィードバックを送信"
        >
          <MessageSquareText className="h-4 w-4" aria-hidden="true" />
          <span>フィードバックを送信</span>
        </button>
      </div>

      {/* Feedback modal */}
      <FeedbackModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        userDimensions={userDimensions}
        calculationResult={calculationResult}
      />
    </>
  );
}
