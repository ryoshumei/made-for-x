import type { ReactNode } from 'react';

interface PageSignProps {
  /** lucide icon element, drawn white inside the black pictogram square */
  icon: ReactNode;
  title: string;
  /** Small English line under the Japanese title, as on station signs */
  titleEn?: string;
  /** Put titleEn inside the h1 (when it carries search terms, e.g. 사증발급신청서) */
  titleEnInHeading?: boolean;
  /** One sentence: what this page makes */
  lead?: ReactNode;
  /** Optional row under the sign (mode tabs, notes) */
  children?: ReactNode;
}

/**
 * The yellow sign every page opens with: pictogram, name, what it does.
 */
export default function PageSign({
  icon,
  title,
  titleEn,
  titleEnInHeading = false,
  lead,
  children,
}: PageSignProps) {
  return (
    <div className="on-sign">
      <div className="mx-auto w-full max-w-6xl px-4 pb-4 pt-4 sm:px-6 sm:pb-7 sm:pt-9">
        <div className="flex items-start gap-3.5 sm:gap-5">
          <span className="picto h-12 w-12 sm:h-[4.5rem] sm:w-[4.5rem]" aria-hidden="true">
            <span className="[&>svg]:h-7 [&>svg]:w-7 sm:[&>svg]:h-10 sm:[&>svg]:w-10">{icon}</span>
          </span>
          <div className="min-w-0 pt-0.5">
            <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight sm:text-[2.5rem]">
              {title}
              {titleEn && titleEnInHeading && (
                <span className="mt-1 block text-sm font-medium leading-snug tracking-normal text-sign-ink-2 sm:text-base">
                  {titleEn}
                </span>
              )}
            </h1>
            {titleEn && !titleEnInHeading && (
              <p
                className="mt-0.5 text-sm font-medium leading-snug text-sign-ink-2 sm:text-base"
                lang="en"
              >
                {titleEn}
              </p>
            )}
          </div>
        </div>
        {lead && (
          <p className="mt-3 max-w-[38em] text-base font-medium leading-relaxed sm:mt-5 sm:text-lg">
            {lead}
          </p>
        )}
        {children && <div className="mt-4 sm:mt-6">{children}</div>}
      </div>
    </div>
  );
}
