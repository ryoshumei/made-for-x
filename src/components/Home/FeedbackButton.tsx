'use client';

import React, { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import FeedbackModal from './FeedbackModal';

/** Inline invitation at the end of the home page (no floating button over content). */
export default function FeedbackButton() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <section
      aria-labelledby="feedback-heading"
      className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6"
    >
      <div className="panel flex max-w-3xl flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 id="feedback-heading" className="text-base font-bold text-ink">
            ご意見・ご要望 <span className="font-medium text-ink-3">/ Feedback</span>
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">
            使いにくい点や欲しいツールがあれば教えてください。
          </p>
        </div>
        <button type="button" onClick={() => setIsModalOpen(true)} className="btn-quiet shrink-0">
          <MessageSquareText className="h-5 w-5" aria-hidden="true" />
          フィードバックを送る
        </button>
      </div>

      <FeedbackModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </section>
  );
}
