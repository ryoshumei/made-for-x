import { IdCard } from 'lucide-react';
import BusinessCard from '@/components/BusinessCard';
import { EARLY } from '@/components/BusinessCard/early';
import {
  ServiceStructuredData,
  BreadcrumbStructuredData,
  FAQStructuredData,
} from '@/components/StructuredData';
import FAQSection from '@/components/FAQSection';
import PageSign from '@/components/ui/PageSign';

export const metadata = {
  title: '名刺作成 - メールの署名を貼るだけで入稿用PDFに（無料・登録不要）',
  description:
    'メールの署名を貼るだけで名刺ができる無料ツール。6つのかたちと色、英語のうら面、QRコードに対応し、塗り足し3mm・CMYK・文字アウトライン化ずみの入稿用PDFをダウンロードできます。会員登録不要、入力した文章は送信しません。',
  keywords: [
    '名刺作成',
    '名刺 作成 無料',
    '名刺 テンプレート',
    '名刺 デザイン',
    '名刺 PDF',
    '名刺 入稿',
    '名刺 両面',
    '名刺 英語',
    '名刺 QRコード',
    '入稿データ 作成',
    'メール 署名 名刺',
    'business card maker Japan',
    'Japanese business card',
    'meishi',
  ],
  alternates: {
    canonical: '/business-card',
    languages: {
      'ja-JP': '/business-card',
      'x-default': '/business-card',
    },
  },
  openGraph: {
    title: '名刺作成 - メールの署名を貼るだけで入稿用PDFに',
    description:
      '署名を貼ると、すぐに名刺になります。6つのかたち、英語のうら面、QRコード。入稿用PDFまで無料・登録不要。',
    type: 'website',
    url: 'https://madeforx.com/business-card',
  },
  twitter: {
    title: '名刺作成 - メールの署名を貼るだけで入稿用PDFに',
    description:
      '署名を貼ると、すぐに名刺になります。6つのかたち、英語のうら面、QRコード。入稿用PDFまで無料・登録不要。',
    card: 'summary_large_image',
  },
};

/** Each sentence stays in one piece, however narrow the sign is. */
const LEAD = [
  'メールの署名を貼るだけで名刺に。',
  '英語のうら面と入稿用PDFつき。',
  '入力した文章は送信しません。',
];

const FAQ_ITEMS = [
  {
    question: '名刺作成ツールの使い方は？',
    answer:
      'メールの署名をコピーして貼ると、会社名・部署・肩書き・名前・住所・電話・メールを読みとって名刺にします。かたちと色を選び、違っているところは名刺の文字を押して直したら、入稿用のPDFをダウンロードしてください。署名がないときは、名前や電話を1行ずつ書いても作れます。',
  },
  {
    question: '無料ですか？ 会員登録は必要ですか？',
    answer:
      '登録なしで、ダウンロードまで無料です。名刺にこのサイトの名前やロゴが入ることもありません。',
  },
  {
    question: '入力した名前や連絡先は、どこかに送信されますか？',
    answer:
      'いいえ。読みとりもPDFの作成もブラウザの中で行い、入力した文章は送信しません。名刺に使う書体（32文字以上のまとまりごと）と、住所を英語にするための一覧（郵便番号のはじめの3桁ごと）は、このサイトから読み込みます。どのまとまりを読み込んだかは、サーバーにわかります。入力した文章はタブの中にだけ残り、タブを閉じると消えます。',
  },
  {
    question: 'このPDFで印刷を注文できますか？',
    answer:
      '名刺のPDF入稿でよくある決まり（仕上がり91×55mm、塗り足し3mm、CMYK、文字のアウトライン化）に合わせて作ります。ただし、決まりは印刷するお店によって違います。注文する前に、お店の入稿の決まりと見比べてください。両面を1つのPDFにするか、おもてとうらを別々のファイルにするかも、お店に合わせて選べます。',
  },
  {
    question: '名刺のサイズは？ 縦書きの名刺も作れますか？',
    answer:
      '日本でよく使われる91×55mmです。「縦書き」のかたちを選ぶと、55×91mmの縦長になります。他のサイズは作れません。',
  },
  {
    question: '英語の名刺も作れますか？',
    answer:
      '名刺のうらが英語になります。よくある部署名や肩書き、日本郵便のデータにある住所、ふりがなのある名前は、自動で英語にします。自動のところには点線がつくので、確かめてから印刷してください。会社名は自動では英語にしません。署名にないときは、書き足してください。',
  },
  {
    question: 'QRコードには何が入りますか？',
    answer:
      'サイトのアドレスが入ります。サイトがないときは、名刺にのせた名前・電話・メールが入ります。',
  },
  {
    question: 'ロゴや写真を入れられますか？',
    answer: 'いまは入れられません。文字とQRコードで作る名刺です。',
  },
  {
    question: '家のプリンターで印刷できますか？',
    answer:
      'このPDFは、印刷するお店に渡すためのものです。1ページに名刺が1面ずつ入っていて、市販の名刺用紙に何枚も並べて印刷することはできません。',
  },
];

export default function BusinessCardPage() {
  return (
    <>
      <ServiceStructuredData
        name="名刺作成"
        description="メールの署名を貼るだけで名刺ができ、入稿用PDFをダウンロードできる無料ツール。"
        url="https://madeforx.com/business-card"
        applicationCategory="DesignApplication"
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
          { name: '名刺作成', url: 'https://madeforx.com/business-card' },
        ]}
      />
      <FAQStructuredData items={FAQ_ITEMS} id="business-card-faq" />
      <PageSign
        icon={<IdCard />}
        title="名刺作成"
        titleEn="Business Card Maker"
        lead={LEAD.map((sentence) => (
          <span key={sentence} className="inline-block">
            {sentence}
          </span>
        ))}
      />
      <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      <BusinessCard />
      <FAQSection items={FAQ_ITEMS} />
    </>
  );
}
