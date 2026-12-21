import { Mail } from 'lucide-react';
import MailGeneratorForm from './components/MailGeneratorForm';
import MailModeTabs from './components/MailModeTabs';
import PageSign from '@/components/ui/PageSign';
import {
  ServiceStructuredData,
  BreadcrumbStructuredData,
  FAQStructuredData,
} from '@/components/StructuredData';
import FAQSection from '@/components/FAQSection';

export const metadata = {
  title: 'AIメール作成ツール - ビジネス日本語メール自動生成',
  description:
    'AIがビジネスメールを自動作成。要件を入力するだけで、丁寧で適切な日本語ビジネスメールが完成。日本語・英語・中国語に対応。返信メール、チャットメッセージ、お詫び、お礼、会議依頼など、様々なシーンで活用できます。',
  keywords: [
    'AI',
    'メール作成',
    'ビジネスメール',
    '自動生成',
    '日本語メール',
    'OpenAI',
    'GPT',
    'メール自動化',
    'ビジネスツール',
    '返信メール',
    'お詫びメール',
    'お礼メール',
    '会議依頼',
    'チャット',
  ],
  alternates: {
    canonical: '/mail-generator',
    languages: {
      'ja-JP': '/mail-generator',
      'x-default': '/mail-generator',
    },
  },
  openGraph: {
    title: 'AIメール作成ツール - ビジネス日本語メール自動生成',
    description:
      'AIがビジネスメールを自動作成。要件を入力するだけで、丁寧で適切な日本語ビジネスメールが完成。日本語・英語・中国語に対応。',
    type: 'website',
    url: 'https://madeforx.com/mail-generator',
  },
  twitter: {
    title: 'AIメール作成ツール - ビジネス日本語メール自動生成',
    description:
      'AIがビジネスメールを自動作成。要件を入力するだけで、丁寧で適切な日本語ビジネスメールが完成。',
    card: 'summary_large_image',
  },
};

const FAQ_ITEMS = [
  {
    question: 'AIメール作成ツールはどのように使いますか？',
    answer:
      '要件欄に書きたい内容を日本語で入力し、「作成」ボタンを押すだけで、AIが適切なビジネスメールを自動生成します。宛先や署名はオプションです。',
  },
  {
    question: 'どのような種類のメールを作成できますか？',
    answer:
      '会議依頼、お礼、お詫び、問い合わせ、報告など、様々なビジネスシーンに対応。クイックタグから選ぶこともできます。さらに返信メール作成、チャットメッセージ作成にも対応しています。',
  },
  {
    question: '対応言語は何ですか？',
    answer:
      '日本語、English（英語）、简体中文（簡体字中国語）、繁體中文（繁体字中国語）の4言語に対応しています。',
  },
  {
    question: '料金はかかりますか？',
    answer: '完全無料でご利用いただけます。会員登録も不要で、すぐに使い始められます。',
  },
  {
    question: '入力した内容は保存されますか？',
    answer: 'メールの内容はサーバーに保存されません。プライバシーポリシーをご確認ください。',
  },
];

export default function MailGeneratorPage() {
  return (
    <>
      <ServiceStructuredData
        name="AI メール作成ツール"
        description="AIが自動でビジネスメールを作成します。件名、内容、相手の情報を入力するだけで、丁寧で適切な日本語メールが完成。効率的なビジネスコミュニケーションをサポートします。"
        url="https://madeforx.com/mail-generator"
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
        ]}
      />
      <FAQStructuredData items={FAQ_ITEMS} id="mail-generator-faq" />
      <PageSign
        icon={<Mail />}
        title="日本語メール作成 AI"
        titleEn="Japanese Email Writer"
        lead="用件を書くだけで、丁寧なビジネスメールが完成します。日本語・英語・中国語に対応。"
      >
        <MailModeTabs active="email" />
      </PageSign>
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 sm:py-12">
        <MailGeneratorForm />
      </div>
      <FAQSection items={FAQ_ITEMS} />
    </>
  );
}
