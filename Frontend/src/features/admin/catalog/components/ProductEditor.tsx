'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Circle,
  Eye,
  Save,
  Sparkles,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import {
  LocalMediaUploader,
  type UploadedMediaItem,
} from '@/features/admin/media/components/LocalMediaUploader';
import { TiptapDescriptionEditor } from '@/features/admin/media/components/TiptapDescriptionEditor';
import { apiClient } from '@/services/api-client';
import { cn } from '@/lib/utils';
import { catalogApi, catalogKeys } from '../api/catalog.api';
import { CategoryCascadingPicker } from './CategoryCascadingPicker';
import {
  ColorVariantBuilder,
  computeDiscountedPrice,
  type ColorVariantGroup,
  type DiscountMode,
} from './ColorVariantBuilder';
import { GarmentPieceEditor, type GarmentPiece } from './GarmentPieceEditor';
import { QuickCreateModal, type QuickCreateKind } from './QuickCreateModal';
import { SearchableSelect } from './SearchableSelect';

const PRODUCT_TYPE_OPTIONS = [
  { value: 'CLOTHING', label: 'Clothing (Stitched)', sublabel: 'Color-first variants, sizes & inventory' },
  { value: 'SET', label: 'Two-Piece / Multi-Piece Set', sublabel: 'Coordinated ensemble or tailored set' },
  { value: 'UNSTITCHED_FABRIC', label: 'Unstitched Suit / Fabric', sublabel: 'Piece-by-piece meterage configuration' },
  { value: 'ACCESSORY', label: 'Accessory / Bag / Footwear', sublabel: 'Dimensions, hardware, or shoe sizes' },
  { value: 'STITCHED_GARMENT', label: 'Stitched Eastern Garment', sublabel: 'Kurtas, shalwar kameez & suits' },
  { value: 'LIMITED_EDITION', label: 'Limited Edition', sublabel: 'Numbered seasonal drop' },
  { value: 'PREORDER', label: 'Preorder', sublabel: 'Made-to-reserve item' },
];

const SEASON_NORMALIZE: Record<string, string> = {
  ALL_SEASON: 'All Season',
  'All Season': 'All Season',
  SPRING_SUMMER: 'Summer',
  SUMMER: 'Summer',
  Summer: 'Summer',
  AUTUMN_WINTER: 'Winter',
  WINTER: 'Winter',
  Winter: 'Winter',
  SPRING_AUTUMN: 'Spring/Autumn',
  'Spring/Autumn': 'Spring/Autumn',
  FESTIVE: 'Festive',
  Festive: 'Festive',
};

const SEASON_OPTIONS = [
  { value: 'All Season', label: 'All Season' },
  { value: 'Summer', label: 'Summer' },
  { value: 'Winter', label: 'Winter' },
  { value: 'Spring/Autumn', label: 'Spring / Autumn' },
  { value: 'Festive', label: 'Festive / Eid' },
];

const CURRENCY_OPTIONS = [
  { value: 'PKR', label: 'PKR — Pakistani Rupee (Rs.)' },
  { value: 'USD', label: 'USD — US Dollar ($)' },
  { value: 'GBP', label: 'GBP — British Pound (£)' },
  { value: 'EUR', label: 'EUR — Euro (€)' },
  { value: 'AED', label: 'AED — UAE Dirham' },
];

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

