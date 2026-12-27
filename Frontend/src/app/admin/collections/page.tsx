'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderTree, Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { catalogApi, catalogKeys } from '@/features/admin/catalog/api/catalog.api';

export default function CollectionsPage() {
  const qc = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: catalogApi.listCategories,
  });
  const { data: collections = [] } = useQuery({
    queryKey: catalogKeys.collections(),
    queryFn: catalogApi.listCollections,
  });
  const { data: toolsData } = useQuery({
    queryKey: catalogKeys.tools(),
    queryFn: catalogApi.getAiTools,
  });

  const [catName, setCatName] = useState('');
  const [catParent, setCatParent] = useState('');
  const [colName, setColName] = useState('');
  const [colType, setColType] = useState<'MANUAL' | 'SMART' | 'SEASONAL'>('SMART');
  const [minPrice, setMinPrice] = useState('2000');

  const addCategory = async () => {
    if (!catName.trim()) return;
    try {
      await catalogApi.createCategory({ name: catName, parentId: catParent || null });
      setCatName('');
      await qc.invalidateQueries({ queryKey: catalogKeys.categories() });
      toast.success('Category created.');
    } catch {
      toast.error('Unable to create category.');
    }
  };

  const addCollection = async () => {
    if (!colName.trim()) return;
    try {
      const ruleAst =
        colType === 'SMART'
          ? {
              logic: 'AND',
              conditions: [{ field: 'sellingPrice', operator: 'gte', value: Number(minPrice || 0) }],
            }
          : undefined;
      const created = await catalogApi.createCollection({ name: colName, type: colType, ruleAst });
      if (colType === 'SMART') {
        await catalogApi.evaluateCollection(created.id, true);
      }
      setColName('');
      await qc.invalidateQueries({ queryKey: catalogKeys.collections() });
      toast.success('Collection created.');
    } catch {
      toast.error('Unable to create collection.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Categories & Collections</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          M04 Closure-table category hierarchy, Smart Rule AST collections & AI business tool registry
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Categories */}
        <section className="admin-card space-y-4 p-6">
          <div className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-[var(--admin-blue)]" />
            <h2 className="text-[16px] font-medium">Category Hierarchy ({categories.length})</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New category (e.g. Oversized)"
              className="h-9 flex-1 rounded-xl border border-[var(--admin-border)] px-3 text-[13px]"
            />
            <CustomSelect
              ariaLabel="Parent category"
              size="sm"
              value={catParent}
              onChange={setCatParent}
              className="w-40"
              options={[
                { value: '', label: 'Root' },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <button
              type="button"
              onClick={addCategory}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#202024] px-3.5 text-[12px] font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="divide-y divide-[var(--admin-divider)]">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5 text-[13px]">
                <span>
                  {c.parent && <span className="text-[var(--admin-text-muted)]">{c.parent.name} → </span>}
                  <span className="font-medium">{c.name}</span>
                </span>
                <span className="text-[11.5px] text-[var(--admin-text-muted)]">
                  {c._count?.primaryProducts ?? 0} products
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Smart Collections */}
        <section className="admin-card space-y-4 p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--admin-pink)]" />
            <h2 className="text-[16px] font-medium">Collections ({collections.length})</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="Collection name"
              className="h-9 flex-1 rounded-xl border border-[var(--admin-border)] px-3 text-[13px]"
            />
            <CustomSelect
              ariaLabel="Collection type"
              size="sm"
              value={colType}
              onChange={(val) => setColType(val as 'MANUAL' | 'SMART' | 'SEASONAL')}
              className="w-36"
              options={[
                { value: 'SMART', label: 'Smart (AST)' },
                { value: 'MANUAL', label: 'Manual' },
                { value: 'SEASONAL', label: 'Seasonal' },
              ]}
            />
            {colType === 'SMART' && (
              <input
                type="number"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min PKR"
                className="h-9 w-24 rounded-xl border border-[var(--admin-border)] px-2.5 text-[12.5px]"
              />
            )}
            <button
              type="button"
              onClick={addCollection}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#202024] px-3.5 text-[12px] font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="divide-y divide-[var(--admin-divider)]">
            {collections.map((col) => (
              <div key={col.id} className="flex items-center justify-between py-2.5 text-[13px]">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{col.name}</span>
                  <StatusBadge label={col.type} tone={col.type === 'SMART' ? 'purple' : 'neutral'} />
                </div>
                <span className="text-[11.5px] text-[var(--admin-text-muted)]">
                  {col._count?.products ?? 0} matched
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* AI Business Tool Registry */}
      <section className="admin-card p-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-medium">
              AI Business Tool Registry ({toolsData?.count ?? 0})
            </h2>
            <p className="text-[12px] text-[var(--admin-text-muted)]">
              Typed, permission-guarded catalog tools shared by Admin UI, REST API & future AI agents
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
          {(toolsData?.tools ?? []).map((tool) => (
            <div key={tool.name} className="rounded-xl border border-[var(--admin-border)] p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-mono text-[11px] font-medium">{tool.name}</span>
                <StatusBadge
                  label={tool.risk}
                  tone={tool.risk === 'HIGH' ? 'red' : tool.risk === 'MEDIUM' ? 'yellow' : 'green'}
                />
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-[var(--admin-text-secondary)]">
                {tool.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
