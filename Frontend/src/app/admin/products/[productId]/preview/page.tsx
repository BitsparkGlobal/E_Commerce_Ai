'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { use } from 'react';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { catalogApi, catalogKeys } from '@/features/admin/catalog/api/catalog.api';

export default function ProductPreviewPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = use(params);
  const { data: product, isLoading } = useQuery({
    queryKey: catalogKeys.product(productId),
    queryFn: () => catalogApi.getProduct(productId),
  });

  if (isLoading) {
    return <div className="p-8 text-[13px] text-[var(--admin-text-muted)]">Loading preview…</div>;
  }

  if (!product) {
    return <div className="p-8 text-[13px]">Product not found.</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pt-1">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--admin-border)] bg-white px-4 py-2 text-[12.5px] font-medium"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Products
        </Link>
        <StatusBadge label="Storefront Draft Preview" tone="purple" />
      </div>

      <div className="admin-card space-y-3 p-8">
        <h1 className="text-[28px] font-medium">{String(product.name ?? '')}</h1>
        <p className="text-[14px] text-[var(--admin-text-secondary)]">
          {String(product.shortDescription ?? 'No description yet.')}
        </p>
        <div className="admin-tabular text-[22px] font-medium">
          {String(product.currency ?? 'PKR')} {Number(product.sellingPrice ?? 0).toLocaleString()}
        </div>
      </div>
    </div>
  );
}
