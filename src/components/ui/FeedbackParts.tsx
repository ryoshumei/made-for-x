'use client';

import type { ReactNode } from 'react';
import { Check, Send, X } from 'lucide-react';

/** Shared pieces of the two feedback dialogs (home and shipping). */

export function FeedbackHeader({
  id,
  title,
  onClose,
  disabled,
}: {
  id: string;
  title: ReactNode;
  onClose: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-rule bg-panel px-5 py-3.5">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      <button
        type="button"
        onClick={onClose}
        disabled={disabled}
        aria-label="閉じる"
        className="step-ghost -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-control text-ink-2 disabled:opacity-50 disabled:hover:bg-transparent"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  disabled,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="step-ghost flex min-h-[44px] cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 has-[:disabled]:hover:bg-transparent">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="h-5 w-5 shrink-0 rounded-[3px]"
      />
      <span className="text-[0.9375rem] leading-snug text-ink">{children}</span>
    </label>
  );
}

export function FeedbackActions({
  onCancel,
  onSubmit,
  canSubmit,
  isSubmitting,
  cancelLabel,
  submitLabel,
  sendingLabel,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  canSubmit: boolean;
  isSubmitting: boolean;
  cancelLabel: string;
  submitLabel: string;
  sendingLabel: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
      <button type="button" onClick={onCancel} className="btn-quiet" disabled={isSubmitting}>
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit || isSubmitting}
        className="btn-ink"
      >
        {isSubmitting ? (
          <>
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            />
            <span>{sendingLabel}</span>
          </>
        ) : (
          <>
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{submitLabel}</span>
          </>
        )}
      </button>
    </div>
  );
}

export function FeedbackThanks({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-6 py-10 text-center" role="status">
      <span className="picto mx-auto mb-4 h-14 w-14 !bg-ok text-white">
        <Check className="h-7 w-7" strokeWidth={3} aria-hidden="true" />
      </span>
      <h3 className="mb-2 text-lg font-bold">{title}</h3>
      {children}
    </div>
  );
}
