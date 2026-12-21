import Link from 'next/link';
import { ArrowLeft, Signpost } from 'lucide-react';
import ToolRows from '@/components/ui/ToolRows';

export const metadata = {
  title: 'ページが見つかりません - 404 Error | Made for X',
  description:
    'お探しのページは見つかりませんでした。URLを確認していただくか、トップページから目的のページをお探しください。',
  robots: {
    index: false,
    follow: false,
  },
};

/** A re-route sign: this way is closed, here is where you can go. */
export default function NotFound() {
  return (
    <div className="on-sign flex-1">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:pb-20 lg:pt-16">
        <div>
          <div className="flex items-center gap-4">
            <span className="picto h-14 w-14 sm:h-16 sm:w-16" aria-hidden="true">
              <Signpost className="h-8 w-8" />
            </span>
            <p className="tnum text-monument-lg font-bold" aria-hidden="true">
              404
            </p>
          </div>
          <h1 className="mt-6 text-[1.75rem] font-bold leading-tight tracking-tight sm:text-4xl">
            ページが見つかりません
            <span
              className="mt-1 block text-base font-medium tracking-normal text-sign-ink-2"
              lang="en"
            >
              Page not found
            </span>
          </h1>
          <p className="mt-4 max-w-[30em] text-base font-medium leading-relaxed">
            URLが変わったか、提供を終了したページです。行き先を選んでください。
            <span className="mt-1 block text-sm text-sign-ink-2" lang="en">
              The page may have moved or been retired. Pick a destination below.
            </span>
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-[48px] items-center gap-3 rounded-control bg-sign-ink py-1.5 pl-1.5 pr-5 font-semibold text-sign transition-colors duration-150 hover:bg-sign-ink/85"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[3px] bg-sign text-sign-ink">
              <ArrowLeft className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
            </span>
            トップページへ戻る
          </Link>
        </div>

        <ToolRows label="使えるツール" />
      </div>
    </div>
  );
}
