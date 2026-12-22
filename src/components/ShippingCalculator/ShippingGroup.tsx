import React from 'react';
import { Mail, Package2 } from 'lucide-react';
import { ShippingGroup as ShippingGroupType } from './types';
import ShippingOptionCard from './ShippingOptionCard';

interface ShippingGroupProps {
  group: ShippingGroupType;
}

const CARRIER: Record<string, string> = {
  らくらくメルカリ便: 'ヤマト運輸',
  ゆうゆうメルカリ便: '日本郵政',
};

export default function ShippingGroup({ group }: ShippingGroupProps) {
  const Icon = group.categoryName === 'ゆうゆうメルカリ便' ? Mail : Package2;
  const carrier = CARRIER[group.categoryName] ?? '';

  return (
    <section className="overflow-hidden rounded-panel border border-rule bg-panel">
      {/* Group Header */}
      <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
        <span className="picto h-9 w-9" aria-hidden="true">
          <Icon className="h-[1.15rem] w-[1.15rem]" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-snug text-ink">{group.categoryName}</h3>
          {carrier && <p className="text-xs text-ink-3">{carrier}</p>}
        </div>
        <span className="tnum shrink-0 text-sm text-ink-3">安い順に{group.options.length}件</span>
      </div>

      {/* Options */}
      <ul className="divide-y divide-rule">
        {group.options.map((option, index) => (
          <ShippingOptionCard
            key={option.id}
            option={option}
            isRecommended={index === 0} // First option is recommended (cheapest)
          />
        ))}
      </ul>
    </section>
  );
}
