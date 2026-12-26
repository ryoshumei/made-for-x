import HomePage from '@/components/Home/HomePage';
import FeedbackButton from '@/components/Home/FeedbackButton';
import { FAQStructuredData } from '@/components/StructuredData';
import FAQSection from '@/components/FAQSection';

export const metadata = {
  title: 'Made for X - 日本の生活とビジネスを支える無料ツール集',
  description:
    'AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成など、日本での生活と仕事を効率化する無料ツールを提供する総合プラットフォーム。',
  keywords: [
    'Made for X',
    'AIツール',
    'ビジネス効率化',
    'AIメール作成',
    'メルカリ配送料計算',
    '韓国ビザ申請書',
    '名刺作成',
    '便利ツール',
    '自動化',
    '無料ツール',
  ],
  alternates: {
    canonical: '/',
    languages: {
      'ja-JP': '/',
      'x-default': '/',
    },
  },
  openGraph: {
    title: 'Made for X - 日本の生活とビジネスを支える無料ツール集',
    description:
      'AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成など、日本での生活と仕事を効率化する無料ツール。',
    type: 'website',
    url: 'https://madeforx.com',
  },
  twitter: {
    title: 'Made for X - 日本の生活とビジネスを支える無料ツール集',
    description: 'AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成などの無料ツール。',
    card: 'summary_large_image',
  },
};

const FAQ_ITEMS = [
  {
    question: 'Made for Xとは何ですか？',
    answer:
      'Made for Xは、日本での生活とビジネスを効率化する無料Webツール集です。AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力ツール、名刺作成ツールなど、日常で役立つツールを提供しています。',
  },
  {
    question: 'どのようなツールが利用できますか？',
    answer:
      '4つの主要ツールを提供：(1) AIメール作成ツール（返信メール・ビジネスチャットの作成にも対応）、(2) メルカリ配送料計算器、(3) 韓国ビザ申請書入力ツール、(4) 名刺作成ツール（英語のうら面と入稿用PDFにも対応）。',
  },
  {
    question: '利用は無料ですか？',
    answer:
      'はい、全てのツールを完全無料でご利用いただけます。会員登録やログインも不要で、ブラウザからすぐにアクセスできます。',
  },
  {
    question: 'スマホからも使えますか？',
    answer:
      'はい、スマートフォン、タブレット、PCのいずれのデバイスからも利用可能です。レスポンシブデザインで快適にご利用いただけます。',
  },
];

export default function Home() {
  return (
    <>
      <FAQStructuredData items={FAQ_ITEMS} id="home-faq" />
      <HomePage />
      <FAQSection items={FAQ_ITEMS} />
      <FeedbackButton />
    </>
  );
}
