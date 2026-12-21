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
        <FieldLabel field={field} warned={warned} />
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
            <h2 className="mb-5 flex items-start gap-3 border-b-2 border-ink pb-3">
              <span className="tnum inline-flex h-10 min-w-10 shrink-0 items-center justify-center rounded-control bg-ink px-2 text-xl font-bold leading-none text-panel">
                {section.index + 1}
              </span>
              <span className="min-w-0 flex-1 pt-0.5">
                <span className="block text-lg font-bold leading-snug text-ink">
                  {section.label.ko}
                </span>
                <span className="mt-0.5 block text-sm font-normal leading-snug text-ink-3">
                  {section.label.en}
                  {section.label.ja && <span className="ml-2">{section.label.ja}</span>}
                </span>
              </span>
              <span className="tnum mt-1 shrink-0 rounded-[3px] border border-rule px-1.5 py-0.5 text-xs font-medium text-ink-3">
                p.{fields[0].page + 1}
              </span>
            </h2>
            <div className="space-y-6">{fields.map(renderField)}</div>
          </section>
        );
      })}
    </div>
  );
}
