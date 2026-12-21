'use client';

import type {
  DateField,
  DateValue,
  Field,
  FieldValue,
  OptionGroup,
  TableField,
} from '@/lib/korea-visa/template/schema';
import { useRef } from 'react';
import { TriangleAlert } from 'lucide-react';

// 16px on phones so iOS does not zoom into the field; denser from sm up.
const inputCls =
  'w-full rounded-control border border-control bg-panel px-3 py-2.5 text-base text-ink transition-colors duration-150 placeholder:text-ink-3 hover:border-ink-2 focus-visible:border-ink focus-visible:outline-offset-1 sm:py-2 sm:text-[0.9375rem]';

/** id of a field's visible label, used by groups (date parts, options, tables) */
export const labelId = (field: Field) => `l-${field.id}`;

/**
 * The visible label. With `htmlFor` it is a real <label> for a single input;
 * without it, it names a group of controls through aria-labelledby.
 */
export function FieldLabel({
  field,
  warned,
  htmlFor,
}: {
  field: Field;
  warned: boolean;
  htmlFor?: string;
}) {
  const Tag = htmlFor ? 'label' : 'p';
  return (
    <Tag
      id={labelId(field)}
      htmlFor={htmlFor}
      className="mb-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm leading-snug"
    >
      <span className="font-semibold text-ink">{field.label.ko}</span>
      <span className="text-xs text-ink-3">{field.label.en}</span>
      {field.label.ja && <span className="text-xs text-ink-3">{field.label.ja}</span>}
      {field.required && (
        <span className="font-bold text-danger">
          <span aria-hidden="true">*</span>
          <span className="sr-only">必須 / required</span>
        </span>
      )}
      {warned && (
        <span
          className="inline-flex items-center gap-1 self-center rounded-[3px] bg-warn-bg px-1.5 py-0.5 text-xs font-semibold text-warn"
          title="枠に収まらない可能性があります / May not fit the printed box"
        >
          <TriangleAlert className="h-3 w-3" aria-hidden="true" />
          枠超過 / Overflow
        </span>
      )}
    </Tag>
  );
}

export function TextInput({
  field,
  value,
  onChange,
  multiline,
}: {
  field: Field;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  if (multiline) {
    return (
      <textarea
        id={`f-${field.id}`}
        className={`${inputCls} min-h-20 resize-y`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <input
      id={`f-${field.id}`}
      className={inputCls}
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

const DATE_PART_NAMES = { yyyy: '年 / Year', mm: '月 / Month', dd: '日 / Day' } as const;

export function DateParts({
  field,
  value,
  onChange,
}: {
  field: DateField;
  value: DateValue;
  onChange: (v: DateValue) => void;
}) {
  const mmRef = useRef<HTMLInputElement>(null);
  const ddRef = useRef<HTMLInputElement>(null);
  const part = (
    key: 'yyyy' | 'mm' | 'dd',
    placeholder: string,
    w: string,
    next?: React.RefObject<HTMLInputElement | null>
  ) => (
    <input
      id={`f-${field.id}-${key}`}
      ref={key === 'mm' ? mmRef : key === 'dd' ? ddRef : undefined}
      className={`${inputCls} ${w} text-center tabular-nums`}
      type="text"
      inputMode="numeric"
      aria-label={DATE_PART_NAMES[key]}
      maxLength={key === 'yyyy' ? 4 : 2}
      placeholder={placeholder}
      value={value[key]}
      onChange={(e) => {
        const v = e.target.value.replace(/[^0-9]/g, '');
        onChange({ ...value, [key]: v });
        if (next?.current && v.length === (key === 'yyyy' ? 4 : 2)) next.current.focus();
      }}
    />
  );
  return (
    <div className="flex items-center gap-1.5" role="group" aria-labelledby={labelId(field)}>
      {part('yyyy', 'YYYY', 'w-[5.5rem]', mmRef)}
      <span className="text-ink-3">/</span>
      {part('mm', 'MM', 'w-16', ddRef)}
      <span className="text-ink-3">/</span>
      {part('dd', 'DD', 'w-16')}
    </div>
  );
}

export function OptionPills({
  field,
  value,
  onChange,
}: {
  field: OptionGroup;
  value: string | string[] | undefined;
  onChange: (v: FieldValue | undefined) => void;
}) {
  const selected = new Set(Array.isArray(value) ? value : value ? [value] : []);
  const toggle = (v: string) => {
    if (field.type === 'radio') {
      onChange(selected.has(v) ? undefined : v);
    } else {
      const next = new Set(selected);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      onChange([...next]);
    }
  };
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-labelledby={labelId(field)}>
      {field.options.map((o) => {
        const on = selected.has(o.value);
        return (
          <button
            key={o.value}
            id={`f-${field.id}-${o.value}`}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(o.value)}
            className={`min-h-[40px] rounded-control border px-3 py-1.5 text-left text-sm leading-snug transition-colors duration-150 ${
              on
                ? 'border-ink bg-ink font-semibold text-panel'
                : 'border-control bg-panel text-ink hover:border-ink'
            }`}
          >
            {o.label.ko}{' '}
            <span className={on ? 'font-normal text-panel/75' : 'text-ink-3'}>{o.label.en}</span>{' '}
            {o.label.ja && (
              <span className={on ? 'font-normal text-panel/75' : 'text-ink-3'}>{o.label.ja}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TableRows({
  field,
  value,
  onChange,
}: {
  field: TableField;
  value: string[][] | undefined;
  onChange: (v: string[][]) => void;
}) {
  const rows = field.rows.map((row, r) => row.cells.map((_, c) => value?.[r]?.[c] ?? ''));
  const setCell = (r: number, c: number, v: string) => {
    const next = rows.map((row) => [...row]);
    next[r][c] = v;
    onChange(next);
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1" aria-labelledby={labelId(field)}>
        <thead>
          <tr>
            {field.columns.map((col) => (
              <th key={col.key} className="pb-1 text-left text-xs font-medium text-ink-3">
                {col.label.ko} <span className="font-normal">{col.label.en}</span>{' '}
                {col.label.ja && <span className="font-normal">{col.label.ja}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c}>
                  <input
                    id={`f-${field.id}-${r}-${c}`}
                    className={`${inputCls} min-w-[7rem] px-2 py-1.5 sm:text-sm`}
                    type="text"
                    aria-label={`${field.columns[c].label.ko} ${field.columns[c].label.en} (${r + 1})`}
                    value={cell}
                    onChange={(e) => setCell(r, c, e.target.value)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
