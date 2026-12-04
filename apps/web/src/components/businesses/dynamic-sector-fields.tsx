'use client';

import * as React from 'react';
import type { SectorFieldDefinition } from '@bluehub/shared';
import { Input, Label, Select, Textarea } from '@/components/ui/form-controls';

export function DynamicSectorFields({
  fields,
  values,
  errors,
  onChange,
}: {
  fields: SectorFieldDefinition[];
  values: Record<string, unknown>;
  errors: Record<string, string>;
  onChange: (key: string, value: unknown) => void;
}): React.ReactElement {
  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const rawVal = values[field.key];
        const err = errors[field.key];
        const fieldId = `sector-field-${field.key}`;

        return (
          <div key={field.key}>
            {field.type === 'boolean' ? (
              <div className="flex items-start gap-3 rounded-lg border border-coastal-border bg-slate-50/70 p-3">
                <input
                  id={fieldId}
                  type="checkbox"
                  checked={Boolean(rawVal)}
                  onChange={(e) => onChange(field.key, e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-ocean-600 focus:ring-ocean-500"
                />
                <div>
                  <Label htmlFor={fieldId}>
                    {field.label}
                    {field.required ? ' *' : ''}
                  </Label>
                  {field.helpText ? (
                    <p className="text-xs text-coastal-muted">{field.helpText}</p>
                  ) : null}
                </div>
              </div>
            ) : (
              <>
                <Label htmlFor={fieldId}>
                  {field.label}
                  {field.unit ? ` (${field.unit})` : ''}
                  {field.required ? ' *' : ''}
                </Label>
                {field.helpText ? (
                  <p className="mb-1 text-xs text-coastal-muted">{field.helpText}</p>
                ) : null}

                {field.type === 'textarea' ? (
                  <Textarea
                    id={fieldId}
                    value={typeof rawVal === 'string' ? rawVal : ''}
                    onChange={(e) => onChange(field.key, e.target.value)}
                  />
                ) : field.type === 'select' ? (
                  <Select
                    id={fieldId}
                    value={typeof rawVal === 'string' ? rawVal : ''}
                    onChange={(e) => onChange(field.key, e.target.value)}
                  >
                    <option value="">Select an option...</option>
                    {(field.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </Select>
                ) : field.type === 'number' ? (
                  <Input
                    id={fieldId}
                    type="number"
                    min={0}
                    step="any"
                    value={typeof rawVal === 'number' || typeof rawVal === 'string' ? rawVal : ''}
                    onChange={(e) =>
                      onChange(field.key, e.target.value === '' ? '' : Number(e.target.value))
                    }
                  />
                ) : (
                  <Input
                    id={fieldId}
                    type="text"
                    value={typeof rawVal === 'string' ? rawVal : ''}
                    onChange={(e) => onChange(field.key, e.target.value)}
                  />
                )}
              </>
            )}

            {err ? <p className="mt-1 text-xs text-red-600">{err}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

