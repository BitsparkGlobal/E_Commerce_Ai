'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileEdit,
  ImageOff,
  Layers,
  Package,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import {
  catalogApi,
  catalogKeys,
  type CatalogProductRow,
} from '@/features/admin/catalog/api/catalog.api';

function statusTone(status: string): 'green' | 'blue' | 'yellow' | 'pink' | 'red' | 'neutral' {
  switch (status) {
    case 'PUBLISHED':
      return 'green';
    case 'APPROVED':
      return 'blue';
    case 'PENDING_REVIEW':
    case 'SCHEDULED':
      return 'yellow';
    case 'ARCHIVED':
    case 'DISCONTINUED':
      return 'red';
    default:
      return 'neutral';
  }
}

export default function ProductsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: stats } = useQuery({
    queryKey: catalogKeys.stats(),
    queryFn: catalogApi.getStats,
  });

  const { data: list, isLoading } = useQuery({
    queryKey: catalogKeys.products({ search: debouncedSearch, status: statusFilter, page, limit: pageSize }),
    queryFn: () =>
      catalogApi.listProducts({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        page,
        limit: pageSize,
      }),
  });

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: catalogKeys.all });
  };

  const handleAction = async (
    product: CatalogProductRow,
    action: 'submit' | 'approve' | 'publish' | 'archive' | 'restore' | 'duplicate' | 'delete',
  ) => {
    try {
      if (action === 'duplicate') {
        await catalogApi.duplicateProduct(product.id);
        toast.success(`Duplicated "${product.name}"`);
      } else if (action === 'delete') {
        await catalogApi.deleteProduct(product.id);
        toast.success(`Deleted "${product.name}"`);
      } else {
        await catalogApi.transitionProduct(product.id, action);
        toast.success(`Product ${action} completed.`);
      }
      await refresh();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        `Unable to ${action} product.`;
      toast.error(msg);
    }
  };

  const products = list?.items ?? [];
  const meta = list?.meta ?? { total: products.length, page, limit: pageSize, totalPages: 1 };
  const startIdx = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endIdx = Math.min(meta.total, meta.page * meta.limit);
  const pageNumbers = Array.from({ length: meta.totalPages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === meta.totalPages || Math.abs(n - meta.page) <= 1,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[clamp(1.65rem,1.4rem+0.8vw,2rem)] leading-tight font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
            Products
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[var(--admin-text-muted)]">
            M02 Product Management · Live database catalog with lifecycle approvals & pricing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/variants"
            className="inline-flex h-[42px] items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium text-[var(--admin-text-primary)] shadow-[var(--admin-shadow-card)] hover:bg-[var(--admin-surface-hover)]"
          >
            <Layers className="h-3.5 w-3.5" />
            Variants
          </Link>
          <Link
            href="/admin/collections"
            className="inline-flex h-[42px] items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium text-[var(--admin-text-primary)] shadow-[var(--admin-shadow-card)] hover:bg-[var(--admin-surface-hover)]"
          >
            Categories & Collections
          </Link>
          <Link
            href="/admin/products/create"
            className="inline-flex h-[42px] items-center gap-1.5 rounded-full bg-[#202024] px-5 text-[13px] font-medium text-white shadow-[var(--admin-shadow-card)] transition hover:bg-[#101012]"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </Link>
        </div>
      </div>

      {/* Live KPI Row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          index={0}
          title="Total Products"
          value={String(stats?.totalProducts ?? 0)}
          icon={Package}
          accent="blue"
          footerLabel={`${stats?.categoriesCount ?? 0} categories`}
          periodLabel="Live"
        />
        <StatCard
          index={1}
          title="Published"
          value={String(stats?.publishedProducts ?? 0)}
          icon={CheckCircle2}
          accent="green"
          footerLabel="Visible on storefront"
          periodLabel="Live"
        />
        <StatCard
          index={2}
          title="Total Variants"
          value={String(stats?.totalVariants ?? 0)}
          icon={Layers}
          accent="pink"
          footerLabel="Sellable SKU records"
          periodLabel="Live"
        />
        <StatCard
          index={3}
          title="Drafts"
          value={String(stats?.draftProducts ?? 0)}
          icon={FileEdit}
          accent="orange"
          footerLabel={`${stats?.archivedProducts ?? 0} archived`}
          periodLabel="Live"
        />
      </section>

      {/* Filters & Product Table */}
      <section className="admin-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, code, or SKU..."
              className="h-10 w-full rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-4 pl-10 text-[13px] outline-none focus:border-[#202024] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['', 'DRAFT', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'].map((st) => (
              <button
                key={st || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                  statusFilter === st
                    ? 'bg-[#202024] text-white'
                    : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)] hover:text-[var(--admin-text-primary)]'
                }`}
              >
                {st ? st.replace(/_/g, ' ') : 'All'}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-[13px] text-[var(--admin-text-muted)]">
            Loading catalog products...
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" />}
            title="No products yet"
            description="Create your first garment draft with variant generation, pricing calculator, and lifecycle approvals."
            action={
              <Link
                href="/admin/products/create"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white hover:bg-[#101012]"
              >
                <Plus className="h-3.5 w-3.5" />
                Create first product
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--admin-divider)] text-[11.5px] font-medium text-[var(--admin-text-muted)]">
                  <th className="py-3 pr-4">Product</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Variants</th>
                  <th className="px-3 py-3">Selling Price</th>
                  <th className="px-3 py-3">Margin</th>
                  <th className="px-3 py-3">Completeness</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="py-3 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-divider)]">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--admin-surface-secondary)]/50">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/admin/products/${p.id}/edit`}
                          className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)]"
                        >
                          {p.thumbnailUrl || p.primaryImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.thumbnailUrl ?? p.primaryImageUrl ?? ''}
                              alt={p.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[var(--admin-text-muted)]">
                              <ImageOff className="h-4 w-4" />
                            </span>
                          )}
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${p.id}/edit`}
                            className="block truncate font-medium text-[var(--admin-text-primary)] hover:underline"
                          >
                            {p.name}
                          </Link>
                          <div className="font-mono text-[11px] text-[var(--admin-text-muted)]">
                            {p.productCode} · {p.productType}
                            {p.mediaCount > 0 ? ` · ${p.mediaCount} imgs` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[var(--admin-text-secondary)]">
                      {p.primaryCategory?.name ?? '—'}
                    </td>
                    <td className="admin-tabular px-3 py-3">{p.variantCount}</td>
                    <td className="admin-tabular px-3 py-3 font-medium">
                      {p.currency} {p.sellingPrice.toLocaleString()}
                    </td>
                    <td className="admin-tabular px-3 py-3 text-[var(--admin-green-dark)]">
                      {p.marginPercent !== null ? `${p.marginPercent}%` : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--admin-surface-secondary)]">
                          <div
                            className="h-full rounded-full bg-[#10b83f]"
                            style={{ width: `${p.completenessScore}%` }}
                          />
                        </div>
                        <span className="admin-tabular text-[11.5px]">{p.completenessScore}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge label={p.status.replace(/_/g, ' ')} tone={statusTone(p.status)} />
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/admin/products/${p.id}/edit`}
                          title="Edit product"
                          aria-label={`Edit ${p.name}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-secondary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        {p.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => handleAction(p, 'submit')}
                            title="Submit for review"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {p.status === 'PENDING_REVIEW' && (
                          <button
                            type="button"
                            onClick={() => handleAction(p, 'approve')}
                            title="Approve product"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-blue)] hover:bg-[var(--admin-surface-secondary)]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {(p.status === 'APPROVED' || p.status === 'DRAFT') && (
                          <button
                            type="button"
                            onClick={() => handleAction(p, 'publish')}
                            title="Publish"
                            className="cursor-pointer rounded-full bg-[#202024] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#101012]"
                          >
                            Publish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAction(p, 'duplicate')}
                          title="Duplicate"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        {p.status !== 'ARCHIVED' ? (
                          <button
                            type="button"
                            onClick={() => handleAction(p, 'archive')}
                            title="Archive"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-orange)] hover:bg-[var(--admin-surface-secondary)]"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAction(p, 'restore')}
                            title="Restore"
                            className="cursor-pointer rounded-full border border-[var(--admin-border)] px-2 py-0.5 text-[11px]"
                          >
                            Restore
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAction(p, 'delete')}
                          title="Delete"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-red-dark)] hover:bg-[var(--admin-surface-secondary)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && meta.total > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--admin-divider)] pt-4 text-[12.5px] text-[var(--admin-text-secondary)]">
            <div className="flex items-center gap-3">
              <span className="admin-tabular">
                Showing <strong className="font-medium text-[var(--admin-text-primary)]">{startIdx}–{endIdx}</strong> of{' '}
                <strong className="font-medium text-[var(--admin-text-primary)]">{meta.total}</strong> products
              </span>
              <div className="w-[120px]">
                <CustomSelect
                  className="w-full"
                  size="sm"
                  value={String(pageSize)}
                  onChange={(val) => {
                    setPageSize(Number(val));
                    setPage(1);
                  }}
                  options={[
                    { value: '10', label: '10 / page' },
                    { value: '20', label: '20 / page' },
                    { value: '50', label: '50 / page' },
                    { value: '100', label: '100 / page' },
                  ]}
                  ariaLabel="Products per page"
                />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={meta.page <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                aria-label="Previous page"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] bg-white text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-secondary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {pageNumbers.map((num, idx) => {
                const prev = pageNumbers[idx - 1];
                const showEllipsis = prev !== undefined && num - prev > 1;
                return (
                  <span key={num} className="inline-flex items-center gap-1">
                    {showEllipsis && <span className="px-1 text-[var(--admin-text-muted)]">…</span>}
                    <button
                      type="button"
                      onClick={() => setPage(num)}
                      className={`admin-tabular flex h-8 min-w-[32px] cursor-pointer items-center justify-center rounded-full px-2.5 text-[12.5px] font-medium transition ${
                        num === meta.page
                          ? 'bg-[#202024] text-white'
                          : 'border border-[var(--admin-border)] bg-white text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-secondary)]'
                      }`}
                    >
                      {num}
                    </button>
                  </span>
                );
              })}

              <button
                type="button"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage((prev) => Math.min(meta.totalPages, prev + 1))}
                aria-label="Next page"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] bg-white text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-secondary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
