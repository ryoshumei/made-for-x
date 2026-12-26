'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { TOOLS } from '@/components/ui/tools';

/**
 * The black frame every sign hangs from. All tools fit on one row even on a
 * phone, where long labels lose their ending, so there is no menu to open: the
 * current tool is lit yellow. Letters twice as large take more rows.
 */
export default function HeaderNav() {
  const pathname = usePathname() ?? '';

  return (
    <header className="on-frame border-b border-frame-rule">
      <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center gap-2 px-4 min-[360px]:gap-3 sm:min-h-16 sm:gap-6 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-control"
          aria-label="Made for X ホーム"
        >
          <Image src="/logo.svg" alt="" width={32} height={32} className="h-8 w-8" priority />
          <span className="hidden text-lg font-bold tracking-tight sm:inline" lang="en">
            Made for X
          </span>
        </Link>

        <nav aria-label="ツール" className="-mr-2 ml-auto min-w-0 sm:mr-0">
          <ul className="flex flex-wrap items-center justify-end gap-1 py-1.5">
            {TOOLS.map((tool) => {
              const active = pathname === tool.href || pathname.startsWith(`${tool.href}/`);
              return (
                <li key={tool.href}>
                  <Link
                    href={tool.href}
                    prefetch={tool.prefetch}
                    aria-current={active ? 'page' : undefined}
                    className={`flex h-10 items-center whitespace-nowrap rounded-control px-2 text-xs font-semibold min-[360px]:text-sm sm:h-11 sm:px-3.5 sm:text-[0.9375rem] ${
                      active ? 'bg-sign text-sign-ink' : 'step-ghost-frame text-frame-ink-2'
                    }`}
                  >
                    <span>
                      {tool.nav}
                      {tool.navRest && <span className="hidden sm:inline">{tool.navRest}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
