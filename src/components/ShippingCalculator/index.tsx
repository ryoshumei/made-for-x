'use client';

import React from 'react';
import { RotateCcw } from 'lucide-react';
import { useShippingCalculator } from './hooks/useShippingCalculator';
import DimensionInput from './DimensionInput';
import ShippingResults from './ShippingResults';
import FeedbackButton from './FeedbackButton';
import Step, { type StepState } from '@/components/ui/Step';

export default function ShippingCalculator() {
  const { dimensions, result, loading, error, validationErrors, updateDimensions, reset } =
    useShippingCalculator();

  const handleDimensionChange = (dimension: keyof typeof dimensions, value: number) => {
    updateDimensions({ [dimension]: value });
  };

  const hasAnyInput = dimensions.length > 0 || dimensions.width > 0 || dimensions.height > 0;
  const hasAllInput = dimensions.length > 0 && dimensions.width > 0 && dimensions.height > 0;
  const hasOptions = !!result && result.groups.length > 0;
  // Before all three sizes are in, "missing" is not an error: only show the
  // over-200cm rule; the rest appear once the visitor has entered every side.
  const tooLong = [dimensions.length, dimensions.width, dimensions.height].some((v) => v > 200);
  const visibleErrors = hasAllInput
    ? validationErrors
    : tooLong
      ? validationErrors.filter((e) => e.includes('200cm'))
      : [];

  const step1: StepState = hasAllInput && validationErrors.length === 0 ? 'done' : 'current';
  const step2: StepState = hasOptions || loading ? 'current' : 'todo';

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="min-w-0">
          <Step n={1} state={step1} title="3辺の長さを入力" id="step-size">
            <DimensionInput
              dimensions={dimensions}
              onDimensionChange={handleDimensionChange}
              validationErrors={visibleErrors}
            />

            {hasAnyInput && (
              <button
                type="button"
                onClick={reset}
                className="btn-quiet mt-4 min-h-[44px] px-4 text-[0.9375rem]"
                disabled={loading}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                リセット
              </button>
            )}

            <p className="hint mt-6 border-t border-rule pt-4">
              この計算機は寸法のみで配送料金を算出します。実際の配送可否は商品の重量制限もご確認ください。
              専用包装が必要な配送方法は、別途包装材の購入が必要です。
            </p>
          </Step>
        </div>

        <div className="min-w-0">
          <Step n={2} state={step2} title="送料を比べて選ぶ" id="step-results">
            <ShippingResults result={result} loading={loading} error={error} />
          </Step>
        </div>
      </div>

      {/* Feedback Button */}
      <FeedbackButton userDimensions={dimensions} calculationResult={result} />
    </div>
  );
}