export function ProductEditor({
  mode = 'create',
  productId,
}: {
  mode?: 'create' | 'edit';
  productId?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: catalogApi.listCategories,
  });
  const { data: brands = [] } = useQuery({
    queryKey: ['admin', 'catalog', 'brands'],
    queryFn: catalogApi.listBrands,
  });
  const { data: fabrics = [] } = useQuery({
    queryKey: catalogKeys.fabrics(),
    queryFn: catalogApi.listFabrics,
  });
  const { data: colors = [] } = useQuery({
    queryKey: catalogKeys.colors(),
    queryFn: catalogApi.listColors,
  });
  const { data: sizes = [] } = useQuery({
    queryKey: catalogKeys.sizes(),
    queryFn: catalogApi.listSizes,
  });
  const { data: warehouses = [] } = useQuery({
    queryKey: ['admin', 'inventory', 'warehouses'],
    queryFn: async () =>
      unwrap<Array<{ id: string; name: string; code: string; isDefault: boolean }>>(
        (await apiClient.get('/admin/inventory/warehouses')).data,
      ),
  });

  // Core form state
  const [name, setName] = useState('');
  const [productCode, setProductCode] = useState('');
  const [productType, setProductType] = useState('CLOTHING');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [season, setSeason] = useState('All Season');
  const [currency, setCurrency] = useState('PKR');
  const [warehouseId, setWarehouseId] = useState('');
  const [selectedFabric, setSelectedFabric] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [richDescription, setRichDescription] = useState('');
  const [uploadedMedia, setUploadedMedia] = useState<UploadedMediaItem[]>([]);
  const [dynValues, setDynValues] = useState<Record<string, string | boolean>>({});
  const [composition, setComposition] = useState<Array<{ material: string; percent: number }>>([
    { material: 'Cotton', percent: 100 },
  ]);
  const [pieces, setPieces] = useState<GarmentPiece[]>([
    { id: 'pc-1', component: 'Shirt', fabricName: 'Lawn', lengthMeters: 3, widthInches: 42, work: 'Embroidered', notes: '' },
    { id: 'pc-2', component: 'Trouser', fabricName: 'Cotton', lengthMeters: 2.5, widthInches: 40, work: 'Plain', notes: '' },
    { id: 'pc-3', component: 'Dupatta', fabricName: 'Chiffon', lengthMeters: 2.5, widthInches: 42, work: 'Printed', notes: '' },
  ]);
  const [colorGroups, setColorGroups] = useState<ColorVariantGroup[]>([]);
  const [customColumns, setCustomColumns] = useState<string[]>([]);
  const [costPrice, setCostPrice] = useState('100');
  const [sellingPrice, setSellingPrice] = useState('200');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [discountType, setDiscountType] = useState<DiscountMode>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState(0);
  const [saleStart, setSaleStart] = useState('');
  const [saleEnd, setSaleEnd] = useState('');
  const [weightGrams, setWeightGrams] = useState('320');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [quickCreate, setQuickCreate] = useState<QuickCreateKind | null>(null);
  const [saving, setSaving] = useState(false);
  const [hydratedId, setHydratedId] = useState<string | null>(null);

  const { data: existingProduct, isLoading: existingLoading } = useQuery({
    queryKey: catalogKeys.product(productId ?? ''),
    queryFn: () => catalogApi.getProduct(productId!),
    enabled: mode === 'edit' && Boolean(productId),
  });

  useEffect(() => {
    if (mode !== 'edit' || !productId || !existingProduct) return;
    if (hydratedId === productId) return;
    const timer = window.setTimeout(() => {
      setHydratedId(productId);

    const p = existingProduct as {
      name?: string;
      productCode?: string;
      productType?: string;
      primaryCategoryId?: string | null;
      brandId?: string | null;
      season?: string | null;
      currency?: string | null;
      shortDescription?: string | null;
      description?: string | null;
      fitType?: string | null;
      gsm?: number | null;
      fabricComposition?: Array<{ material: string; percent: number }> | null;
      costPrice?: number | string | null;
      sellingPrice?: number | string | null;
      compareAtPrice?: number | string | null;
      weightGrams?: number | string | null;
      seoTitle?: string | null;
      seoDescription?: string | null;
      media?: Array<{
        asset?: {
          id: string;
          originalFilename?: string;
          filename?: string;
          publicUrl?: string;
          derivatives?: UploadedMediaItem['derivatives'];
        };
      }>;
      options?: Array<{
        name: string;
        values?: Array<{ label: string; code?: string; swatchHex?: string | null }>;
      }>;
      variants?: Array<{
        id: string;
        title: string;
        sku: string;
        costPrice?: number | string | null;
        sellingPrice?: number | string | null;
        inventoryBalances?: Array<{
          warehouseId: string;
          onHand: number;
          lowStockThreshold: number;
        }>;
        metadata?: {
          customColumns?: string[];
          customFields?: Record<string, string>;
        } | null;
      }>;
    };

    setName(p.name ?? '');
    setProductCode(p.productCode ?? '');
    if (p.productType) setProductType(p.productType);
    if (p.primaryCategoryId) setCategoryId(p.primaryCategoryId);
    if (p.brandId) setBrandId(p.brandId);
    if (p.season) setSeason(SEASON_NORMALIZE[p.season] ?? p.season);
    if (p.currency) setCurrency(p.currency);
    setShortDescription(p.shortDescription ?? '');
    setRichDescription(p.description ?? '');
    setCostPrice(p.costPrice !== undefined && p.costPrice !== null ? String(Number(p.costPrice)) : '0');
    setSellingPrice(p.sellingPrice !== undefined && p.sellingPrice !== null ? String(Number(p.sellingPrice)) : '0');
    setCompareAtPrice(
      p.compareAtPrice !== undefined && p.compareAtPrice !== null ? String(Number(p.compareAtPrice)) : '',
    );
    setWeightGrams(
      p.weightGrams !== undefined && p.weightGrams !== null ? String(Number(p.weightGrams)) : '',
    );
    setSeoTitle(p.seoTitle ?? '');
    setSeoDescription(p.seoDescription ?? '');

    if (Array.isArray(p.fabricComposition) && p.fabricComposition.length > 0) {
      setComposition(
        p.fabricComposition.map((c) => ({
          material: String(c.material ?? ''),
          percent: Number(c.percent ?? 0),
        })),
      );
      if (p.fabricComposition[0]?.material) {
        setSelectedFabric(String(p.fabricComposition[0].material));
      }
    }

    const nextDyn: Record<string, string | boolean> = {};
    if (p.fitType) nextDyn.fitType = p.fitType;
    if (p.gsm !== undefined && p.gsm !== null) nextDyn.gsm = String(p.gsm);
    if (Object.keys(nextDyn).length > 0) setDynValues(nextDyn);

    if (Array.isArray(p.media)) {
      setUploadedMedia(
        p.media
          .map((m) => m.asset)
          .filter((a): a is NonNullable<typeof a> => Boolean(a))
          .map((a) => ({
            id: a.id,
            filename: a.originalFilename ?? a.filename ?? 'image.webp',
            publicUrl: a.publicUrl ?? a.derivatives?.medium ?? a.derivatives?.thumbnail ?? '',
            derivatives: a.derivatives,
          })),
      );
    }

    if (Array.isArray(p.variants) && p.variants.length > 0) {
      const colorOpt = (p.options ?? []).find((o) => o.name.toLowerCase().includes('color'));
      const colorLookup = new Map<string, { code: string; hex: string }>();
      for (const cv of colorOpt?.values ?? []) {
        colorLookup.set(cv.label.toLowerCase(), {
          code: cv.code ?? cv.label.slice(0, 3).toUpperCase(),
          hex: cv.swatchHex ?? '#202024',
        });
      }

      const colsSet = new Set<string>();
      const groupsMap = new Map<string, ColorVariantGroup>();

      for (const v of p.variants) {
        const metaCols = v.metadata?.customColumns;
        if (Array.isArray(metaCols)) {
          metaCols.forEach((c) => c && colsSet.add(c));
        }
        if (v.metadata?.customFields) {
          Object.keys(v.metadata.customFields).forEach((k) => colsSet.add(k));
        }

        const parts = String(v.title || '').split('/').map((s) => s.trim());
        const colorName = parts[0] || 'Default';
        const sizeCode = parts[1] || String(v.sku || '').split('-').pop() || 'ONE_SIZE';
        const lookup = colorLookup.get(colorName.toLowerCase());
        const colorCode = lookup?.code ?? colorName.slice(0, 3).toUpperCase();
        const swatchHex = lookup?.hex ?? '#202024';

        if (!groupsMap.has(colorName)) {
          groupsMap.set(colorName, {
            id: `grp-${colorCode}-${groupsMap.size}`,
            colorName,
            colorCode,
            swatchHex,
            skuPrefix: `${p.productCode ?? 'FRM'}-${colorCode}`,
            expanded: groupsMap.size === 0,
            rows: [],
          });
        }
        const firstWh = v.inventoryBalances?.[0]?.warehouseId;
        if (firstWh) setWarehouseId((prev) => prev || firstWh);
        const totalOnHand = (v.inventoryBalances ?? []).reduce(
          (sum, b) => sum + (Number(b.onHand) || 0),
          0,
        );
        const lowThresh = v.inventoryBalances?.[0]?.lowStockThreshold ?? 10;

        groupsMap.get(colorName)!.rows.push({
          sizeCode,
          sizeLabel: sizeCode,
          sku: v.sku,
          stock: totalOnHand,
          costPrice: Number(v.costPrice ?? p.costPrice ?? 0),
          regularPrice: Number(v.sellingPrice ?? p.sellingPrice ?? 0),
          lowStockThreshold: lowThresh,
          customFields: v.metadata?.customFields ? { ...v.metadata.customFields } : undefined,
        });
      }

      setCustomColumns(Array.from(colsSet));
      setColorGroups(Array.from(groupsMap.values()));
    }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [existingProduct, hydratedId, mode, productId]);

  const { data: formSchema, isFetching: schemaLoading } = useQuery({
    queryKey: ['admin', 'catalog', 'form-schema', categoryId || 'default'],
    queryFn: () => catalogApi.getProductFormSchema(categoryId || undefined),
    staleTime: 30_000,
  });

  const template = formSchema?.template;

  const activeWarehouseId =
    warehouseId || warehouses.find((w) => w.isDefault)?.id || warehouses[0]?.id || '';

  const applicableSizes = useMemo(() => {
    const group = template?.sizeGroup ?? 'ALPHA';
    if (group === 'NONE') return [];
    const matching = sizes.filter((s) => s.sizeGroup === group);
    return matching.length > 0 ? matching : sizes;
  }, [sizes, template?.sizeGroup]);

  const fabricOptions = useMemo(() => {
    const list = fabrics.map((f) => ({
      value: f.name,
      label: f.name,
      sublabel: `${f.code}${f.gsm ? ` · ${f.gsm} GSM` : ''}${f.season ? ` · ${f.season}` : ''}`,
    }));
    if (selectedFabric && !list.some((f) => f.value === selectedFabric)) {
      list.unshift({
        value: selectedFabric,
        label: selectedFabric,
        sublabel: 'Saved material',
      });
    }
    return list;
  }, [fabrics, selectedFabric]);

  const brandOptions = useMemo(
    () => brands.map((b) => ({ value: b.id, label: b.name, sublabel: b.slug })),
    [brands],
  );

  // Calculations
  const compTotal = composition.reduce((acc, c) => acc + (Number(c.percent) || 0), 0);
  const compValid = !template?.showFabricComposition || compTotal === 100;

  const cost = Number(costPrice || 0);
  const sell = Number(sellingPrice || 0);
  const discountCalc = computeDiscountedPrice(sell, discountType, discountValue);
  const grossProfit = sell - cost;
  const marginPct = sell > 0 ? ((grossProfit / sell) * 100).toFixed(1) : '—';
  const markupPct = cost > 0 ? ((grossProfit / cost) * 100).toFixed(1) : '—';

  const allVariantRows = colorGroups.flatMap((g) => g.rows);
  const totalVariantStock = allVariantRows.reduce((s, r) => s + (Number(r.stock) || 0), 0);
  const totalInventoryCost = allVariantRows.reduce(
    (s, r) => s + (Number(r.stock) || 0) * (Number(r.costPrice) || 0),
    0,
  );
  const totalRegularValue = allVariantRows.reduce(
    (s, r) => s + (Number(r.stock) || 0) * (Number(r.regularPrice) || 0),
    0,
  );
  const totalSaleValue = allVariantRows.reduce((s, r) => {
    const d = computeDiscountedPrice(r.regularPrice, discountType, discountValue);
    return s + (Number(r.stock) || 0) * d.salePrice;
  }, 0);

  const checklist = [
    { id: 'sec-basic', label: 'Product name & category', done: Boolean(name.trim() && categoryId) },
    { id: 'sec-attributes', label: `${template?.label ?? 'Category'} specs`, done: Object.keys(dynValues).length >= 2 || Boolean(template?.showPieceEditor) },
    { id: 'sec-fabric', label: template?.showPieceEditor ? 'Multi-piece fabric lengths' : 'Fabric & composition', done: Boolean(template?.showPieceEditor ? pieces.length > 0 : compValid && selectedFabric) },
    { id: 'sec-variants', label: 'Color variants & SKUs', done: allVariantRows.length > 0 },
    { id: 'sec-media', label: 'Media & description', done: uploadedMedia.length > 0 || richDescription.length > 20 },
    { id: 'sec-pricing', label: 'Pricing set', done: sell > 0 },
    { id: 'sec-seo', label: 'SEO metadata', done: Boolean(seoTitle.trim() && seoDescription.trim()) },
  ];
  const completenessPct = Math.round(
    (checklist.filter((c) => c.done).length / checklist.length) * 100,
  );

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleQuickCreated = async (
    kind: QuickCreateKind,
    item: { id: string; name: string; code?: string; hex?: string },
  ) => {
    if (kind === 'brand') {
      await qc.invalidateQueries({ queryKey: ['admin', 'catalog', 'brands'] });
      setBrandId(item.id);
    } else if (kind === 'category') {
      await qc.invalidateQueries({ queryKey: catalogKeys.categories() });
      setCategoryId(item.id);
    } else if (kind === 'fabric') {
      await qc.invalidateQueries({ queryKey: catalogKeys.fabrics() });
      setSelectedFabric(item.name);
    } else if (kind === 'color') {
      await qc.invalidateQueries({ queryKey: catalogKeys.colors() });
    }
  };

  const isFieldVisible = (field: NonNullable<typeof template>['fields'][number]) => {
    if (!field.showWhen) return true;
    const actual = String(dynValues[field.showWhen.field] ?? '');
    return Array.isArray(field.showWhen.equals)
      ? field.showWhen.equals.includes(actual)
      : actual === field.showWhen.equals;
  };

  const handleSave = async (publishAfter = false) => {
    if (!name.trim()) {
      toast.error('Please enter a product name.');
      scrollToSection('sec-basic');
      return;
    }
    if (!categoryId) {
      toast.error('Please select a category.');
      scrollToSection('sec-basic');
      return;
    }
    if (!compValid) {
      toast.error(`Material composition must total 100% (currently ${compTotal}%).`);
      return;
    }

    setSaving(true);
    try {
      const basePayload = {
        name: name.trim(),
        productType: template?.showPieceEditor ? 'UNSTITCHED_FABRIC' : productType,
        primaryCategoryId: categoryId,
        shortDescription: shortDescription || undefined,
        description: richDescription || undefined,
        season,
        fitType: String(dynValues.fitType ?? dynValues.legFit ?? dynValues.fitting ?? '') || undefined,
        gsm: Number(dynValues.gsm) || undefined,
        fabricComposition: template?.showFabricComposition ? composition : undefined,
        costPrice: cost,
        sellingPrice: sell,
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : undefined,
        weightGrams: Number(weightGrams) || undefined,
        seoTitle: seoTitle || undefined,
        seoDescription: seoDescription || undefined,
      };

      const saved =
        mode === 'edit' && productId
          ? await catalogApi.updateProduct(productId, basePayload)
          : await catalogApi.createProduct({
              ...basePayload,
              productCode: productCode.trim() || undefined,
              brandId: brandId || undefined,
              currency,
            });

      // Generate real color-first sellable variants + idempotent opening stock
      if (mode === 'create' && colorGroups.length > 0 && allVariantRows.length > 0) {
        const sizeCodes = Array.from(new Set(allVariantRows.map((r) => r.sizeCode)));
        const gen = (await catalogApi.generateVariants(saved.id, {
          axes: [
            {
              name: 'Color',
              code: 'color',
              values: colorGroups.map((g) => ({
                label: g.colorName,
                code: g.colorCode,
                swatchHex: g.swatchHex,
              })),
            },
            {
              name: 'Size',
              code: 'size',
              values: sizeCodes.map((code) => ({ label: code, code })),
            },
          ],
          categoryCode: template?.templateKey.slice(0, 4).toUpperCase(),
        })) as { variants: Array<{ id: string; title: string }> };

        // Persist per-size custom column values & custom SKUs/prices to each variant in MySQL
        for (const v of gen.variants) {
          const row = colorGroups
            .flatMap((g) =>
              g.rows.map((r) => ({ ...r, matchTitle: `${g.colorName} / ${r.sizeCode}` })),
            )
            .find((r) => r.matchTitle === v.title);
          if (row && (row.customFields && Object.keys(row.customFields).length > 0)) {
            await apiClient.patch(`/admin/variants/${v.id}`, {
              costPrice: row.costPrice,
              sellingPrice: row.regularPrice,
              metadata: { customColumns, customFields: row.customFields },
            });
          }
        }

        if (activeWarehouseId && totalVariantStock > 0) {
          const allocations = gen.variants
            .map((v) => {
              const row = colorGroups
                .flatMap((g) =>
                  g.rows.map((r) => ({ ...r, matchTitle: `${g.colorName} / ${r.sizeCode}` })),
                )
                .find((r) => r.matchTitle === v.title);
              return row && row.stock > 0
                ? {
                    variantId: v.id,
                    quantity: row.stock,
                    lowStockThreshold: row.lowStockThreshold,
                    criticalThreshold: Math.max(1, Math.floor(row.lowStockThreshold / 3)),
                  }
                : null;
            })
            .filter(Boolean);

          if (allocations.length > 0) {
            await apiClient.post('/admin/inventory/opening-stock', {
              warehouseId: activeWarehouseId,
              idempotencyKey: `OPENING-${saved.id}`,
              allocations,
            });
          }
        }
      } else if (mode === 'edit' && existingProduct) {
        const existingVariants = (
          (existingProduct as { variants?: Array<{ id: string; sku: string; title: string }> })
            .variants ?? []
        );
        for (const v of existingVariants) {
          const row = colorGroups
            .flatMap((g) =>
              g.rows.map((r) => ({ ...r, matchTitle: `${g.colorName} / ${r.sizeCode}` })),
            )
            .find((r) => r.sku === v.sku || r.matchTitle === v.title);
          if (row) {
            await apiClient.patch(`/admin/variants/${v.id}`, {
              costPrice: row.costPrice,
              sellingPrice: row.regularPrice,
              metadata: { customColumns, customFields: row.customFields ?? {} },
            });
          }
        }
      }

      // Schedule sale if discount configured
      if (discountValue > 0 && saleStart) {
        await apiClient.post('/admin/catalog/sales', {
          productId: saved.id,
          name: `${saved.name} Sale`,
          regularPrice: sell,
          costPrice: cost,
          discountType,
          discountValue,
          startAt: new Date(saleStart).toISOString(),
          endAt: saleEnd ? new Date(`${saleEnd}T23:59:59`).toISOString() : undefined,
        });
      }

      if (publishAfter) {
        await catalogApi.transitionProduct(saved.id, 'publish');
        toast.success(`Published "${saved.name}"`);
      } else {
        toast.success(`Saved "${saved.name}" with ${allVariantRows.length} variants & ${totalVariantStock} units`);
      }
      await qc.invalidateQueries({ queryKey: catalogKeys.all });
      await qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
      router.push('/admin/products');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Unable to save product.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'edit' && existingLoading && !hydratedId) {
    return (
      <div className="admin-card flex min-h-[320px] items-center justify-center p-10 text-[13.5px] text-[var(--admin-text-muted)]">
        Loading product details…
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-16">
      {/* Sticky Top Action Header */}
      <div className="sticky top-[76px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--admin-border)] bg-white/95 px-4 py-3 shadow-[var(--admin-shadow-card)] backdrop-blur-xs">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--admin-border)] bg-white hover:bg-[var(--admin-surface-hover)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[18px] font-medium tracking-[-0.02em]">
                {mode === 'edit' ? 'Edit Product' : 'Create Product'}
              </h1>
              {template && (
                <StatusBadge
                  label={schemaLoading ? 'Loading…' : template.label}
                  tone="blue"
                />
              )}
            </div>
            <p className="text-[11.5px] text-[var(--admin-text-muted)]">
              Products / {mode === 'edit' ? 'Edit' : 'Create'} · Phase 3.14 Integrated Engine
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {productId && (
            <Link
              href={`/admin/products/${productId}/preview`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--admin-border)] px-3.5 text-[12px] font-medium hover:bg-[var(--admin-surface-secondary)]"
            >
              <Eye className="h-3.5 w-3.5" /> Preview
            </Link>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium hover:bg-[var(--admin-surface-secondary)] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" /> Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white hover:bg-[#101012] disabled:opacity-60"
          >
            Publish
          </button>
        </div>
      </div>

      {/* 70 / 30 Two-Column Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          {/* 01. Basic Information */}
          <section id="sec-basic" className="admin-card space-y-4 p-6">
            <h2 className="text-[16px] font-medium">01. Basic Information & Classification</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                  Product Name <span className="text-[var(--admin-red-dark)]">*</span>
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Premium Cotton Oversized T-Shirt"
                  className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 text-[13.5px] outline-none focus:border-[#202024]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                  Product Code (auto if blank)
                </label>
                <input
                  value={productCode}
                  onChange={(e) => setProductCode(e.target.value.toUpperCase())}
                  placeholder="FRM-TS-0001"
                  className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 font-mono text-[13px] uppercase outline-none focus:border-[#202024]"
                />
              </div>
              <div className="sm:col-span-2">
                <CategoryCascadingPicker
                  categories={categories}
                  value={categoryId}
                  onChange={setCategoryId}
                  onCreateCategory={() => setQuickCreate('category')}
                />
              </div>
              <SearchableSelect label="Product Type" value={productType} onChange={setProductType} options={PRODUCT_TYPE_OPTIONS} clearable={false} />
              <SearchableSelect label="Brand" value={brandId} onChange={setBrandId} options={brandOptions} placeholder="Select brand…" createLabel="Add new brand" onCreateNew={() => setQuickCreate('brand')} />
              <SearchableSelect label="Season" value={season} onChange={setSeason} options={SEASON_OPTIONS} clearable={false} />
              <SearchableSelect label="Currency" value={currency} onChange={setCurrency} options={CURRENCY_OPTIONS} clearable={false} />
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                  Short Description
                </label>
                <textarea
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  rows={2}
                  placeholder="Concise summary shown on product cards…"
                  className="w-full rounded-[11px] border border-[var(--admin-border)] p-3 text-[13px] outline-none focus:border-[#202024]"
                />
              </div>
            </div>
          </section>

          {/* 02. Dynamic Category Specifications */}
          <section id="sec-attributes" className="admin-card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-medium">
                02. {template?.label ?? 'Category'} Specifications
              </h2>
              <StatusBadge label="Dynamic Schema v2" tone="purple" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(template?.fields ?? []).filter(isFieldVisible).map((field) => {
                if (field.fieldType === 'select') {
                  return (
                    <SearchableSelect
                      key={field.key}
                      label={field.label}
                      required={field.required}
                      value={String(dynValues[field.key] ?? '')}
                      onChange={(val) => setDynValues((prev) => ({ ...prev, [field.key]: val }))}
                      options={(field.options ?? []).map((o) => ({ value: o, label: o }))}
                    />
                  );
                }
                if (field.fieldType === 'toggle') {
                  const checked = dynValues[field.key] === true || dynValues[field.key] === 'true';
                  return (
                    <button
                      key={field.key}
                      type="button"
                      onClick={() => setDynValues((prev) => ({ ...prev, [field.key]: !checked }))}
                      className={cn(
                        'flex h-[44px] cursor-pointer items-center justify-between rounded-[11px] border px-3.5 text-[13px] transition sm:self-end',
                        checked ? 'border-[#202024] bg-[#202024] text-white' : 'border-[var(--admin-border)] bg-white',
                      )}
                    >
                      <span>{field.label}</span>
                      <span className="text-[11px] font-medium">{checked ? 'Yes' : 'No'}</span>
                    </button>
                  );
                }
                return (
                  <div key={field.key}>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                      {field.label} {field.required && <span className="text-[var(--admin-red-dark)]">*</span>}
                    </label>
                    <input
                      type={field.fieldType === 'number' ? 'number' : 'text'}
                      value={String(dynValues[field.key] ?? '')}
                      onChange={(e) => setDynValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder ?? ''}
                      className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 text-[13.5px] outline-none focus:border-[#202024]"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* 03. Fabric Composition or Unstitched Multi-Piece Editor */}
          {template?.showPieceEditor ? (
            <section id="sec-fabric" className="admin-card space-y-4 p-6">
              <h2 className="text-[16px] font-medium">03. Unstitched Piece Configuration</h2>
              <GarmentPieceEditor pieces={pieces} onChange={setPieces} fabricOptions={fabricOptions} onCreateFabric={() => setQuickCreate('fabric')} />
            </section>
          ) : (
            template?.showFabricComposition && (
              <section id="sec-fabric" className="admin-card space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-medium">03. Fabric & Material Composition</h2>
                  <StatusBadge label={`Total: ${compTotal}%`} tone={compValid ? 'green' : 'red'} />
                </div>
                <SearchableSelect label="Primary Fabric Library" value={selectedFabric} onChange={setSelectedFabric} options={fabricOptions} placeholder="Search 30+ fabrics…" createLabel="Add new fabric" onCreateNew={() => setQuickCreate('fabric')} />
                <div className="space-y-2">
                  {composition.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input value={row.material} onChange={(e) => { const next = [...composition]; next[idx] = { ...row, material: e.target.value }; setComposition(next); }} placeholder="Material" className="col-span-7 h-10 rounded-[10px] border border-[var(--admin-border)] px-3 text-[13px]" />
                      <input type="number" value={row.percent} onChange={(e) => { const next = [...composition]; next[idx] = { ...row, percent: Number(e.target.value) }; setComposition(next); }} className="col-span-3 h-10 rounded-[10px] border border-[var(--admin-border)] px-3 text-[13px]" />
                      <button type="button" onClick={() => setComposition(composition.filter((_, i) => i !== idx))} className="col-span-2 cursor-pointer rounded-[10px] border border-[var(--admin-border)] text-[12px] text-[var(--admin-red-dark)]">Remove</button>
                    </div>
                  ))}
                  <button type="button" onClick={() => setComposition([...composition, { material: '', percent: 0 }])} className="cursor-pointer rounded-full border border-[var(--admin-border)] px-3.5 py-1.5 text-[12px] font-medium">+ Add fiber</button>
                </div>
              </section>
            )
          )}

          {/* 04. Integrated Color-First Variants, Opening Stock & Scheduled Sale */}
          <section id="sec-variants" className="admin-card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Warehouse className="h-4 w-4 text-[var(--admin-blue)]" />
                <span className="text-[12.5px] font-medium text-[var(--admin-text-secondary)]">
                  Opening Stock Warehouse:
                </span>
              </div>
              <CustomSelect
                ariaLabel="Opening stock warehouse"
                size="sm"
                value={activeWarehouseId}
                onChange={setWarehouseId}
                className="w-56"
                options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))}
              />
            </div>

            <ColorVariantBuilder
              productCode={productCode || 'FRM-TS-0001'}
              availableColors={colors.map((c) => ({ name: c.name, code: c.code, hex: c.hex }))}
              availableSizes={applicableSizes.map((s) => ({ label: s.label, code: s.code }))}
              defaultCost={cost}
              defaultRegularPrice={sell}
              groups={colorGroups}
              onChange={setColorGroups}
              discountType={discountType}
              discountValue={discountValue}
              onDiscountChange={(m, v) => {
                setDiscountType(m);
                setDiscountValue(v);
              }}
              saleStart={saleStart}
              saleEnd={saleEnd}
              onSaleDatesChange={(s, e) => {
                setSaleStart(s);
                setSaleEnd(e);
              }}
              customColumns={customColumns}
              onCustomColumnsChange={setCustomColumns}
              currency={currency}
            />
          </section>

          {/* 05. Base Pricing */}
          <section id="sec-pricing" className="admin-card space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[var(--admin-green)]" />
              <h2 className="text-[16px] font-medium">05. Base Pricing & Margin Calculator</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">Cost ({currency})</label>
                <input type="number" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 text-[13.5px]" />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">Regular Price ({currency})</label>
                <input type="number" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 text-[13.5px]" />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">Compare-at Price</label>
                <input type="number" value={compareAtPrice} onChange={(e) => setCompareAtPrice(e.target.value)} placeholder="Optional" className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 text-[13.5px]" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {[50, 60, 65].map((m) => (
                <button key={m} type="button" onClick={() => cost > 0 && setSellingPrice(String(Math.round(cost / (1 - m / 100))))} className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--admin-surface-secondary)] px-3 py-1 text-[11.5px] font-medium hover:bg-[var(--admin-surface-hover)]">
                  <Sparkles className="h-3 w-3" /> Target {m}% margin
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3 rounded-2xl bg-[var(--admin-surface-secondary)] p-4 text-center">
              <div><div className="text-[11px] text-[var(--admin-text-muted)]">Gross Profit</div><div className="admin-tabular mt-0.5 text-[16px] font-medium">{currency} {grossProfit.toLocaleString()}</div></div>
              <div><div className="text-[11px] text-[var(--admin-text-muted)]">Gross Margin</div><div className="admin-tabular mt-0.5 text-[16px] font-medium text-[var(--admin-green-dark)]">{marginPct}%</div></div>
              <div><div className="text-[11px] text-[var(--admin-text-muted)]">Markup</div><div className="admin-tabular mt-0.5 text-[16px] font-medium text-[var(--admin-blue-dark)]">{markupPct}%</div></div>
            </div>
          </section>

          {/* 06. Local Media & Tiptap Rich Description */}
          <section id="sec-media" className="admin-card space-y-4 p-6">
            <h2 className="text-[16px] font-medium">06. Product Media & Rich Description</h2>
            <LocalMediaUploader
              bucket="products"
              productId={productId}
              items={uploadedMedia}
              onUploaded={(item) => setUploadedMedia((prev) => [...prev, item])}
              onRemove={(id) => setUploadedMedia((prev) => prev.filter((x) => x.id !== id))}
            />
            <div className="pt-2">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
                Detailed Product Description
              </label>
              <TiptapDescriptionEditor value={richDescription} onChange={setRichDescription} />
            </div>
          </section>

          {/* 07. Shipping & SEO */}
          <section id="sec-seo" className="admin-card space-y-4 p-6">
            <h2 className="text-[16px] font-medium">07. Package Weight & SEO</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">Packaged Weight (grams)</label>
                <input type="number" value={weightGrams} onChange={(e) => setWeightGrams(e.target.value)} className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 text-[13.5px]" />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">SEO Title</label>
                <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="Optional meta title" className="h-[44px] w-full rounded-[11px] border border-[var(--admin-border)] px-3.5 text-[13.5px]" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">SEO Meta Description</label>
                <textarea value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} rows={2} className="w-full rounded-[11px] border border-[var(--admin-border)] p-3 text-[13px]" />
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Right Summary Sidebar (30%) */}
        <aside className="space-y-4 xl:col-span-4">
          <div className="xl:sticky xl:top-[152px] xl:space-y-4">
            <section className="admin-card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-medium">Product Completeness</h2>
                <span className="admin-tabular text-[18px] font-medium text-[var(--admin-green-dark)]">{completenessPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--admin-surface-secondary)]">
                <div className="h-full rounded-full bg-[#10b83f] transition-all duration-300" style={{ width: `${completenessPct}%` }} />
              </div>
              <ul className="space-y-1.5 pt-1 text-[12.5px]">
                {checklist.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg py-0.5 text-left hover:bg-[var(--admin-surface-secondary)]"
                    >
                      {item.done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--admin-green)]" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" />
                      )}
                      <span className={item.done ? 'text-[var(--admin-text-primary)]' : 'text-[var(--admin-text-muted)]'}>
                        {item.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="admin-card space-y-2.5 p-5 text-[12.5px]">
              <h2 className="text-[14px] font-medium">Live Inventory & Profit Summary</h2>
              <div className="space-y-1.5">
                <div className="flex justify-between"><span className="text-[var(--admin-text-muted)]">Colors / SKUs</span><span className="admin-tabular font-medium">{colorGroups.length} / {allVariantRows.length}</span></div>
                <div className="flex justify-between"><span className="text-[var(--admin-text-muted)]">Total Opening Stock</span><span className="admin-tabular font-medium">{totalVariantStock.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-[var(--admin-text-muted)]">Inventory Cost</span><span className="admin-tabular font-medium">{currency} {totalInventoryCost.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-[var(--admin-text-muted)]">Regular Value</span><span className="admin-tabular font-medium">{currency} {totalRegularValue.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-[var(--admin-text-muted)]">Sale Value</span><span className="admin-tabular font-medium text-[var(--admin-blue-dark)]">{currency} {totalSaleValue.toLocaleString()}</span></div>
                {discountValue > 0 && (
                  <div className="flex justify-between border-t border-[var(--admin-divider)] pt-1.5">
                    <span className="text-[var(--admin-text-muted)]">Effective Unit Price</span>
                    <span className="admin-tabular font-medium text-[var(--admin-green-dark)]">{currency} {discountCalc.salePrice}</span>
                  </div>
                )}
              </div>
            </section>
          </div>
        </aside>
      </div>

      <QuickCreateModal kind={quickCreate} open={quickCreate !== null} onClose={() => setQuickCreate(null)} onCreated={handleQuickCreated} />
    </div>
  );
}
