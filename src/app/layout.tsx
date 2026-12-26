import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import GoogleAnalytics from '../components/GoogleAnalytics';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { OrganizationStructuredData, WebSiteStructuredData } from '@/components/StructuredData';
import { HeaderNav } from '@/components/Header';
import SiteFooter from '@/components/SiteFooter';

// Signika was drawn for wayfinding and signage; Latin and numerals only.
// Japanese falls through to the system gothic (see tailwind.config.ts).
const signika = localFont({
  src: './fonts/Signika-Latin-Variable.woff2',
  variable: '--font-signika',
  weight: '300 700',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0B0B0B',
  colorScheme: 'light dark',
};

export const metadata: Metadata = {
  title: {
    default: 'Made for X - 日本の生活とビジネスを支える無料ツール集',
    template: '%s | Made for X',
  },
  description:
    'AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成。日本での生活と仕事を効率化する無料ツールを提供します。',
  keywords: [
    'Made for X',
    '便利ツール',
    'AIメール作成',
    'メルカリ配送料計算',
    '韓国ビザ申請書',
    '名刺作成',
    'ビジネス効率化',
    '日本語ツール',
  ],
  authors: [{ name: 'Made for X', url: 'https://madeforx.com' }],
  creator: 'Made for X',
  publisher: 'Made for X',
  applicationName: 'Made for X',
  category: 'productivity',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://madeforx.com'),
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
      'AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成。日本での生活と仕事を効率化する無料ツールを提供します。',
    url: 'https://madeforx.com',
    siteName: 'Made for X',
    locale: 'ja_JP',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Made for X - 日本の生活とビジネスを支える無料ツール集',
    description: 'AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成などの無料ツール。',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className={signika.variable}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="on-sign sr-only z-50 rounded-control px-4 py-3 font-semibold focus:not-sr-only focus:absolute focus:left-3 focus:top-3"
        >
          本文へスキップ
        </a>
        <HeaderNav />

        <main id="main" className="flex flex-grow flex-col">
          {children}
        </main>

        <SiteFooter />

        <OrganizationStructuredData
          name="Made for X"
          url="https://madeforx.com"
          description="AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成など、日本での生活と仕事を効率化する無料ツールを提供します。"
          logo="https://madeforx.com/logo.svg"
        />
        <WebSiteStructuredData
          name="Made for X"
          url="https://madeforx.com"
          description="AIメール作成、メルカリ配送料計算、韓国ビザ申請書入力、名刺作成など、日本での生活と仕事を効率化する無料ツールを提供します。"
          publisher={{ name: 'Made for X', url: 'https://madeforx.com' }}
        />

        {/* Google Analytics */}
        <GoogleAnalytics />

        {/* Vercel Analytics & Speed Insights */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
