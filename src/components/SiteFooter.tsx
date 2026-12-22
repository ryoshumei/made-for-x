import Link from 'next/link';
import Image from 'next/image';
import { TOOLS } from '@/components/ui/tools';
import { UI_CONSTANTS } from '@/config/models';

export default function SiteFooter() {
  return (
    <footer className="on-frame mt-auto border-t border-frame-rule">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-xs">
            <Link href="/" className="inline-flex items-center gap-2.5 rounded-control">
              <Image src="/logo.svg" alt="" width={28} height={28} className="h-7 w-7" />
              <span className="text-base font-bold" lang="en">
                Made for X
              </span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-frame-ink-2">
              日本の生活とビジネスを支える無料ツール集。登録不要で使えます。
            </p>
          </div>

          <nav aria-label="フッター">
            <ul className="grid gap-x-10 gap-y-2.5 text-sm sm:grid-cols-2">
              {TOOLS.map((tool) => (
                <li key={tool.href}>
                  <Link
                    href={tool.href}
                    prefetch={tool.prefetch}
                    className="step-link text-frame-ink-2 underline decoration-transparent underline-offset-4"
                  >
                    {tool.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/mail-generator/privacy"
                  className="step-link text-frame-ink-2 underline decoration-transparent underline-offset-4"
                >
                  プライバシーポリシー
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <p className="mt-10 border-t border-frame-rule pt-5 text-xs leading-relaxed text-frame-ink-2">
          © 2025 madeforx.com All Rights Reserved. Powered by {UI_CONSTANTS.MODEL_DISPLAY_NAME}
        </p>
      </div>
    </footer>
  );
}
