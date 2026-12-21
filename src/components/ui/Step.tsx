import { forwardRef, type ReactNode } from 'react';
import { Check } from 'lucide-react';

export type StepState = 'current' | 'done' | 'todo';

const STATE_TEXT: Record<StepState, string> = {
  current: '（いまのステップ）',
  done: '（完了）',
  todo: '',
};

/**
 * A numbered step marker, like a gate number. The current step is lit yellow,
 * finished steps turn black with a check, later steps recede. Changing state
 * re-mounts the face so it flips once, like a split-flap.
 */
export function StepMarker({ n, state }: { n: number; state: StepState }) {
  const face =
    state === 'current'
      ? 'bg-sign text-sign-ink'
      : state === 'done'
        ? 'bg-ink text-panel'
        : 'border-2 border-ink-3/50 text-ink-3';
  return (
    <span className="perspective inline-flex h-10 w-10 shrink-0" aria-hidden="true">
      <span
        key={state}
        className={`tnum inline-flex h-10 w-10 animate-flip items-center justify-center rounded-control text-[1.375rem] font-bold leading-none ${face}`}
      >
        {state === 'done' ? <Check className="h-5 w-5" strokeWidth={3} /> : n}
      </span>
    </span>
  );
}

interface StepProps {
  n: number;
  state: StepState;
  title: string;
  /** right side of the step head, e.g. a character meter */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}

const Step = forwardRef<HTMLElement, StepProps>(function Step(
  { n, state, title, aside, children, className = '', id },
  ref
) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section ref={ref} id={id} aria-labelledby={headingId} className={className}>
      <div className="mb-3 flex items-center gap-3">
        <StepMarker n={n} state={state} />
        <h2 id={headingId} className="min-w-0 flex-1 text-lg font-bold leading-snug text-ink">
          <span className="sr-only">ステップ{n}：</span>
          {title}
          <span className="sr-only">{STATE_TEXT[state]}</span>
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
});

export default Step;
