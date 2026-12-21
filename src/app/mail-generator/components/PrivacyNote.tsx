import Link from 'next/link';
import { Lock } from 'lucide-react';
import { shouldShowUpdateNotification } from '@/utils/feature-notifications';

/** One quiet line next to the action: where the text goes, and which model writes. */
export default function PrivacyNote({ poweredBy }: { poweredBy: string }) {
  return (
    <div className="text-sm leading-relaxed text-ink-3">
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>入力内容は保存されません。</span>
        <Link
          href="/mail-generator/privacy"
          className="font-medium text-ink-2 underline decoration-ink-3/50 hover:text-ink hover:decoration-ink"
        >
          プライバシーポリシー
        </Link>
        {shouldShowUpdateNotification() && (
          <span className="rounded-[3px] bg-sign px-1.5 py-0.5 text-xs font-bold leading-none text-sign-ink">
            更新
          </span>
        )}
      </p>
      <p className="mt-0.5" lang="en">
        {poweredBy}
      </p>
    </div>
  );
}
