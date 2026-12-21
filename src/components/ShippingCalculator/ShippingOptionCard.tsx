import React from 'react';
import { Clock, Ruler, Weight } from 'lucide-react';
import { ShippingOption } from './types';
import PriceBreakdown from './PriceBreakdown';
import PackagingInfo from './PackagingInfo';

interface ShippingOptionCardProps {
  option: ShippingOption;
  isRecommended?: boolean;
}

export default function ShippingOptionCard({
  option,
  isRecommended = false,
}: ShippingOptionCardProps) {
  const hasMax =
    option.maxLengthCm || option.maxWidthCm || option.maxHeightCm || option.maxThicknessCm;
  const hasMin = option.minLengthCm || option.minWidthCm;

  return (
    <li className={`flex gap-4 px-4 py-4 ${isRecommended ? 'bg-sign/10' : ''}`}>
      {/* The yellow tint lowers contrast, so secondary text steps up to ink-2 there. */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-base font-bold leading-snug text-ink">{option.optionName}</h4>
          {isRecommended && (
            <span className="rounded-[3px] bg-sign px-1.5 py-0.5 text-xs font-bold leading-none text-sign-ink">
              最安
            </span>
          )}
        </div>
        <p className={`text-sm ${isRecommended ? 'text-ink-2' : 'text-ink-3'}`}>
          {option.serviceName}
        </p>

        <ul className="mt-2 flex flex-col gap-1 text-sm text-ink-2">
          {option.deliveryInfo && (
            <li className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
              {option.deliveryInfo}
            </li>
          )}
          {option.maxWeightKg && (
            <li className="flex items-center gap-2">
              <Weight className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
              最大重量: {option.maxWeightKg}kg
            </li>
          )}
          {(option.maxSizeCm || hasMax || hasMin) && (
            <li className="flex items-start gap-2">
              <Ruler className="mt-1 h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
              <span className="tnum">
                {option.maxSizeCm && (
                  <span className="block">3辺合計: 最大{option.maxSizeCm}cm</span>
                )}
                {hasMax && (
                  <span className="block">
                    最大寸法:
                    {option.maxLengthCm && ` ${option.maxLengthCm}cm`}
                    {option.maxWidthCm && ` × ${option.maxWidthCm}cm`}
                    {option.maxHeightCm && ` × ${option.maxHeightCm}cm`}
                    {option.maxThicknessCm &&
                      !option.maxHeightCm &&
                      ` (厚さ${option.maxThicknessCm}cm)`}
                  </span>
                )}
                {hasMin && (
                  <span className="block">
                    最小寸法:
                    {option.minLengthCm && ` ${option.minLengthCm}cm`}
                    {option.minWidthCm && ` × ${option.minWidthCm}cm`}
                  </span>
                )}
              </span>
            </li>
          )}
        </ul>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <PackagingInfo
            requiresSpecialPackaging={option.requiresSpecialPackaging}
            packagingName={option.packagingName}
            packagingDetails={option.packagingDetails}
            compact
          />
          {/* Size Tier Badge for tiered options */}
          {option.priceType === 'tiered' && option.sizeTierName && (
            <span className="rounded-[3px] border border-rule px-2 py-0.5 text-xs text-ink-2">
              {option.sizeTierName}
            </span>
          )}
        </div>
      </div>

      <PriceBreakdown
        totalPrice={option.totalPrice}
        basePrice={option.basePrice}
        packagingPrice={option.packagingPrice}
        packagingName={option.packagingName}
        compact
        onTint={isRecommended}
      />
    </li>
  );
}
