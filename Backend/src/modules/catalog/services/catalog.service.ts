import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { DashboardCacheService } from '../../dashboard/services/dashboard-cache.service';
import { DashboardGateway } from '../../dashboard/gateways/dashboard.gateway';
import {
  CatalogPricing,
  calculateProductCompleteness,
  canTransitionProductStatus,
  colorDistanceDeltaE,
  evaluateRuleNode,
  formatSku,
  generateVariantCombinations,
  isValidEan13,
  isValidUpca,
  nameSimilarityScore,
  slugify,
  validateComposition,
  type ProductStatus,
  type RuleGroup,
} from '../shared/catalog.algorithms';
import { CATALOG_AI_TOOLS } from '../shared/catalog.tools';
import {
  CATEGORY_FORM_TEMPLATES,
  resolveTemplateKeyFromCategory,
} from '../shared/category-form-schemas';
import type {
  CreateCategoryDto,
  CreateCollectionDto,
  CreateColorDto,
  CreateFabricDto,
  CreateProductDto,
  CreateSizeChartDto,
  CreateSizeDto,
  GenerateVariantsDto,
  ListProductsQueryDto,
  PricingCalculateDto,
  SkuGenerateDto,
  TransitionProductDto,
  UpdateProductDto,
  UpdateVariantDto,
} from '../dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboardCache: DashboardCacheService,
    private readonly dashboardGateway: DashboardGateway,
  ) {}

  private async emitCatalogEvent(
    orgId: string,
    eventType: string,
    aggregateType: string,
    aggregateId: string,
    payload: Record<string, unknown>,
  ) {
    await this.prisma.outboxEvent.create({
      data: {
        organizationId: orgId,
        eventType,
        aggregateType,
        aggregateId,
        payload: payload as Prisma.InputJsonValue,
      },
    });
    await this.dashboardCache.invalidateOrganization(orgId);
    this.dashboardGateway.emitToOrganization(orgId, 'dashboard.updated', {
      eventType,
      aggregateId,
    });
  }

  private async allocateSequence(orgId: string, prefix: string): Promise<number> {
    const seq = await this.prisma.skuSequence.upsert({
      where: { organizationId_prefix: { organizationId: orgId, prefix } },
      update: { lastValue: { increment: 1 } },
      create: { organizationId: orgId, prefix, lastValue: 1 },
    });
    return seq.lastValue;
  }

  private async computeCompletenessForProduct(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { _count: { select: { media: true, variants: { where: { isExcluded: false, archivedAt: null } } } } },
    });
    if (!product) return { score: 0, missing: [] };
    return calculateProductCompleteness({
      name: product.name,
      productCode: product.productCode,
      shortDescription: product.shortDescription,
      primaryCategoryId: product.primaryCategoryId,
      productType: product.productType,
      fabricComposition: product.fabricComposition,
      gsm: product.gsm,
      fitType: product.fitType,
      mediaCount: product._count.media,
      variantCount: product._count.variants,
      sellingPrice: Number(product.sellingPrice),
      costPrice: Number(product.costPrice),
      weightGrams: product.weightGrams ? Number(product.weightGrams) : null,
      sizeChartId: product.sizeChartId,
      seoTitle: product.seoTitle,
      seoDescription: product.seoDescription,
    });
  }

  // ============================================================================
  // STATS & HEALTH
  // ============================================================================
  async getStats(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const [totalProducts, publishedProducts, draftProducts, archivedProducts, totalVariants, categoriesCount, collectionsCount] =
      await Promise.all([
        this.prisma.product.count({ where: { organizationId: orgId, archivedAt: null } }),
        this.prisma.product.count({ where: { organizationId: orgId, status: 'PUBLISHED', archivedAt: null } }),
        this.prisma.product.count({ where: { organizationId: orgId, status: 'DRAFT', archivedAt: null } }),
        this.prisma.product.count({ where: { organizationId: orgId, status: 'ARCHIVED' } }),
        this.prisma.productVariant.count({ where: { organizationId: orgId, isExcluded: false, archivedAt: null } }),
        this.prisma.category.count({ where: { organizationId: orgId, archivedAt: null } }),
        this.prisma.collection.count({ where: { organizationId: orgId, archivedAt: null } }),
      ]);
    return {
      totalProducts,
      publishedProducts,
      draftProducts,
      archivedProducts,
      totalVariants,
      categoriesCount,
      collectionsCount,
    };
  }

  async getHealth(user: AuthenticatedUser) {
    const products = await this.prisma.product.findMany({
      where: { organizationId: user.organizationId, archivedAt: null },
      include: { _count: { select: { media: true, variants: { where: { isExcluded: false, archivedAt: null } } } } },
    });
    const issues: Array<{ productId: string; name: string; severity: 'ERROR' | 'WARN'; issue: string }> = [];
    for (const p of products) {
      if (Number(p.sellingPrice) <= 0) issues.push({ productId: p.id, name: p.name, severity: 'ERROR', issue: 'Selling price is 0' });
      if (p._count.variants === 0) issues.push({ productId: p.id, name: p.name, severity: 'ERROR', issue: 'No sellable variants' });
      if (p._count.media === 0) issues.push({ productId: p.id, name: p.name, severity: 'WARN', issue: 'Missing product media' });
      if (!p.seoTitle || !p.seoDescription) issues.push({ productId: p.id, name: p.name, severity: 'WARN', issue: 'Incomplete SEO metadata' });
      if (!p.primaryCategoryId) issues.push({ productId: p.id, name: p.name, severity: 'WARN', issue: 'Missing primary category' });
    }
    return {
      totalProductsScanned: products.length,
      errorCount: issues.filter((i) => i.severity === 'ERROR').length,
      warningCount: issues.filter((i) => i.severity === 'WARN').length,
      issues: issues.slice(0, 100),
    };
  }

  async findDuplicates(user: AuthenticatedUser, candidateName: string) {
    const products = await this.prisma.product.findMany({
      where: { organizationId: user.organizationId, archivedAt: null },
      select: { id: true, name: true, productCode: true, status: true },
    });
    return products
      .map((p) => ({ ...p, similarity: nameSimilarityScore(candidateName, p.name) }))
      .filter((p) => p.similarity >= 0.35)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 10);
  }

  // ============================================================================
  // PRODUCTS CRUD & LIFECYCLE
  // ============================================================================
  async listProducts(user: AuthenticatedUser, query: ListProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      organizationId: user.organizationId,
      ...(query.status ? { status: query.status as ProductStatus } : { archivedAt: null }),
      ...(query.categoryId ? { primaryCategoryId: query.categoryId } : {}),
      ...(query.productType ? { productType: query.productType as Prisma.ProductWhereInput['productType'] } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search } },
              { productCode: { contains: query.search } },
              { slug: { contains: query.search } },
              { variants: { some: { sku: { contains: query.search } } } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput = {
      [query.sortBy ?? 'updatedAt']: query.sortDir ?? 'desc',
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          primaryCategory: { select: { id: true, name: true, slug: true } },
          brand: { select: { id: true, name: true } },
          media: {
            take: 1,
            orderBy: { position: 'asc' },
            include: { asset: { select: { id: true, derivatives: true, altText: true } } },
          },
          _count: { select: { variants: { where: { isExcluded: false, archivedAt: null } }, media: true } },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: items.map((p) => {
        const primaryAsset = p.media[0]?.asset;
        const derivs = (primaryAsset?.derivatives ?? null) as Record<string, string> | null;
        return {
          ...p,
          thumbnailUrl: derivs?.thumbnail ?? derivs?.small ?? derivs?.medium ?? null,
          primaryImageUrl: derivs?.medium ?? derivs?.small ?? derivs?.thumbnail ?? null,
          costPrice: Number(p.costPrice),
          sellingPrice: Number(p.sellingPrice),
          compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
          marginPercent: CatalogPricing.grossMarginPercent(p.sellingPrice, p.costPrice),
          markupPercent: CatalogPricing.markupPercent(p.sellingPrice, p.costPrice),
          variantCount: p._count.variants,
          mediaCount: p._count.media,
        };
      }),
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async getProduct(user: AuthenticatedUser, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        primaryCategory: true,
        brand: true,
        sizeChart: { include: { measurements: true } },
        options: { include: { values: { orderBy: { position: 'asc' } } }, orderBy: { position: 'asc' } },
        variants: {
          where: { archivedAt: null },
          orderBy: { position: 'asc' },
          include: {
            inventoryBalances: {
              select: {
                warehouseId: true,
                onHand: true,
                reserved: true,
                lowStockThreshold: true,
              },
            },
          },
        },
        media: { include: { asset: true }, orderBy: { position: 'asc' } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 20 },
        revisions: { orderBy: { version: 'desc' }, take: 10 },
        priceHistory: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!product) throw new NotFoundException('Product not found');
    const completeness = await this.computeCompletenessForProduct(product.id);
    return {
      ...product,
      costPrice: Number(product.costPrice),
      sellingPrice: Number(product.sellingPrice),
      compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice) : null,
      grossProfit: Number(CatalogPricing.grossProfit(product.sellingPrice, product.costPrice)),
      marginPercent: CatalogPricing.grossMarginPercent(product.sellingPrice, product.costPrice),
      markupPercent: CatalogPricing.markupPercent(product.sellingPrice, product.costPrice),
      completeness,
    };
  }

  async createProduct(user: AuthenticatedUser, dto: CreateProductDto) {
    if (dto.fabricComposition?.length) {
      const comp = validateComposition(dto.fabricComposition);
      if (!comp.valid) throw new BadRequestException(comp.errors.join('; '));
    }

    const seq = await this.allocateSequence(user.organizationId, 'PROD');
    const productCode = dto.productCode?.trim() || `FRM-PRD-${String(seq).padStart(4, '0')}`;
    const slug = dto.slug?.trim() || `${slugify(dto.name)}-${seq}`;

    const created = await this.prisma.product.create({
      data: {
        organizationId: user.organizationId,
        brandId: dto.brandId ?? null,
        templateId: dto.templateId ?? null,
        primaryCategoryId: dto.primaryCategoryId ?? null,
        sizeChartId: dto.sizeChartId ?? null,
        productCode,
        name: dto.name.trim(),
        slug,
        productType: (dto.productType ?? 'CLOTHING') as Prisma.ProductCreateInput['productType'],
        shortDescription: dto.shortDescription,
        description: dto.description,
        gender: dto.gender,
        season: dto.season,
        occasion: dto.occasion,
        fitType: dto.fitType,
        gsm: dto.gsm,
        fabricComposition: dto.fabricComposition as Prisma.InputJsonValue | undefined,
        costPrice: dto.costPrice ?? 0,
        sellingPrice: dto.sellingPrice ?? 0,
        compareAtPrice: dto.compareAtPrice,
        currency: dto.currency ?? 'PKR',
        weightGrams: dto.weightGrams,
        seoTitle: dto.seoTitle,
        seoDescription: dto.seoDescription,
        isFeatured: dto.isFeatured ?? false,
        isNewArrival: dto.isNewArrival ?? false,
        createdById: user.id,
        updatedById: user.id,
      },
    });

    const completeness = await this.computeCompletenessForProduct(created.id);
    await this.prisma.product.update({
      where: { id: created.id },
      data: { completenessScore: completeness.score },
    });

    await this.emitCatalogEvent(user.organizationId, 'product.created', 'Product', created.id, {
      productCode,
      name: created.name,
    });
    return this.getProduct(user, created.id);
  }

  async updateProduct(user: AuthenticatedUser, id: string, dto: UpdateProductDto) {
    const existing = await this.prisma.product.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!existing) throw new NotFoundException('Product not found');

    if (dto.expectedVersion !== undefined && dto.expectedVersion !== existing.version) {
      throw new ConflictException(
        `Version conflict: expected v${dto.expectedVersion}, current is v${existing.version}`,
      );
    }

    if (dto.fabricComposition?.length) {
      const comp = validateComposition(dto.fabricComposition);
      if (!comp.valid) throw new BadRequestException(comp.errors.join('; '));
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.slug !== undefined ? { slug: slugify(dto.slug) } : {}),
        ...(dto.productType !== undefined ? { productType: dto.productType as Prisma.ProductUpdateInput['productType'] } : {}),
        ...(dto.primaryCategoryId !== undefined ? { primaryCategoryId: dto.primaryCategoryId } : {}),
        ...(dto.sizeChartId !== undefined ? { sizeChartId: dto.sizeChartId } : {}),
        ...(dto.shortDescription !== undefined ? { shortDescription: dto.shortDescription } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.season !== undefined ? { season: dto.season } : {}),
        ...(dto.fitType !== undefined ? { fitType: dto.fitType } : {}),
        ...(dto.gsm !== undefined ? { gsm: dto.gsm } : {}),
        ...(dto.fabricComposition !== undefined
          ? { fabricComposition: dto.fabricComposition as Prisma.InputJsonValue }
          : {}),
        ...(dto.costPrice !== undefined ? { costPrice: dto.costPrice } : {}),
        ...(dto.sellingPrice !== undefined ? { sellingPrice: dto.sellingPrice } : {}),
        ...(dto.compareAtPrice !== undefined ? { compareAtPrice: dto.compareAtPrice } : {}),
        ...(dto.weightGrams !== undefined ? { weightGrams: dto.weightGrams } : {}),
        ...(dto.seoTitle !== undefined ? { seoTitle: dto.seoTitle } : {}),
        ...(dto.seoDescription !== undefined ? { seoDescription: dto.seoDescription } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.isNewArrival !== undefined ? { isNewArrival: dto.isNewArrival } : {}),
        version: { increment: 1 },
        updatedById: user.id,
      },
    });

    if (dto.sellingPrice !== undefined && Number(dto.sellingPrice) !== Number(existing.sellingPrice)) {
      await this.prisma.priceHistory.create({
        data: {
          productId: id,
          currency: existing.currency,
          previousPrice: existing.sellingPrice,
          newPrice: dto.sellingPrice,
          actorId: user.id,
          source: 'MANUAL',
          reason: 'Product editor price update',
        },
      });
    }

    const completeness = await this.computeCompletenessForProduct(id);
    await this.prisma.product.update({
      where: { id },
      data: { completenessScore: completeness.score },
    });

    await this.emitCatalogEvent(user.organizationId, 'product.updated', 'Product', id, {
      version: updated.version,
    });
    return this.getProduct(user, id);
  }

  async deleteProduct(user: AuthenticatedUser, id: string) {
    const existing = await this.prisma.product.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!existing) throw new NotFoundException('Product not found');
    await this.prisma.product.delete({ where: { id } });
    await this.emitCatalogEvent(user.organizationId, 'product.deleted', 'Product', id, {});
    return { deleted: true, id };
  }

  async duplicateProduct(user: AuthenticatedUser, id: string) {
    const source = await this.prisma.product.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!source) throw new NotFoundException('Product not found');
    return this.createProduct(user, {
      name: `${source.name} (Copy)`,
      productType: source.productType,
      brandId: source.brandId ?? undefined,
      primaryCategoryId: source.primaryCategoryId ?? undefined,
      sizeChartId: source.sizeChartId ?? undefined,
      shortDescription: source.shortDescription ?? undefined,
      description: source.description ?? undefined,
      gender: source.gender ?? undefined,
      season: source.season ?? undefined,
      fitType: source.fitType ?? undefined,
      gsm: source.gsm ?? undefined,
      fabricComposition: (source.fabricComposition as Array<{ material: string; percent: number }>) ?? undefined,
      costPrice: Number(source.costPrice),
      sellingPrice: Number(source.sellingPrice),
      currency: source.currency,
      weightGrams: source.weightGrams ? Number(source.weightGrams) : undefined,
    });
  }

  async validateForPublish(user: AuthenticatedUser, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, organizationId: user.organizationId },
      include: { _count: { select: { media: true, variants: { where: { isExcluded: false, archivedAt: null } } } } },
    });
    if (!product) throw new NotFoundException('Product not found');

    const errors: Array<{ field: string; message: string }> = [];
    const warnings: Array<{ field: string; message: string }> = [];

    if (!product.name.trim()) errors.push({ field: 'name', message: 'Product name is required' });
    if (Number(product.sellingPrice) <= 0) errors.push({ field: 'sellingPrice', message: 'Selling price must be greater than 0' });
    if (!product.primaryCategoryId) warnings.push({ field: 'primaryCategoryId', message: 'No primary category assigned' });
    if (product._count.variants === 0) warnings.push({ field: 'variants', message: 'No sellable variants generated yet' });
    if (product._count.media === 0) warnings.push({ field: 'media', message: 'No product media uploaded' });
    if (!product.seoTitle || !product.seoDescription) warnings.push({ field: 'seo', message: 'SEO title or description missing' });

    const completeness = await this.computeCompletenessForProduct(id);
    return {
      canPublish: errors.length === 0,
      errors,
      warnings,
      completeness,
    };
  }

  async transitionStatus(
    user: AuthenticatedUser,
    id: string,
    target: ProductStatus,
    dto: TransitionProductDto,
  ) {
    const existing = await this.prisma.product.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!existing) throw new NotFoundException('Product not found');

    if (!canTransitionProductStatus(existing.status as ProductStatus, target)) {
      throw new BadRequestException(`Invalid transition from ${existing.status} to ${target}`);
    }

    if (target === 'PUBLISHED') {
      const check = await this.validateForPublish(user, id);
      if (!check.canPublish) {
        throw new BadRequestException(
          `Cannot publish product: ${check.errors.map((e) => e.message).join('; ')}`,
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.product.update({
        where: { id },
        data: {
          status: target,
          version: { increment: 1 },
          updatedById: user.id,
          ...(target === 'PUBLISHED' ? { publishedAt: new Date(), archivedAt: null } : {}),
          ...(target === 'ARCHIVED' ? { archivedAt: new Date() } : {}),
          ...(target === 'DRAFT' ? { archivedAt: null } : {}),
          ...(target === 'SCHEDULED' && dto.scheduledPublishAt
            ? { scheduledPublishAt: new Date(dto.scheduledPublishAt) }
            : {}),
        },
      });
      await tx.productStatusHistory.create({
        data: {
          productId: id,
          previousStatus: existing.status,
          newStatus: target,
          actorId: user.id,
          reason: dto.reason,
          productVersion: p.version,
        },
      });
      return p;
    });

    await this.emitCatalogEvent(
      user.organizationId,
      `product.${target.toLowerCase()}`,
      'Product',
      id,
      { previousStatus: existing.status, newStatus: target },
    );
    return updated;
  }

  // ============================================================================
  // VARIANTS ENGINE
  // ============================================================================
  async previewVariants(user: AuthenticatedUser, productId: string, dto: GenerateVariantsDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, organizationId: user.organizationId },
    });
    if (!product) throw new NotFoundException('Product not found');

    const axes = dto.axes.map((a) => ({
      name: a.name,
      code: a.code,
      values: a.values.map((v) => ({
        id: `${a.code}:${v.code}`.toLowerCase(),
        label: v.label,
        code: v.code,
        swatchHex: v.swatchHex,
      })),
    }));

    return generateVariantCombinations(axes, new Set(), dto.excludedPairs ?? []);
  }

  async generateVariants(user: AuthenticatedUser, productId: string, dto: GenerateVariantsDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, organizationId: user.organizationId },
      include: { variants: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const axes = dto.axes.map((a) => ({
      name: a.name,
      code: a.code,
      values: a.values.map((v) => ({
        id: `${a.code}:${v.code}`.toLowerCase(),
        label: v.label,
        code: v.code,
        swatchHex: v.swatchHex,
      })),
    }));

    const plan = generateVariantCombinations(axes, new Set(), dto.excludedPairs ?? []);
    const existingBySig = new Map(product.variants.map((v) => [v.combinationSignature, v]));

    let createdCount = 0;
    let preservedCount = 0;

    for (let i = 0; i < plan.combinations.length; i++) {
      const combo = plan.combinations[i];
      const existing = existingBySig.get(combo.signature);
      if (existing) {
        preservedCount++;
        if (existing.isExcluded !== combo.isExcluded) {
          await this.prisma.productVariant.update({
            where: { id: existing.id },
            data: { isExcluded: combo.isExcluded, isActive: !combo.isExcluded },
          });
        }
        continue;
      }

      const seq = await this.allocateSequence(user.organizationId, `SKU-${product.productCode}`);
      const sku = formatSku({
        brand: 'FRM',
        category: dto.categoryCode ?? 'APP',
        style: product.productCode.slice(-6),
        color: combo.optionCodes['color'] ?? combo.optionCodes['Color'],
        size: combo.optionCodes['size'] ?? combo.optionCodes['Size'],
        sequence: seq,
      });

      await this.prisma.productVariant.create({
        data: {
          organizationId: user.organizationId,
          productId,
          combinationSignature: combo.signature,
          title: combo.title,
          sku,
          costPrice: product.costPrice,
          sellingPrice: product.sellingPrice,
          compareAtPrice: product.compareAtPrice,
          isActive: !combo.isExcluded,
          isExcluded: combo.isExcluded,
          position: i,
        },
      });
      createdCount++;
    }

    const completeness = await this.computeCompletenessForProduct(productId);
    await this.prisma.product.update({
      where: { id: productId },
      data: { completenessScore: completeness.score },
    });

    await this.emitCatalogEvent(user.organizationId, 'variant.generated', 'Product', productId, {
      createdCount,
      preservedCount,
      totalProjected: plan.totalProjected,
      activeCount: plan.activeCount,
    });

    return {
      totalProjected: plan.totalProjected,
      activeCount: plan.activeCount,
      createdCount,
      preservedCount,
      variants: await this.prisma.productVariant.findMany({
        where: { productId, archivedAt: null },
        orderBy: { position: 'asc' },
      }),
    };
  }

  async listVariants(user: AuthenticatedUser, productId?: string) {
    return this.prisma.productVariant.findMany({
      where: {
        organizationId: user.organizationId,
        archivedAt: null,
        ...(productId ? { productId } : {}),
      },
      include: { product: { select: { id: true, name: true, productCode: true } } },
      orderBy: [{ productId: 'asc' }, { position: 'asc' }],
      take: 250,
    });
  }

  async updateVariant(user: AuthenticatedUser, variantId: string, dto: UpdateVariantDto) {
    const existing = await this.prisma.productVariant.findFirst({
      where: { id: variantId, organizationId: user.organizationId },
    });
    if (!existing) throw new NotFoundException('Variant not found');
    return this.prisma.productVariant.update({
      where: { id: variantId },
      data: {
        ...(dto.sku !== undefined ? { sku: dto.sku.trim().toUpperCase() } : {}),
        ...(dto.barcode !== undefined ? { barcode: dto.barcode } : {}),
        ...(dto.costPrice !== undefined ? { costPrice: dto.costPrice } : {}),
        ...(dto.sellingPrice !== undefined ? { sellingPrice: dto.sellingPrice } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.isExcluded !== undefined ? { isExcluded: dto.isExcluded } : {}),
        ...(dto.metadata !== undefined ? { metadata: dto.metadata as Prisma.InputJsonValue } : {}),
      },
    });
  }

  // ============================================================================
  // CATEGORIES (Closure Table + Cycle Prevention)
  // ============================================================================
  async listCategories(user: AuthenticatedUser) {
    return this.prisma.category.findMany({
      where: { organizationId: user.organizationId, archivedAt: null },
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { primaryProducts: true, children: true } },
      },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
    });
  }

  async createCategory(user: AuthenticatedUser, dto: CreateCategoryDto) {
    if (dto.parentId) {
      const parent = await this.prisma.category.findFirst({
        where: { id: dto.parentId, organizationId: user.organizationId },
      });
      if (!parent) throw new NotFoundException('Parent category not found');
    }

    const baseSlug = slugify(dto.slug ?? dto.name);
    const created = await this.prisma.$transaction(async (tx) => {
      const cat = await tx.category.create({
        data: {
          organizationId: user.organizationId,
          parentId: dto.parentId ?? null,
          name: dto.name.trim(),
          slug: baseSlug,
          code: dto.code?.toUpperCase(),
          description: dto.description,
        },
      });

      // Self closure
      await tx.categoryClosure.create({
        data: { ancestorId: cat.id, descendantId: cat.id, depth: 0 },
      });

      // Ancestor closures
      if (dto.parentId) {
        const ancestors = await tx.categoryClosure.findMany({
          where: { descendantId: dto.parentId },
        });
        for (const anc of ancestors) {
          await tx.categoryClosure.create({
            data: { ancestorId: anc.ancestorId, descendantId: cat.id, depth: anc.depth + 1 },
          });
        }
      }
      return cat;
    });

    await this.emitCatalogEvent(user.organizationId, 'category.created', 'Category', created.id, {
      name: created.name,
    });
    return created;
  }

  async moveCategory(user: AuthenticatedUser, id: string, newParentId: string | null) {
    const cat = await this.prisma.category.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!cat) throw new NotFoundException('Category not found');

    if (newParentId === id) {
      throw new BadRequestException('A category cannot be its own parent');
    }

    if (newParentId) {
      const isDescendant = await this.prisma.categoryClosure.findUnique({
        where: { ancestorId_descendantId: { ancestorId: id, descendantId: newParentId } },
      });
      if (isDescendant) {
        throw new BadRequestException('Circular category movement blocked: target is a descendant');
      }
    }

    return this.prisma.category.update({
      where: { id },
      data: { parentId: newParentId },
    });
  }

  // ============================================================================
  // COLLECTIONS & SMART RULE AST
  // ============================================================================
  async listCollections(user: AuthenticatedUser) {
    return this.prisma.collection.findMany({
      where: { organizationId: user.organizationId, archivedAt: null },
      include: { _count: { select: { products: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createCollection(user: AuthenticatedUser, dto: CreateCollectionDto) {
    const created = await this.prisma.collection.create({
      data: {
        organizationId: user.organizationId,
        name: dto.name.trim(),
        slug: slugify(dto.slug ?? dto.name),
        type: (dto.type ?? 'MANUAL') as Prisma.CollectionCreateInput['type'],
        description: dto.description,
        ruleAst: dto.ruleAst as Prisma.InputJsonValue | undefined,
      },
    });
    await this.emitCatalogEvent(user.organizationId, 'collection.created', 'Collection', created.id, {
      name: created.name,
      type: created.type,
    });
    return created;
  }

  async evaluateCollection(user: AuthenticatedUser, id: string, commit = false) {
    const collection = await this.prisma.collection.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!collection) throw new NotFoundException('Collection not found');

    const rule = collection.ruleAst as RuleGroup | null;
    if (!rule) return { matchedCount: 0, matchedProducts: [] };

    const products = await this.prisma.product.findMany({
      where: { organizationId: user.organizationId, archivedAt: null },
    });

    const matched = products.filter((p) =>
      evaluateRuleNode(rule, {
        status: p.status,
        productType: p.productType,
        season: p.season,
        gender: p.gender,
        sellingPrice: Number(p.sellingPrice),
        costPrice: Number(p.costPrice),
        gsm: p.gsm,
        fitType: p.fitType,
        primaryCategoryId: p.primaryCategoryId,
        isFeatured: p.isFeatured,
        isNewArrival: p.isNewArrival,
        name: p.name,
      }),
    );

    if (commit) {
      await this.prisma.$transaction(async (tx) => {
        await tx.collectionProduct.deleteMany({
          where: { collectionId: id, source: 'SMART' },
        });
        for (let i = 0; i < matched.length; i++) {
          await tx.collectionProduct.upsert({
            where: { collectionId_productId: { collectionId: id, productId: matched[i].id } },
            update: { position: i },
            create: { collectionId: id, productId: matched[i].id, position: i, source: 'SMART' },
          });
        }
      });
    }

    return {
      matchedCount: matched.length,
      matchedProducts: matched.map((p) => ({ id: p.id, name: p.name, productCode: p.productCode, sellingPrice: Number(p.sellingPrice) })),
    };
  }

  // ============================================================================
  // FASHION LIBRARIES: Colors, Sizes, Fabrics, Size Charts, Templates
  // ============================================================================
  async listColors(user: AuthenticatedUser) {
    return this.prisma.color.findMany({ where: { organizationId: user.organizationId }, orderBy: { name: 'asc' } });
  }

  async createColor(user: AuthenticatedUser, dto: CreateColorDto) {
    const existing = await this.prisma.color.findMany({ where: { organizationId: user.organizationId } });
    const similar = existing
      .map((c) => ({ name: c.name, hex: c.hex, deltaE: colorDistanceDeltaE(dto.hex, c.hex) }))
      .filter((c) => c.deltaE < 8);
    const created = await this.prisma.color.create({
      data: {
        organizationId: user.organizationId,
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
        family: dto.family.trim(),
        hex: dto.hex.trim().toUpperCase(),
      },
    });
    return { ...created, similarExisting: similar };
  }

  async listSizes(user: AuthenticatedUser) {
    return this.prisma.size.findMany({ where: { organizationId: user.organizationId }, orderBy: { position: 'asc' } });
  }

  async createSize(user: AuthenticatedUser, dto: CreateSizeDto) {
    return this.prisma.size.create({
      data: {
        organizationId: user.organizationId,
        label: dto.label.trim(),
        code: dto.code.trim().toUpperCase(),
        sizeGroup: dto.sizeGroup ?? 'ALPHA',
        position: dto.position ?? 0,
      },
    });
  }

  async listFabrics(user: AuthenticatedUser) {
    return this.prisma.fabric.findMany({ where: { organizationId: user.organizationId }, orderBy: { name: 'asc' } });
  }

  async createFabric(user: AuthenticatedUser, dto: CreateFabricDto) {
    const check = validateComposition(dto.composition);
    if (!check.valid) throw new BadRequestException(check.errors.join('; '));
    return this.prisma.fabric.create({
      data: {
        organizationId: user.organizationId,
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
        composition: dto.composition as Prisma.InputJsonValue,
        gsm: dto.gsm,
        season: dto.season,
        weave: dto.weave,
      },
    });
  }

  async listSizeCharts(user: AuthenticatedUser) {
    return this.prisma.sizeChart.findMany({
      where: { organizationId: user.organizationId },
      include: { measurements: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSizeChart(user: AuthenticatedUser, dto: CreateSizeChartDto) {
    return this.prisma.sizeChart.create({
      data: {
        organizationId: user.organizationId,
        name: dto.name.trim(),
        categoryHint: dto.categoryHint,
        measurementType: dto.measurementType ?? 'GARMENT',
        measurements: {
          create: dto.measurements.map((m) => ({
            sizeLabel: m.sizeLabel,
            dimension: m.dimension,
            valueCm: m.valueCm,
            toleranceCm: m.toleranceCm,
          })),
        },
      },
      include: { measurements: true },
    });
  }

  // ============================================================================
  // PRICING, SKU, BARCODE & AI TOOLS
  // ============================================================================
  calculatePricing(dto: PricingCalculateDto) {
    let sellingPrice = dto.sellingPrice;
    if (sellingPrice === undefined && dto.targetMarginPercent !== undefined) {
      sellingPrice = Number(CatalogPricing.sellingPriceFromMargin(dto.costPrice, dto.targetMarginPercent));
    } else if (sellingPrice === undefined && dto.targetMarkupPercent !== undefined) {
      sellingPrice = Number(CatalogPricing.sellingPriceFromMarkup(dto.costPrice, dto.targetMarkupPercent));
    }
    const sp = sellingPrice ?? 0;
    return {
      costPrice: dto.costPrice,
      sellingPrice: sp,
      grossProfit: Number(CatalogPricing.grossProfit(sp, dto.costPrice)),
      grossMarginPercent: CatalogPricing.grossMarginPercent(sp, dto.costPrice),
      markupPercent: CatalogPricing.markupPercent(sp, dto.costPrice),
    };
  }

  async generateSku(user: AuthenticatedUser, dto: SkuGenerateDto) {
    const prefix = [dto.brand ?? 'FRM', dto.category ?? 'GEN', dto.style ?? 'STY']
      .join('-')
      .toUpperCase();
    const seq = await this.allocateSequence(user.organizationId, prefix);
    return { sku: formatSku({ ...dto, sequence: seq }), sequence: seq };
  }

  validateBarcode(code: string) {
    return {
      code,
      isValidEan13: isValidEan13(code),
      isValidUpca: isValidUpca(code),
    };
  }

  getAiTools() {
    return { tools: CATALOG_AI_TOOLS, count: CATALOG_AI_TOOLS.length };
  }

  // ============================================================================
  // DYNAMIC PRODUCT FORM SCHEMA & QUICK-CREATE BRANDS / TAGS
  // ============================================================================
  async listBrands(user: AuthenticatedUser) {
    return this.prisma.brand.findMany({
      where: { organizationId: user.organizationId, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createBrand(user: AuthenticatedUser, body: { name: string; description?: string }) {
    const slug = slugify(body.name);
    return this.prisma.brand.upsert({
      where: { organizationId_slug: { organizationId: user.organizationId, slug } },
      update: {},
      create: {
        organizationId: user.organizationId,
        name: body.name.trim(),
        slug,
        description: body.description,
      },
    });
  }

  async listTags(user: AuthenticatedUser) {
    return this.prisma.tag.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { name: 'asc' },
    });
  }

  async createTag(user: AuthenticatedUser, body: { name: string }) {
    const slug = slugify(body.name);
    return this.prisma.tag.upsert({
      where: { organizationId_slug: { organizationId: user.organizationId, slug } },
      update: {},
      create: {
        organizationId: user.organizationId,
        name: body.name.trim(),
        slug,
      },
    });
  }

  async resolveProductFormSchema(user: AuthenticatedUser, categoryId?: string) {
    if (!categoryId) {
      return {
        schemaVersion: 2,
        category: null,
        template: CATEGORY_FORM_TEMPLATES.tshirt,
        allTemplates: Object.keys(CATEGORY_FORM_TEMPLATES),
      };
    }

    const cat = await this.prisma.category.findFirst({
      where: { id: categoryId, organizationId: user.organizationId },
      include: { parent: { include: { parent: true } } },
    });
    if (!cat) {
      return {
        schemaVersion: 2,
        category: null,
        template: CATEGORY_FORM_TEMPLATES.tshirt,
        allTemplates: Object.keys(CATEGORY_FORM_TEMPLATES),
      };
    }

    const fullPath = [cat.parent?.parent?.name, cat.parent?.name, cat.name]
      .filter(Boolean)
      .join(' ');
    const templateKey = resolveTemplateKeyFromCategory(fullPath, cat.slug);
    return {
      schemaVersion: 2,
      category: {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        path: [cat.parent?.parent?.name, cat.parent?.name, cat.name].filter(Boolean),
      },
      template: CATEGORY_FORM_TEMPLATES[templateKey],
      allTemplates: Object.keys(CATEGORY_FORM_TEMPLATES),
    };
  }
}
