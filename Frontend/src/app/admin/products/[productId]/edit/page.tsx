import { Suspense } from 'react';
import { ProductEditor } from '@/features/admin/catalog/components/ProductEditor';

async function EditProductLoader({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <ProductEditor mode="edit" productId={productId} />;
}

export default function EditProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="admin-card flex min-h-[240px] items-center justify-center p-8 text-[13px] text-[var(--admin-text-muted)]">
          Loading product editor...
        </div>
      }
    >
      <EditProductLoader params={params} />
    </Suspense>
  );
}
