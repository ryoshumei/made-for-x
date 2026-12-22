import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { TOOLS } from './tools';
import ToolIcon from './ToolIcon';

/**
 * Directions to every tool, drawn as bands on a yellow sign
 * (home page and 404). Must sit inside an .on-sign surface.
 */
export default function ToolRows({ label = 'ツール一覧' }: { label?: string }) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-col gap-3">
        {TOOLS.map((tool) => (
          <li key={tool.href}>
            <Link
              href={tool.href}
              prefetch={tool.prefetch}
              className="step-sign flex items-center gap-4 rounded-panel border-2 border-sign-ink px-3 py-3.5 sm:gap-5 sm:px-4 sm:py-4"
            >
              <span className="picto h-14 w-14">
                <ToolIcon name={tool.icon} className="h-7 w-7" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-snug sm:text-xl">{tool.name}</span>
                <span className="block text-sm font-medium text-sign-ink-2" lang="en">
                  {tool.nameEn}
                </span>
                <span className="mt-1.5 block text-[0.9375rem] leading-relaxed">{tool.does}</span>
              </span>
              <span className="picto h-10 w-10" aria-hidden="true">
                <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
              </span>
            </Link>
            {tool.extras && (
              <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 pl-1 text-sm font-semibold">
                {tool.extras.map((extra) => (
                  <Link
                    key={extra.href}
                    href={extra.href}
                    className="step-link inline-flex min-h-[32px] items-center gap-1 underline decoration-sign-ink/40 underline-offset-4"
                  >
                    {extra.label}
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  </Link>
                ))}
              </p>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
