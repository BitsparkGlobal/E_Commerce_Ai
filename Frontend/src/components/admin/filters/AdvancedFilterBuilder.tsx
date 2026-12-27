'use client';

import { Plus, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { CustomSelect } from '@/components/ui/custom-select';

export type FilterOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'starts_with'
  | 'ends_with'
  | 'gt'
  | 'lt'
  | 'between'
  | 'is_empty'
  | 'is_not_empty'
  | 'in'
  | 'not_in'
  | 'before'
  | 'after';

export interface FilterFieldOption {
  key: string;
  label: string;
}

export interface FilterRule {
  id: string;
  combinator: 'AND' | 'OR';
  field: string;
  operator: FilterOperator;
  value: string;
}

const OPERATORS: { value: FilterOperator; label: string }[] = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Does not equal' },
  { value: 'contains', label: 'Contains' },
  { value: 'starts_with', label: 'Starts with' },
  { value: 'ends_with', label: 'Ends with' },
  { value: 'gt', label: 'Greater than' },
  { value: 'lt', label: 'Less than' },
  { value: 'between', label: 'Between' },
  { value: 'is_empty', label: 'Is empty' },
  { value: 'is_not_empty', label: 'Is not empty' },
  { value: 'in', label: 'In list' },
  { value: 'not_in', label: 'Not in list' },
  { value: 'before', label: 'Before date' },
  { value: 'after', label: 'After date' },
];

export function AdvancedFilterBuilder({
  fields,
  rules,
  onChange,
}: {
  fields: FilterFieldOption[];
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
}) {
  const [open, setOpen] = useState(false);

  const addRule = () => {
    const firstField = fields[0]?.key ?? 'name';
    onChange([
      ...rules,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        combinator: 'AND',
        field: firstField,
        operator: 'contains',
        value: '',
      },
    ]);
    setOpen(true);
  };

  const updateRule = (id: string, patch: Partial<FilterRule>) => {
    onChange(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRule = (id: string) => {
    onChange(rules.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 text-[12.5px] font-medium text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Filters {rules.length > 0 && `(${rules.length})`}
        </button>

        {rules.map((r) => (
          <span
            key={r.id}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--admin-surface-secondary)] px-3 py-1 text-[12px] text-[var(--admin-text-primary)]"
          >
            <span className="font-medium">{r.field}</span>
            <span className="text-[var(--admin-text-muted)]">{r.operator.replace('_', ' ')}</span>
            {r.value && <span>&ldquo;{r.value}&rdquo;</span>}
            <button
              type="button"
              onClick={() => removeRule(r.id)}
              aria-label="Remove filter"
              className="cursor-pointer text-[var(--admin-text-muted)] hover:text-[var(--admin-text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}

        {rules.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text-primary)]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      {open && (
        <div className="admin-card space-y-2.5 p-4">
          {rules.length === 0 ? (
            <p className="text-[12.5px] text-[var(--admin-text-muted)]">
              No active filters. Add a rule to narrow results.
            </p>
          ) : (
            rules.map((rule, idx) => (
              <div key={rule.id} className="flex flex-wrap items-center gap-2">
                {idx > 0 ? (
                  <CustomSelect
                    ariaLabel="Rule combinator"
                    size="sm"
                    value={rule.combinator}
                    onChange={(val) => updateRule(rule.id, { combinator: val as 'AND' | 'OR' })}
                    className="w-[74px]"
                    options={[
                      { value: 'AND', label: 'AND' },
                      { value: 'OR', label: 'OR' },
                    ]}
                  />
                ) : (
                  <span className="w-[52px] text-[11.5px] font-medium text-[var(--admin-text-muted)]">
                    Where
                  </span>
                )}
                <CustomSelect
                  ariaLabel="Filter field"
                  size="sm"
                  value={rule.field}
                  onChange={(val) => updateRule(rule.id, { field: val })}
                  className="w-[150px]"
                  options={fields.map((f) => ({ value: f.key, label: f.label }))}
                />
                <CustomSelect
                  ariaLabel="Filter operator"
                  size="sm"
                  value={rule.operator}
                  onChange={(val) => updateRule(rule.id, { operator: val as FilterOperator })}
                  className="w-[140px]"
                  options={OPERATORS.map((op) => ({ value: op.value, label: op.label }))}
                />
                {rule.operator !== 'is_empty' && rule.operator !== 'is_not_empty' && (
                  <input
                    value={rule.value}
                    onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                    placeholder="Value"
                    className="h-9 min-w-[140px] flex-1 rounded-[var(--admin-radius-sm)] border border-[var(--admin-border)] bg-white px-3 text-[12.5px] outline-none focus:border-[var(--admin-primary)]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => removeRule(rule.id)}
                  aria-label="Delete rule"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-red-dark)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
          <div className="pt-1">
            <button
              type="button"
              onClick={addRule}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-[var(--admin-text-primary)] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Add filter rule
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
