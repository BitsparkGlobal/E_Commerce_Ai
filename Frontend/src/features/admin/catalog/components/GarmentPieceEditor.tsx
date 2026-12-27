'use client';

import { Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { SearchableSelect, type SelectOptionItem } from './SearchableSelect';

export interface GarmentPiece {
  id: string;
  component: 'Shirt' | 'Trouser' | 'Dupatta' | 'Shalwar' | 'Custom';
  fabricName: string;
  lengthMeters: number;
  widthInches: number;
  work: string;
  notes: string;
}

export function GarmentPieceEditor({
  pieces,
  onChange,
  fabricOptions,
  onCreateFabric,
}: {
  pieces: GarmentPiece[];
  onChange: (next: GarmentPiece[]) => void;
  fabricOptions: SelectOptionItem[];
  onCreateFabric?: () => void;
}) {
  const totalMeters = pieces.reduce((acc, p) => acc + (Number(p.lengthMeters) || 0), 0);

  const update = (id: string, patch: Partial<GarmentPiece>) => {
    onChange(pieces.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addPiece = () => {
    onChange([
      ...pieces,
      {
        id: `pc-${Date.now()}`,
        component: 'Dupatta',
        fabricName: fabricOptions[0]?.value ?? '',
        lengthMeters: 2.5,
        widthInches: 42,
        work: 'Printed',
        notes: '',
      },
    ]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-[var(--admin-text-secondary)]">
          Configure each unstitched piece independently (fabric, length, width & embroidery).
        </p>
        <StatusBadge label={`Total fabric: ${totalMeters.toFixed(1)} meters`} tone="blue" />
      </div>

      <div className="space-y-3">
        {pieces.map((piece) => (
          <div
            key={piece.id}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)]/45 p-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <SearchableSelect
                label="Component"
                value={piece.component}
                onChange={(v) => update(piece.id, { component: v as GarmentPiece['component'] })}
                clearable={false}
                options={[
                  { value: 'Shirt', label: 'Shirt' },
                  { value: 'Trouser', label: 'Trouser' },
                  { value: 'Dupatta', label: 'Dupatta' },
                  { value: 'Shalwar', label: 'Shalwar' },
                  { value: 'Custom', label: 'Custom Piece' },
                ]}
              />
            </div>

            <div className="sm:col-span-3">
              <SearchableSelect
                label="Fabric"
                value={piece.fabricName}
                onChange={(v) => update(piece.id, { fabricName: v })}
                options={fabricOptions}
                createLabel="Add new fabric"
                onCreateNew={onCreateFabric}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                Length (m)
              </label>
              <input
                type="number"
                step="0.25"
                value={piece.lengthMeters}
                onChange={(e) => update(piece.id, { lengthMeters: Number(e.target.value) })}
                className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] bg-white px-3 text-[13.5px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                Work
              </label>
              <SearchableSelect
                value={piece.work}
                onChange={(v) => update(piece.id, { work: v })}
                clearable={false}
                options={[
                  { value: 'Plain', label: 'Plain' },
                  { value: 'Printed', label: 'Printed' },
                  { value: 'Embroidered', label: 'Embroidered' },
                  { value: 'Jacquard', label: 'Jacquard' },
                ]}
              />
            </div>

            <div className="flex items-end justify-end sm:col-span-2">
              <button
                type="button"
                onClick={() => onChange(pieces.filter((p) => p.id !== piece.id))}
                aria-label="Remove piece"
                className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[11px] border border-[var(--admin-border)] bg-white text-[var(--admin-red-dark)] hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addPiece}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium hover:bg-[var(--admin-surface-secondary)]"
      >
        <Plus className="h-3.5 w-3.5" />
        Add garment piece
      </button>
    </div>
  );
}
