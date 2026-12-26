import { forwardRef, type ReactNode } from 'react';
import { Check } from 'lucide-react';

/** `open`: it can be done already, though another step is lit. */
export type StepState = 'current' | 'done' | 'open' | 'todo';

const STATE_TEXT: Record<StepState, string> = {
  current: '（いまのステップ）',
  done: '（完了）',
  open: '',
  todo: '',
};

/** Gate-number scale, shared with the visa form's section numbers. */
export const GATE_SIZE = 'h-12 w-12 text-[1.75rem] sm:h-[4.5rem] sm:w-[4.5rem] sm:text-monument';

/**
 * A numbered step marker, like a gate number. The current step is lit yellow,
 * finished steps turn black with a check, a step that is open already has a
 * black frame, later steps recede. Changing state re-mounts the face so it
 * flips once, like a split-flap.
 */
export function StepMarker({ n, state }: { n: number; state: StepState }) {
  const face =
    state === 'current'
      ? 'bg-sign text-sign-ink'
      : state === 'done'
        ? 'bg-ink text-panel'
        : state === 'open'
          ? 'border-2 border-ink text-ink'
          : 'border-2 border-ink-3/50 text-ink-3';
  return (
    <span className={`perspective inline-flex shrink-0 ${GATE_SIZE}`} aria-hidden="true">
      <span
        key={state}
        className={`tnum inline-flex h-full w-full animate-flip items-center justify-center rounded-control font-bold leading-none ${face}`}
      >
        {state === 'done' ? <Check className="h-6 w-6 sm:h-9 sm:w-9" strokeWidth={3} /> : n}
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
      <div className="mb-2.5 flex items-center gap-3 sm:mb-4 sm:gap-4">
        <StepMarker n={n} state={state} />
        <h2
          id={headingId}
          className={`min-w-0 flex-1 text-lg font-bold leading-snug transition-colors sm:text-2xl ${
            state === 'todo' ? 'text-ink-3' : 'text-ink'
          }`}
        >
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
