import React from 'react';

interface PriceBreakdownProps {
  totalPrice: number;
  basePrice?: number;
  packagingPrice?: number;
  packagingName?: string;
  compact?: boolean;
}

export default function PriceBreakdown({
  totalPrice,
  basePrice,
  packagingPrice,
  packagingName,
  compact = false,
}: PriceBreakdownProps) {
  // Boolean, so a zero packaging price never renders a stray "0".
  const hasBreakdown = !!(basePrice && packagingPrice && packagingPrice > 0);

  if (compact) {
    return (
      <div className="shrink-0 text-right">
        <div className="tnum text-2xl font-bold leading-none tracking-tight text-ink">
          <span className="mr-0.5 text-sm">¥</span>
          {totalPrice.toLocaleString()}
        </div>
        {hasBreakdown && (
          <div className="tnum mt-1 text-xs text-ink-3">
            ¥{basePrice!.toLocaleString()} + ¥{packagingPrice!.toLocaleString()}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-lg font-semibold text-ink">総額</span>
        <span className="tnum text-xl font-bold text-ink">¥{totalPrice.toLocaleString()}</span>
      </div>

      {hasBreakdown && (
        <div className="space-y-1 border-t border-rule pt-2">
          <div className="flex justify-between text-sm">
            <span className="text-ink-2">基本料金</span>
            <span className="tnum text-ink">¥{basePrice!.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-ink-2">{packagingName || '包装費用'}</span>
            <span className="tnum text-ink">¥{packagingPrice!.toLocaleString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}
