import React from 'react';
import { CircleAlert, PackageSearch, Ruler, TriangleAlert } from 'lucide-react';
import { ShippingOption, ShippingResult } from './types';
import ShippingGroup from './ShippingGroup';
import WeightWarning from './WeightWarning';

interface ShippingResultsProps {
  result: ShippingResult | null;
  loading: boolean;
  error: string | null;
}

function cheapestOf(result: ShippingResult): ShippingOption | null {
  let best: ShippingOption | null = null;
  for (const group of result.groups) {
    for (const option of group.options) {
      if (!best || option.totalPrice < best.totalPrice) best = option;
    }
  }
  return best;
}

export default function ShippingResults({ result, loading, error }: ShippingResultsProps) {
  // Loading state
  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-label="配送オプションを計算中...">
        <div className="h-24 animate-pulse rounded-panel bg-sign/40" />
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex items-center gap-4 rounded-panel border border-rule bg-panel p-4"
          >
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 animate-pulse rounded bg-panel-2" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-panel-2" />
            </div>
            <div className="h-7 w-16 animate-pulse rounded bg-panel-2" />
          </div>
        ))}
        <span className="sr-only">配送オプションを計算中...</span>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 rounded-panel bg-danger-bg p-5 text-danger"
      >
        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <h3 className="font-bold">エラーが発生しました</h3>
          <p className="mt-1 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  // No result yet (initial state)
  if (!result) {
    return (
      <div className="rounded-panel border border-dashed border-ink-3/50 p-6 sm:p-8">
        <span className="picto h-12 w-12" aria-hidden="true">
          <Ruler className="h-6 w-6" />
        </span>
        <p className="mt-4 text-base font-semibold text-ink">
          商品の寸法を入力すると、利用可能な配送オプションが表示されます
        </p>
        <p className="hint mt-1.5">
          らくらくメルカリ便（ヤマト運輸）とゆうゆうメルカリ便（日本郵便）の配送方法を、安い順に比べられます。
        </p>
      </div>
    );
  }

  // Invalid reasons (no options available)
  if (result.invalidReasons && result.invalidReasons.length > 0) {
    return (
      <div role="alert" className="rounded-panel bg-warn-bg p-5 text-warn">
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="font-bold">配送オプションが見つかりません</h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
              {result.invalidReasons.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm">
              寸法を確認して再度お試しください。また、一部の大型商品は配送に対応していない場合があります。
            </p>
          </div>
        </div>
      </div>
    );
  }

  // No groups available
  if (result.groups.length === 0) {
    return (
      <div className="flex items-start gap-3 rounded-panel border border-rule bg-panel p-5">
        <PackageSearch className="mt-0.5 h-5 w-5 shrink-0 text-ink-3" aria-hidden="true" />
        <div>
          <h3 className="font-bold text-ink">配送オプションが見つかりません</h3>
          <p className="mt-1 text-sm text-ink-2">
            入力された寸法に対応する配送サービスがありません。寸法を確認して再度お試しください。
          </p>
        </div>
      </div>
    );
  }

  const cheapest = cheapestOf(result);

  return (
    <div className="space-y-5">
      {/* The answer first, at gate-number scale. */}
      {cheapest && (
        <div className="on-sign rounded-panel p-4 sm:p-5" aria-live="polite">
          <p className="text-sm font-semibold text-sign-ink-2">
            いちばん安い配送方法 <span className="tnum">（全{result.totalAvailable}件中）</span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div className="min-w-0">
              <h3 className="text-xl font-bold leading-snug sm:text-2xl">{cheapest.optionName}</h3>
              <p className="text-sm font-medium text-sign-ink-2">
                {cheapest.categoryName} · {cheapest.serviceName}
              </p>
            </div>
            <p className="tnum text-[2.75rem] font-bold leading-none tracking-tight sm:text-monument">
              <span className="mr-0.5 text-[0.55em] align-[0.35em]">¥</span>
              {cheapest.totalPrice.toLocaleString()}
              <span className="ml-1.5 text-sm font-semibold tracking-normal text-sign-ink-2">
                税込
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Weight Warnings */}
      {result.weightWarnings && result.weightWarnings.length > 0 && (
        <WeightWarning warnings={result.weightWarnings} />
      )}

      {/* Shipping Groups */}
      <div className="space-y-5">
        {result.groups.map((group, index) => (
          <ShippingGroup key={`${group.categoryName}-${index}`} group={group} />
        ))}
      </div>

      {/* Summary */}
      <div className="border-t border-rule pt-4">
        <h3 className="text-sm font-bold text-ink">配送オプション選択のヒント</h3>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-ink-2 marker:text-ink-3">
          <li>「最安」マークは、その便の中でいちばん安い方法です</li>
          <li>専用包装が必要な場合は、包装材の購入が別途必要です</li>
          <li>重量制限をご確認の上、商品の重量と照らし合わせてください</li>
          <li>配送時間は目安であり、地域により異なる場合があります</li>
        </ul>
      </div>
    </div>
  );
}
