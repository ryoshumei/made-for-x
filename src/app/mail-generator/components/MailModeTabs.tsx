import Link from 'next/link';
import { Mail, MessageSquareText, Reply } from 'lucide-react';
import { shouldShowNewTag } from '@/utils/feature-notifications';

type Mode = 'email' | 'reply' | 'chat' | null;

const MODES = [
  { key: 'email', href: '/mail-generator', label: 'メール作成', Icon: Mail },
  { key: 'reply', href: '/mail-generator/reply', label: '返信作成', Icon: Reply },
  { key: 'chat', href: '/mail-generator/chat', label: 'チャット作成', Icon: MessageSquareText },
] as const;

/** The three writing modes, shown on the yellow sign. The current one is inverted. */
export default function MailModeTabs({ active }: { active: Mode }) {
  const showNewTag = shouldShowNewTag();
  return (
    <nav aria-label="作成モード">
      <ul className="grid grid-cols-3 gap-1.5 sm:flex sm:gap-2">
        {MODES.map(({ key, href, label, Icon }) => {
          const isActive = key === active;
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control px-1.5 text-[0.9375rem] font-semibold transition-colors duration-150 sm:px-4 ${
                  isActive
                    ? 'bg-sign-ink text-sign'
                    : 'border border-sign-ink/70 hover:bg-sign-ink/10'
                }`}
              >
                <Icon className="hidden h-[1.1rem] w-[1.1rem] sm:block" aria-hidden="true" />
                {label}
                {key === 'chat' && showNewTag && (
                  <span className="rounded-[3px] bg-sign-ink px-1.5 py-0.5 text-[0.6875rem] font-bold leading-none text-sign">
                    NEW
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
