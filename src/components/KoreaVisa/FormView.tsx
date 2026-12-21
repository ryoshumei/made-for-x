'use client';

import { useMemo } from 'react';
import type {
  DateValue,
  Field,
  FormTemplate,
  FormValues,
  FieldValue,
} from '@/lib/korea-visa/template/schema';
import { isFieldVisible } from '@/lib/korea-visa/form/visibility';
import { DateParts, FieldLabel, OptionPills, TableRows, TextInput } from './fields';
import { GATE_SIZE } from '@/components/ui/Step';

export function FormView({
  template,
  values,
  warnings,
  onChange,
}: {
  template: FormTemplate;
  values: FormValues;
  warnings: string[];
  onChange: (fieldId: string, value: FieldValue | undefined) => void;
}) {
  const warnedFields = useMemo(() => {
    const s = new Set<string>();
    for (const w of warnings) s.add(w.split(':')[0].replace(/\[.*$/, ''));
    return s;
  }, [warnings]);

  const bySection = useMemo(() => {
    const map = new Map<string, Field[]>();
    for (const f of template.fields) {
      const list = map.get(f.sectionId) ?? [];
      list.push(f);
      map.set(f.sectionId, list);
    }
    return map;
  }, [template]);

  const renderField = (field: Field) => {
    if (!isFieldVisible(field, values)) return null;
    const value = values[field.id];
    const warned = warnedFields.has(field.id);
    let control: React.ReactNode;
    switch (field.type) {
      case 'text':
        control = (
          <TextInput
            field={field}
            value={(value as string) ?? ''}
            onChange={(v) => onChange(field.id, v)}
          />
        );
        break;
      case 'multiline':
        control = (
          <TextInput
            field={field}
            multiline
            value={(value as string) ?? ''}
            onChange={(v) => onChange(field.id, v)}
          />
        );
        break;
      case 'date':
        control = (
          <DateParts
            field={field}
            value={(value as DateValue) ?? { yyyy: '', mm: '', dd: '' }}
            onChange={(v) => onChange(field.id, v)}
          />
        );
        break;
      case 'radio':
      case 'checkbox':
        control = (
          <OptionPills
            field={field}
            value={value as string | string[] | undefined}
            onChange={(v) => onChange(field.id, v)}
          />
        );
        break;
      case 'table':
        control = (
          <TableRows
            field={field}
            value={value as string[][] | undefined}
            onChange={(v) => onChange(field.id, v)}
          />
        );
        break;
    }
    return (
      <div
        key={field.id}
        data-field={field.id}
        className={field.needsReview ? '-m-2 rounded-control bg-danger-bg p-2' : undefined}
      >
        <FieldLabel
          field={field}
          warned={warned}
          htmlFor={
            field.type === 'text' || field.type === 'multiline' ? `f-${field.id}` : undefined
          }
        />
        {control}
      </div>
    );
  };

  return (
    <div className="space-y-12">
      {template.sections.map((section) => {
        const fields = bySection.get(section.id) ?? [];
        if (fields.length === 0) return null;
        return (
          <section key={section.id} id={`section-${section.id}`} className="scroll-mt-20">
            <h2 className="mb-5 flex items-center gap-3 border-b-2 border-ink pb-3 sm:gap-4">
              <span
                className={`tnum inline-flex shrink-0 items-center justify-center rounded-control bg-ink font-bold leading-none text-panel ${GATE_SIZE}`}
              >
                {section.index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-snug text-ink sm:text-xl">
                  {section.label.ko}
                </span>
                <span className="mt-0.5 block text-sm font-normal leading-snug text-ink-3">
                  {section.label.en}
                  {section.label.ja && <span className="ml-2">{section.label.ja}</span>}
                </span>
              </span>
              {/* The PDF page this section prints on, as a gate number: outlined so it
                  reads as a reference next to the filled section number. */}
              <span
                className={`tnum inline-flex shrink-0 flex-col items-center justify-center rounded-control border-2 border-ink-3/60 font-bold leading-none text-ink-2 ${GATE_SIZE}`}
              >
                <span className="sr-only">（PDF {fields[0].page + 1}ページ目）</span>
                <span className="text-xs font-semibold leading-none" aria-hidden="true">
                  p.
                </span>
                <span className="text-[1.375rem] leading-none sm:text-[2.5rem]" aria-hidden="true">
                  {fields[0].page + 1}
                </span>
              </span>
            </h2>
            <div className="space-y-6">{fields.map(renderField)}</div>
          </section>
        );
      })}
    </div>
  );
}
