import Link from 'next/link';
import { ArrowLeft, Info, ShieldCheck } from 'lucide-react';
import {
  shouldShowUpdateNotification,
  getFormattedUpdateDate,
} from '@/utils/feature-notifications';
import PageSign from '@/components/ui/PageSign';
import MailModeTabs from '../components/MailModeTabs';

export const metadata = {
  title: 'プライバシーポリシー - AIメール作成ツール',
  description:
    'Made for X AIメール作成ツールのプライバシーポリシー。入力されたメール内容の取り扱い、データの保存方針、外部サービスの利用について説明します。',
  alternates: {
    canonical: '/mail-generator/privacy',
    languages: {
      'ja-JP': '/mail-generator/privacy',
      'x-default': '/mail-generator/privacy',
    },
  },
  openGraph: {
    title: 'プライバシーポリシー - AIメール作成ツール | Made for X',
    description:
      'Made for X AIメール作成ツールのプライバシーポリシー。入力されたメール内容の取り扱い、データの保存方針について説明します。',
    type: 'website',
    url: 'https://madeforx.com/mail-generator/privacy',
  },
};

export default function PrivacyPolicyPage() {
  const showUpdateNotification = shouldShowUpdateNotification();
  const formattedUpdateDate = getFormattedUpdateDate();

  const h2 = 'mb-3 flex items-baseline gap-3 text-lg font-bold text-ink sm:text-xl';
  const num =
    'tnum inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-control bg-ink px-1.5 text-base font-bold text-panel';

  return (
    <>
      <PageSign icon={<ShieldCheck />} title="プライバシーポリシー" titleEn="Privacy Policy">
        <MailModeTabs active={null} />
      </PageSign>

      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <article className="max-w-[42em]">
          {/* Update notification banner - only show within 60 days */}
          {showUpdateNotification && (
            <div className="mb-8 flex items-start gap-3 rounded-panel border border-rule bg-panel p-4">
              <span className="picto h-8 w-8" aria-hidden="true">
                <Info className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-ink">プライバシーポリシーを更新しました</h3>
                <div className="mt-1 text-sm text-ink-2">
                  <p>
                    新機能「ビジネスチャット作成
                    AI」の追加に伴い、プライバシーポリシーを更新いたしました。（
                    {formattedUpdateDate}）
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="text-base leading-[1.9] text-ink-2">
            <p className="mb-10 text-ink">
              当サイトは、利用者のプライバシーを尊重し、個人情報の保護に努めています。このプライバシーポリシーでは、当サイトのサービス「日本語メール作成
              AI」、「日本語メール返信 AI」、および「ビジネスチャット作成
              AI」における情報の取り扱いについて説明します。
            </p>

            <div className="space-y-10">
              <section>
                <h2 className={h2}>
                  <span className={num}>1.</span> 使用する情報
                </h2>
                <div className="space-y-2">
                  <p className="font-semibold text-ink">メール作成機能：</p>
                  <ul className="ml-5 list-disc space-y-1 marker:text-ink-3">
                    <li>宛先</li>
                    <li>署名</li>
                    <li>要件</li>
                  </ul>
                  <p className="mt-3 font-semibold text-ink">メール返信機能：</p>
                  <ul className="ml-5 list-disc space-y-1 marker:text-ink-3">
                    <li>受信したメール</li>
                    <li>返信要件</li>
                  </ul>
                  <p className="mt-3 font-semibold text-ink">チャット作成機能：</p>
                  <ul className="ml-5 list-disc space-y-1 marker:text-ink-3">
                    <li>要件</li>
                    <li>言語設定</li>
                    <li>絵文字オプション設定</li>
                  </ul>
                </div>
              </section>

              <section>
                <h2 className={h2}>
                  <span className={num}>2.</span> 情報の利用目的
                </h2>
                <p>当サービスは、利用者が入力した情報を元に、以下の機能を提供します：</p>
                <ul className="ml-5 mt-2 list-disc space-y-1 marker:text-ink-3">
                  <li>メール作成機能：宛先、署名、要件を元にしたビジネスメールの作成</li>
                  <li>メール返信機能：受信したメールと返信要件を元にした返信メールの作成</li>
                  <li>
                    チャット作成機能：要件を元にしたSlack、Teams等のビジネスチャットメッセージの作成
                  </li>
                </ul>
              </section>

              <section>
                <h2 className={h2}>
                  <span className={num}>3.</span> 情報の保存
                </h2>
                <p>
                  入力された情報（宛先、署名、要件、受信したメール、返信要件、言語設定、絵文字オプション等）は、サービス提供の目的のみに使用され、それらの情報は保存されません。httpリクエストに関する情報や、IPアドレス、アクセス時間などのネットワーク情報は、データ分析のために保存・使用される場合があります。
                </p>
              </section>

              <section>
                <h2 className={h2}>
                  <span className={num}>4.</span> 個人を特定する情報を提供しない
                </h2>
                <p>
                  法的要請など、法律に基づく場合を除き、利用者の個人を特定する情報を第三者に提供することはありません。
                </p>
              </section>

              <section>
                <h2 className={h2}>
                  <span className={num}>5.</span> プライバシーポリシーの変更
                </h2>
                <p>
                  このプライバシーポリシーは、今後変更する可能性があります。変更された場合、当サイト上でのお知らせや、変更内容の公表を行います。
                </p>
              </section>
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-6">
              <Link href="/mail-generator" className="btn-quiet">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                メール作成に戻る
              </Link>
              <div className="tnum text-sm text-ink-3">最終更新日: {formattedUpdateDate}</div>
            </div>
          </div>
        </article>
      </div>
    </>
  );
}
