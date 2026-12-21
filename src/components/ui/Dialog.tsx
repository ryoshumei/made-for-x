'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** id of the element that names the dialog */
  labelledBy: string;
  /** while true, Escape and the backdrop do not close it (e.g. while sending) */
  locked?: boolean;
  children: ReactNode;
}

/**
 * A small modal: a bottom sheet on phones, a centred panel on desktop.
 * Focus moves into it on open and back to the opener on close; Escape closes.
 */
export default function Dialog({
  open,
  onClose,
  labelledBy,
  locked = false,
  children,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const lockedRef = useRef(locked);

  useEffect(() => {
    onCloseRef.current = onClose;
    lockedRef.current = locked;
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !lockedRef.current) onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div
        className="absolute inset-0 bg-black/60"
        onClick={() => {
          if (!lockedRef.current) onCloseRef.current();
        }}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="relative max-h-[92vh] w-full animate-band-in overflow-y-auto rounded-t-panel border border-rule bg-panel text-ink shadow-[0_24px_64px_-12px_rgb(0_0_0_/_0.45)] focus:outline-none sm:max-w-lg sm:rounded-panel"
      >
        {children}
      </div>
    </div>
  );
}
