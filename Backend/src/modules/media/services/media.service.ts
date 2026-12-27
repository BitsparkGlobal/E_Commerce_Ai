import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { ImageProcessingService } from './image-processing.service';
import { LocalStorageService } from './local-storage.service';

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const ALLOWED_BUCKETS = new Set([
  'products',
  'categories',
  'collections',
  'brands',
  'banners',
  'descriptions',
  'avatars',
]);

@Injectable()
export class MediaService {
  private readonly maxImageBytes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: LocalStorageService,
    private readonly images: ImageProcessingService,
    private readonly config: ConfigService,
  ) {
    this.maxImageBytes = Number(this.config.get('MEDIA_MAX_IMAGE_MB', 15)) * 1024 * 1024;
  }

  private sanitizeFilename(raw: string): string {
    return raw.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120) || 'image';
  }

  async uploadImage(params: {
    user: AuthenticatedUser;
    stream: Readable;
    filename: string;
    mimeType: string;
    bucket?: string;
    productId?: string;
    altText?: string;
  }) {
    const mime = params.mimeType.toLowerCase();
    if (!ALLOWED_IMAGE_MIME.has(mime)) {
      throw new BadRequestException(
        `Unsupported file type "${mime}". Allowed: JPG, PNG, WebP, AVIF.`,
      );
    }

    const bucket = params.bucket && ALLOWED_BUCKETS.has(params.bucket) ? params.bucket : 'products';
    const ext = EXT_BY_MIME[mime] ?? 'jpg';
    const tempRel = `temporary/${randomUUID()}.${ext}`;

    // 1. Stream directly to temporary storage with live SHA-256 hash
    const savedTemp = await this.storage.saveStreamWithHash(
      params.stream,
      tempRel,
      this.maxImageBytes,
    );

    if (savedTemp.sizeBytes === 0) {
      await this.storage.removeFile(tempRel);
      throw new BadRequestException('Uploaded file is empty');
    }

    // 2. Organization-scoped SHA-256 deduplication
    const duplicate = await this.prisma.mediaAsset.findFirst({
      where: {
        organizationId: params.user.organizationId,
        checksumSha256: savedTemp.checksumSha256,
        status: 'READY',
      },
    });

    if (duplicate) {
      await this.storage.removeFile(tempRel);
      if (params.productId) {
        await this.attachToProduct(params.productId, duplicate.id, params.user.organizationId);
      }
      return { asset: duplicate, deduplicated: true };
    }

    // 3. Move to private originals folder (never publicly exposed)
    const assetId = randomUUID();
    const originalRel = `private/originals/${params.user.organizationId}/${assetId}/original.${ext}`;
    await this.storage.moveFile(tempRel, originalRel);

    // 4. Generate versioned WebP derivatives via Sharp
    const outputDirRel = `uploads/${bucket}/${params.user.organizationId}/${assetId}/v1`;
    let processed;
    try {
      processed = await this.images.generateWebpDerivatives({
        originalRelativePath: originalRel,
        outputDirRelative: outputDirRel,
      });
    } catch {
      await this.storage.removeFile(originalRel);
      throw new BadRequestException('Invalid or corrupted image file');
    }

    const medium = processed.derivatives.find((d) => d.key === 'medium') ?? processed.derivatives[0];
    const thumb = processed.derivatives.find((d) => d.key === 'thumbnail') ?? medium;
    const derivMap: Record<string, string> = {};
    for (const d of processed.derivatives) {
      derivMap[d.key] = d.publicUrl;
    }

    // 5. Persist metadata only (no base64 in MySQL!)
    const asset = await this.prisma.mediaAsset.create({
      data: {
        id: assetId,
        organizationId: params.user.organizationId,
        filename: this.sanitizeFilename(params.filename),
        mimeType: mime,
        sizeBytes: savedTemp.sizeBytes,
        checksumSha256: savedTemp.checksumSha256,
        storageKey: originalRel,
        publicUrl: medium?.publicUrl ?? thumb?.publicUrl ?? '',
        width: processed.width,
        height: processed.height,
        altText: params.altText,
        status: 'READY',
        derivatives: derivMap as Prisma.InputJsonValue,
        metadata: {
          bucket,
          version: 1,
          processingMs: processed.processingMs,
          totalDerivativeBytes: processed.totalDerivativeBytes,
          derivativeDetails: processed.derivatives.map((d) => ({
            key: d.key,
            width: d.width,
            height: d.height,
            sizeBytes: d.sizeBytes,
          })),
        } as Prisma.InputJsonValue,
      },
    });

    if (params.productId) {
      await this.attachToProduct(params.productId, asset.id, params.user.organizationId);
    }

    return {
      asset,
      deduplicated: false,
      processingMs: processed.processingMs,
      totalDerivativeBytes: processed.totalDerivativeBytes,
    };
  }

  async attachToProduct(productId: string, assetId: string, organizationId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, organizationId },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const count = await this.prisma.productMedia.count({ where: { productId } });
    return this.prisma.productMedia.upsert({
      where: { productId_assetId: { productId, assetId } },
      update: {},
      create: {
        productId,
        assetId,
        position: count,
        isFeatured: count === 0,
      },
    });
  }

  async reorderProductMedia(user: AuthenticatedUser, productId: string, assetIds: string[]) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, organizationId: user.organizationId },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    await this.prisma.$transaction(
      assetIds.map((assetId, idx) =>
        this.prisma.productMedia.updateMany({
          where: { productId, assetId },
          data: { position: idx, isFeatured: idx === 0 },
        }),
      ),
    );
    return { reordered: assetIds.length };
  }

  async listAssets(user: AuthenticatedUser, limit = 60) {
    return this.prisma.mediaAsset.findMany({
      where: { organizationId: user.organizationId },
      include: { _count: { select: { productLinks: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async getStorageStats(user: AuthenticatedUser) {
    const [disk, uploadsStats, originalsStats, totalAssets, readyAssets, failedAssets, agg] =
      await Promise.all([
        this.storage.getDiskInfo(),
        this.storage.getDirectoryBytes('uploads'),
        this.storage.getDirectoryBytes('private/originals'),
        this.prisma.mediaAsset.count({ where: { organizationId: user.organizationId } }),
        this.prisma.mediaAsset.count({ where: { organizationId: user.organizationId, status: 'READY' } }),
        this.prisma.mediaAsset.count({ where: { organizationId: user.organizationId, status: 'FAILED' } }),
        this.prisma.mediaAsset.aggregate({
          where: { organizationId: user.organizationId },
          _sum: { sizeBytes: true },
        }),
      ]);

    const largest = await this.prisma.mediaAsset.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { sizeBytes: 'desc' },
      take: 5,
      select: { id: true, filename: true, sizeBytes: true, mimeType: true, publicUrl: true },
    });

    return {
      driver: 'local',
      storageRoot: 'Backend/storage',
      disk,
      uploads: uploadsStats,
      originals: originalsStats,
      assets: {
        total: totalAssets,
        ready: readyAssets,
        failed: failedAssets,
        totalOriginalBytes: agg._sum.sizeBytes ?? 0,
      },
      largestFiles: largest,
      videoProcessor: { ffmpegAvailable: false, status: 'not_installed_on_host' },
    };
  }

  async dryRunCleanup() {
    const expiredTemp = await this.storage.listExpiredTempFiles(
      Number(this.config.get('MEDIA_TEMP_TTL_HOURS', 24)),
    );
    return {
      dryRun: true,
      expiredTempFiles: expiredTemp,
      reclaimableBytes: expiredTemp.reduce((acc, f) => acc + f.sizeBytes, 0),
    };
  }

  async deleteAsset(user: AuthenticatedUser, id: string) {
    const asset = await this.prisma.mediaAsset.findFirst({
      where: { id, organizationId: user.organizationId },
      include: { _count: { select: { productLinks: true } } },
    });
    if (!asset) throw new NotFoundException('Media asset not found');
    if (asset._count.productLinks > 0) {
      throw new BadRequestException(
        `Asset is still referenced by ${asset._count.productLinks} product(s). Detach before deleting.`,
      );
    }
    await this.storage.removeFile(asset.storageKey);
    await this.prisma.mediaAsset.delete({ where: { id } });
    return { deleted: true, id };
  }
}
