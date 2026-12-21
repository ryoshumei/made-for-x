import Link from 'next/link';
import { FaEnvelope, FaCalculator, FaPassport } from 'react-icons/fa';

interface NavItem {
  title: string;
  subtitle: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  accent: {
    iconColor: string;
    iconBg: string;
    border: string;
  };
}

const NAV_ITEMS: NavItem[] = [
  {
    title: '日本語メール作成 AI',
    subtitle: 'Japanese Email Generator',
    description: 'AIがビジネスメールを瞬時に下書き',
    icon: <FaEnvelope size={28} />,
    href: '/mail-generator',
    accent: {
      iconColor: 'text-purple-600',
      iconBg: 'bg-purple-50 group-hover:bg-purple-100',
      border: 'hover:border-purple-200',
    },
  },
  {
    title: 'メルカリ配送料計算器',
    subtitle: 'Mercari Shipping Calculator',
    description: 'サイズと重量から最安の配送方法を判定',
    icon: <FaCalculator size={28} />,
    href: '/shipping-calculator',
    accent: {
      iconColor: 'text-orange-600',
      iconBg: 'bg-orange-50 group-hover:bg-orange-100',
      border: 'hover:border-orange-200',
    },
  },
  {
    title: '韓国ビザ申請書 入力ツール',
    subtitle: 'Korea Visa Application Filler',
    description: '公式PDFにブラウザだけで記入・ダウンロード',
    icon: <FaPassport size={28} />,
    href: '/korea-visa',
    accent: {
      iconColor: 'text-sky-600',
      iconBg: 'bg-sky-50 group-hover:bg-sky-100',
      border: 'hover:border-sky-200',
    },
  },
];

export default function NavigationGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 max-w-5xl mx-auto w-full">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`group bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all duration-200 ${item.accent.border}`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`shrink-0 w-12 h-12 rounded-lg flex items-center justify-center transition-colors ${item.accent.iconBg} ${item.accent.iconColor}`}
            >
              {item.icon}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-gray-900 text-base leading-snug mb-0.5">
                {item.title}
              </h2>
              <p className="text-xs text-gray-400 mb-2">{item.subtitle}</p>
              <p className="text-sm text-gray-600 leading-relaxed">{item.description}</p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
