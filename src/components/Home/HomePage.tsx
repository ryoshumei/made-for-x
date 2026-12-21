import Image from 'next/image';
import ToolRows from '@/components/ui/ToolRows';

/**
 * The home page is the directory sign at the entrance: one yellow panel,
 * every destination with its pictogram and an arrow.
 */
export default function HomePage() {
  return (
    <div className="on-sign">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:pb-20 lg:pt-16">
        <div>
          <span className="picto h-14 w-14 sm:h-16 sm:w-16" aria-hidden="true">
            <Image
              src="/logo.svg"
              alt=""
              width={40}
              height={40}
              className="h-9 w-9 sm:h-10 sm:w-10"
            />
          </span>
          <h1 className="mt-5 text-[2rem] font-bold leading-[1.25] tracking-tight sm:text-5xl lg:text-[3.25rem]">
            日本の生活とビジネスを支える無料ツール集
          </h1>
          <p className="mt-4 text-base font-medium leading-relaxed sm:text-lg">
            無料・登録不要。使いたいツールを選んでください。
          </p>
        </div>

        <ToolRows />
      </div>
    </div>
  );
}
