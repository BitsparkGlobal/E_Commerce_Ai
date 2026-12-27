'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { catalogApi } from '../api/catalog.api';

export type QuickCreateKind = 'brand' | 'fabric' | 'color' | 'tag' | 'category';

export function QuickCreateModal({
  kind,
  open,
  onClose,
  onCreated,
}: {
  kind: QuickCreateKind | null;
  open: boolean;
  onClose: () => void;
  onCreated: (kind: QuickCreateKind, item: { id: string; name: string; code?: string; hex?: string }) => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [hex, setHex] = useState('#101010');
  const [family, setFamily] = useState('Neutral');
  const [gsm, setGsm] = useState('180');
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!kind || !name.trim()) return;
    setBusy(true);
    try {
      const normalizedCode = (code.trim() || name.trim().slice(0, 4)).toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (kind === 'brand') {
        const res = await catalogApi.createBrand({ name: name.trim() });
        onCreated('brand', { id: res.id, name: res.name });
      } else if (kind === 'tag') {
        const res = await catalogApi.createTag({ name: name.trim() });
        onCreated('tag', { id: res.id, name: res.name });
      } else if (kind === 'category') {
        const res = await catalogApi.createCategory({ name: name.trim(), code: normalizedCode });
        onCreated('category', { id: res.id, name: res.name });
      } else if (kind === 'fabric') {
        const res = (await catalogApi.createFabric({
          name: name.trim(),
          code: normalizedCode,
          composition: [{ material: name.trim(), percent: 100 }],
          gsm: Number(gsm) || undefined,
        })) as { id: string; name: string; code: string };
        onCreated('fabric', { id: res.id, name: res.name, code: res.code });
      } else if (kind === 'color') {
        const res = (await catalogApi.createColor({
          name: name.trim(),
          code: normalizedCode,
          family,
          hex,
        })) as { id: string; name: string; code: string; hex: string };
        onCreated('color', { id: res.id, name: res.name, code: res.code, hex: res.hex });
      }
      toast.success(`Added new ${kind}: ${name.trim()}`);
      setName('');
      setCode('');
      onClose();
    } catch {
      toast.error(`Unable to create ${kind}. Check if the code already exists.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-[22px] bg-white p-6 shadow-[var(--admin-shadow-modal)]">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-[17px] font-medium capitalize">
              Add New {kind}
            </Dialog.Title>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                Name *
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`Enter ${kind} name…`}
                className="h-10 w-full rounded-xl border border-[var(--admin-border)] px-3 text-[13.5px] outline-none focus:border-[#202024]"
              />
            </div>

            {(kind === 'fabric' || kind === 'color' || kind === 'category') && (
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                  Short Code
                </label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. SLK, BLK"
                  className="h-10 w-full rounded-xl border border-[var(--admin-border)] px-3 font-mono text-[13px] uppercase"
                />
              </div>
            )}

            {kind === 'fabric' && (
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                  GSM (optional)
                </label>
                <input
                  type="number"
                  value={gsm}
                  onChange={(e) => setGsm(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--admin-border)] px-3 text-[13px]"
                />
              </div>
            )}

            {kind === 'color' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                    Color Family
                  </label>
                  <input
                    value={family}
                    onChange={(e) => setFamily(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--admin-border)] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                    Swatch Color
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--admin-border)] px-2.5">
                    <input
                      type="color"
                      value={hex}
                      onChange={(e) => setHex(e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <span className="font-mono text-[12px]">{hex.toUpperCase()}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 cursor-pointer rounded-full px-4 text-[12.5px] font-medium text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={busy || !name.trim()}
              className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12.5px] font-medium text-white hover:bg-[#101012] disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Create & Select'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
