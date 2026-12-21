import React from 'react';
import { Package } from 'lucide-react';

interface PackagingInfoProps {
  requiresSpecialPackaging: boolean;
  packagingName?: string;
  packagingDetails?: string;
  compact?: boolean;
}

export default function PackagingInfo({
  requiresSpecialPackaging,
  packagingName,
  packagingDetails,
  compact = false,
}: PackagingInfoProps) {
  if (!requiresSpecialPackaging) {
    return compact ? (
      <span className="rounded-[3px] bg-ok-bg px-2 py-0.5 text-xs font-medium text-ok">
        専用包装不要
      </span>
    ) : (
      <div className="flex items-center gap-2 text-ok">
        <Package className="h-4 w-4" aria-hidden="true" />
        <span className="text-sm">専用包装は不要です</span>
      </div>
    );
  }

  if (compact) {
    return (
      <span className="rounded-[3px] bg-warn-bg px-2 py-0.5 text-xs font-medium text-warn">
        {packagingName || '専用包装必要'}
      </span>
    );
  }

  return (
    <div className="rounded-control bg-warn-bg p-3">
      <div className="flex items-start gap-2">
        <Package className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
        <div>
          <h4 className="text-sm font-semibold text-warn">
            {packagingName || '専用包装が必要です'}
          </h4>
          {packagingDetails && <p className="mt-1 text-xs text-warn">{packagingDetails}</p>}
        </div>
      </div>
    </div>
  );
}
