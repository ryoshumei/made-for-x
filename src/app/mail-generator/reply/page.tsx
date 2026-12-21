import { Reply } from 'lucide-react';
import ReplyForm from '../components/ReplyForm';
import MailModeTabs from '../components/MailModeTabs';
import PageSign from '@/components/ui/PageSign';
import { ServiceStructuredData, BreadcrumbStructuredData } from '@/components/StructuredData';

export const metadata = {
  title: 'AI返信メール作成 - 自動返信文章生成ツール | Made for X',
  description:
    '受信したメールに対する返信を自動生成。元のメール内容を分析し、適切な返信文章をAIが作成します。ビジネスメールの返信作業を効率化します。',
  keywords: [
    '返信メール',
    'メール返信',
    '自動返信',
    'AI返信',
    'ビジネス返信',
    'メール自動化',
    '返信文章',
    '返信作成',
  ],
  alternates: {
    canonical: '/mail-generator/reply',
    languages: {
      'ja-JP': '/mail-generator/reply',
      'x-default': '/mail-generator/reply',
    },
  },
  openGraph: {
    title: 'AI返信メール作成 - 自動返信文章生成ツール',
    description:
      '受信したメールに対する返信を自動生成。元のメール内容を分析し、適切な返信文章をAIが作成します。',
    type: 'website',
    url: 'https://madeforx.com/mail-generator/reply',
  },
  twitter: {
    title: 'AI返信メール作成 - 自動返信文章生成ツール',
    description:
      '受信したメールに対する返信を自動生成。元のメール内容を分析し、適切な返信文章をAIが作成します。',
    card: 'summary_large_image',
  },
};

export default function ReplyPage() {
  return (
    <>
      <ServiceStructuredData
        name="AI返信メール作成ツール"
        description="受信したメールに対する返信を自動生成。元のメール内容を分析し、適切な返信文章をAIが作成します。ビジネスメールの返信作業を効率化します。"
        url="https://madeforx.com/mail-generator/reply"
        applicationCategory="BusinessApplication"
        offers={{
          price: '0',
          priceCurrency: 'JPY',
        }}
        provider={{
          name: 'Made for X',
          url: 'https://madeforx.com',
        }}
      />
      <BreadcrumbStructuredData
        items={[
          { name: 'ホーム', url: 'https://madeforx.com' },
          { name: 'AI メール作成ツール', url: 'https://madeforx.com/mail-generator' },
          { name: 'AI返信メール作成', url: 'https://madeforx.com/mail-generator/reply' },
        ]}
      />
      <PageSign
        icon={<Reply />}
        title="日本語メール返信 AI"
        titleEn="Japanese Email Reply Writer"
        lead="受け取ったメールと返信の要点から、そのまま送れる返信文を作ります。"
      >
        <MailModeTabs active="reply" />
      </PageSign>
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 sm:py-12">
        <ReplyForm />
      </div>
    </>
  );
}
