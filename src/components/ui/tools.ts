/**
 * The site's tools, in one place for the header, footer, home and 404.
 * Icons are resolved in the components (lucide) so this stays data only.
 */
export interface ToolEntry {
  href: string;
  /** short label for navigation */
  nav: string;
  name: string;
  nameEn: string;
  /** one line: what you get */
  does: string;
  icon: 'mail' | 'visa' | 'shipping';
  extras?: { href: string; label: string }[];
  /**
   * false: links to this tool never prefetch (Next Link prefetch={false}).
   * Used for the visa tool, whose bundle carries pdf-lib and fontkit.
   */
  prefetch?: false;
}

export const TOOLS: ToolEntry[] = [
  {
    href: '/mail-generator',
    nav: 'メール作成',
    name: '日本語メール作成 AI',
    nameEn: 'Japanese Email Writer',
    does: '用件を書くだけで、丁寧なビジネスメールが完成します。',
    icon: 'mail',
    extras: [
      { href: '/mail-generator/reply', label: '返信を作成' },
      { href: '/mail-generator/chat', label: 'チャットを作成' },
    ],
  },
  {
    href: '/korea-visa',
    nav: '韓国ビザ',
    name: '韓国ビザ申請書 入力ツール',
    nameEn: 'Korea Visa Application Filler',
    does: '公式PDFにブラウザだけで記入して、そのままダウンロード。',
    icon: 'visa',
    prefetch: false,
  },
  {
    href: '/shipping-calculator',
    nav: 'メルカリ送料',
    name: 'メルカリ配送料金計算器',
    nameEn: 'Mercari Shipping Calculator',
    does: '3辺の長さを入れると、使える配送方法と送料がすぐにわかります。',
    icon: 'shipping',
  },
];
