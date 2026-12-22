import { MAIL_GENERATOR_CONSTANTS } from '@/config/models';

/** Exact capacity, right-aligned: "128 / 1000". Turns amber near the limit. */
export default function CharMeter({ count, id }: { count: number; id?: string }) {
  const max = MAIL_GENERATOR_CONSTANTS.MAX_INPUT_LENGTH;
  const near = count > max * MAIL_GENERATOR_CONSTANTS.WARNING_THRESHOLD;
  return (
    <p
      id={id}
      className={`tnum shrink-0 text-right text-sm leading-tight ${near ? 'font-semibold text-warn' : 'text-ink-3'}`}
    >
      {near && <span className="mr-2">文字数が多すぎます</span>}
      <span>{count}</span>
      <span className="text-ink-3"> / {max} 文字</span>
    </p>
  );
}
