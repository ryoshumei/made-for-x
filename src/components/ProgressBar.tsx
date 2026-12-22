'use client';

import React, { useEffect, useState } from 'react';

interface ProgressBarProps {
  /** kept for API compatibility; mount this component only while loading */
  isLoading: boolean;
  message?: string;
  estimatedTime?: number; // in seconds
  additionalContent?: React.ReactNode;
}

/**
 * Inline progress for an AI request, shown where the result will appear.
 * Mounted for the duration of one request, so it always starts from zero.
 */
export default function ProgressBar({
  isLoading,
  message = 'AI生成中...',
  estimatedTime = 10,
  additionalContent,
}: ProgressBarProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!isLoading) return;
    const startTime = Date.now();
    const interval = setInterval(() => setElapsed((Date.now() - startTime) / 1000), 200);
    return () => clearInterval(interval);
  }, [isLoading]);

  if (!isLoading) return null;

  // Max 95% until the answer actually arrives.
  const progress = Math.min((elapsed / estimatedTime) * 100, 95);
  const remaining = Math.max(estimatedTime - elapsed, 0);
  const finishing = remaining <= 0 || elapsed >= estimatedTime * 1.2;

  return (
    <div className="flex flex-col gap-5">
      <div className="on-frame rounded-control px-4 py-4">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-base font-bold text-sign" role="status">
            {message}
          </p>
          <p className="tnum shrink-0 text-sm text-frame-ink-2">
            {finishing ? '最終処理中...' : `予想残り時間: ${Math.ceil(remaining)}秒`}
          </p>
        </div>
        <div
          className="mt-3 h-2.5 overflow-hidden rounded-[2px] bg-white/15"
          role="progressbar"
          aria-label={message}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div
            className="h-full bg-sign transition-[width] duration-200 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      {additionalContent}
    </div>
  );
}
