'use client';

import { useState } from 'react';

const LANGUAGE_OPTIONS = [
  { label: '日本語', value: 'japanese' },
  { label: 'English', value: 'english' },
  { label: '中文', value: 'chinese' },
  { label: '한국어', value: 'korean' },
  { label: 'Other', value: 'other' },
] as const;

export default function NativeLanguageSurvey() {
  const [answered, setAnswered] = useState(false);

  const handleSelect = (language: string) => {
    setAnswered(true);

    try {
      localStorage.setItem('survey_native_language_completed', 'true');
    } catch {
      // localStorage may be unavailable (private browsing, quota exceeded)
    }

    fetch('/api/native-language', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language }),
    }).catch(() => {
      // Fire-and-forget — silently ignore errors
    });
  };

  if (answered) {
    return (
      <div className="rounded-control border border-rule bg-panel px-4 py-3" role="status">
        <p className="text-sm font-semibold text-ok">ありがとうございます！ / Thank you!</p>
      </div>
    );
  }

  return (
    <div className="rounded-control border border-rule bg-panel px-4 py-3.5">
      <p className="text-sm font-semibold text-ink">
        あなたの母語は？ / What is your native language?{' '}
        <span className="text-xs font-normal text-ink-3">
          サービス向上のために / To help us improve
        </span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {LANGUAGE_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => handleSelect(option.value)}
            className="chip"
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
