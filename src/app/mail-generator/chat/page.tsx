import { MessageSquareText } from 'lucide-react';
import MailGeneratorForm from '../components/MailGeneratorForm';
import MailModeTabs from '../components/MailModeTabs';
import PageSign from '@/components/ui/PageSign';
import { ServiceStructuredData, BreadcrumbStructuredData } from '@/components/StructuredData';

export const metadata = {
  title: 'AIチャット形式メール作成 - 対話型ビジネスメール生成 | Made for X',
  description:
    'AIとの対話でビジネスメールを作成。チャット形式で自然な会話をしながら、適切なメール文章を自動生成します。複雑な要件も対話で簡単に伝えられます。',
  keywords: [
    'AIチャット',
    'メール作成',
    '対話型AI',
    'チャットボット',
    'ビジネスメール',
    '会話形式',
    'インタラクティブ',
    'AI対話',
  ],
  alternates: {
    canonical: '/mail-generator/chat',
    languages: {
      'ja-JP': '/mail-generator/chat',
      'x-default': '/mail-generator/chat',
    },
  },
  openGraph: {
    title: 'AIチャット形式メール作成 - 対話型ビジネスメール生成',
    description:
      'AIとの対話でビジネスメールを作成。チャット形式で自然な会話をしながら、適切なメール文章を自動生成します。',
    type: 'website',
    url: 'https://madeforx.com/mail-generator/chat',
  },
  twitter: {
    title: 'AIチャット形式メール作成 - 対話型ビジネスメール生成',
    description:
      'AIとの対話でビジネスメールを作成。チャット形式で自然な会話をしながら、適切なメール文章を自動生成します。',
    card: 'summary_large_image',
  },
};

export default function ChatGeneratorPage() {
  return (
    <>
      <ServiceStructuredData
        name="AIチャット形式メール作成ツール"
        description="AIとの対話でビジネスメールを作成。チャット形式で自然な会話をしながら、適切なメール文章を自動生成します。複雑な要件も対話で簡単に伝えられます。"
        url="https://madeforx.com/mail-generator/chat"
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
          { name: 'AIチャット形式メール作成', url: 'https://madeforx.com/mail-generator/chat' },
        ]}
      />
      <PageSign
        icon={<MessageSquareText />}
        title="ビジネスチャット作成 AI"
        titleEn="Business Chat Writer for Slack and Teams"
        lead="Slack・Teams向けのメッセージを、ちょうどいい丁寧さで作ります。"
      >
        <MailModeTabs active="chat" />
      </PageSign>
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 sm:py-12">
        <MailGeneratorForm mode="chat" />
      </div>
    </>
  );
}
