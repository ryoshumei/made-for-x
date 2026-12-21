import React from 'react';
import { ChevronDown, CircleAlert } from 'lucide-react';
import { ShippingDimensions } from './types';

interface DimensionInputProps {
  dimensions: ShippingDimensions;
  onDimensionChange: (dimension: keyof ShippingDimensions, value: number) => void;
  validationErrors: string[];
  disabled?: boolean;
}

const FIELDS: { key: keyof ShippingDimensions; label: string; placeholder: string }[] = [
  { key: 'length', label: '長さ', placeholder: '25.0' },
  { key: 'width', label: '幅', placeholder: '18.0' },
  { key: 'height', label: '高さ', placeholder: '2.5' },
];

export default function DimensionInput({
  dimensions,
  onDimensionChange,
  validationErrors,
  disabled = false,
}: DimensionInputProps) {
  const handleInputChange = (dimension: keyof ShippingDimensions, value: string) => {
    const numValue = value === '' ? 0 : parseFloat(value);
    if (!isNaN(numValue)) {
      onDimensionChange(dimension, numValue);
    }
  };

  const hasErrors = validationErrors.length > 0;

  return (
    <div>
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {FIELDS.map(({ key, label, placeholder }) => (
          <div key={key}>
            <label htmlFor={key} className="label">
              {label}
            </label>
            <div className="relative">
              <input
                id={key}
                type="number"
                inputMode="decimal"
                min="0"
                max="200"
                step="0.1"
                value={dimensions[key] === 0 ? '' : dimensions[key]}
                onChange={(e) => handleInputChange(key, e.target.value)}
                className="field tnum h-14 pr-10 text-xl font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                placeholder={placeholder}
                disabled={disabled}
                aria-invalid={hasErrors ? true : undefined}
                aria-describedby={hasErrors ? 'dimension-errors' : 'dimension-hint'}
              />
              <span
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-semibold text-ink-3"
                aria-hidden="true"
              >
                cm
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Validation Errors */}
      {hasErrors && (
        <div
          id="dimension-errors"
          role="alert"
          className="mt-3 flex items-start gap-2.5 rounded-control bg-danger-bg px-3.5 py-3 text-sm text-danger"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <ul className="space-y-1 font-medium">
            {validationErrors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <p id="dimension-hint" className="hint mt-3">
        小数も入力できます（例: 2.5cm）。どの順番で入力しても、自動で判定します。
      </p>

      <details className="group mt-3 rounded-control border border-rule bg-panel">
        <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 text-[0.9375rem] font-semibold text-ink [&::-webkit-details-marker]:hidden">
          寸法の測り方
          <ChevronDown
            className="h-5 w-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="space-y-2 border-t border-rule px-4 pb-4 pt-3 text-sm leading-relaxed text-ink-2">
          <p>
            <strong className="text-ink">通常の配送方法：</strong>
            商品を梱包した状態での外寸を測定してください。
          </p>
          <p>
            <strong className="text-ink">専用BOX・封筒が必要な配送方法：</strong>
            商品の実寸（内寸基準）で判定されます。宅急便コンパクト、ゆうパケットプラス、ゆうパケットポストmini等の専用包装が必要な配送方法では、専用包装の内寸に収まるかで配送可否が決まります。
          </p>
          <p>
            一部の配送方法では、専用の箱や封筒、シールの購入が必要です（コンビニや郵便局で購入できます）。表示料金は税込みで、包装材の費用も含まれています。
          </p>
        </div>
      </details>
    </div>
  );
}
