import React from 'react';
import { TriangleAlert } from 'lucide-react';

interface WeightWarningProps {
  warnings: string[];
}

export default function WeightWarning({ warnings }: WeightWarningProps) {
  if (!warnings || warnings.length === 0) {
    return null;
  }

  return (
    <div className="flex items-start gap-3 rounded-panel bg-warn-bg p-4 text-warn">
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div>
        <h3 className="text-sm font-bold">重量制限にご注意ください</h3>
        <p className="mt-1 text-sm">
          表示された配送オプションには重量制限があります。商品の重量が制限を超える場合は、該当する配送方法をご利用いただけません。
        </p>
        <p className="mt-1.5 text-xs">
          各配送方法の重量制限は、個別のオプションカードでご確認ください。
        </p>
      </div>
    </div>
  );
}
