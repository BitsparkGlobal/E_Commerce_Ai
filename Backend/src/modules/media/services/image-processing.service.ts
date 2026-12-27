import { Injectable } from '@nestjs/common';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { LocalStorageService } from './local-storage.service';

export interface DerivativeSpec {
  key: 'thumbnail' | 'small' | 'medium' | 'large' | 'zoom';
  width: number;
  quality: number;
}

export const IMAGE_DERIVATIVE_SPECS: readonly DerivativeSpec[] = [
  { key: 'thumbnail', width: 150, quality: 75 },
  { key: 'small', width: 320, quality: 78 },
  { key: 'medium', width: 600, quality: 82 },
  { key: 'large', width: 1200, quality: 85 },
  { key: 'zoom', width: 2000, quality: 88 },
];

export interface GeneratedDerivative {
  key: string;
  format: 'webp';
  width: number;
  height: number;
  sizeBytes: number;
  relativePath: string;
  publicUrl: string;
}

@Injectable()
export class ImageProcessingService {
  constructor(private readonly storage: LocalStorageService) {}

  async generateWebpDerivatives(params: {
    originalRelativePath: string;
    outputDirRelative: string;
  }): Promise<{
    width: number;
    height: number;
    derivatives: GeneratedDerivative[];
    totalDerivativeBytes: number;
    processingMs: number;
  }> {
    const started = performance.now();
    const originalAbs = this.storage.resolveSafe(params.originalRelativePath);
    const meta = await sharp(originalAbs).rotate().metadata();
    const origWidth = meta.width ?? 0;
    const origHeight = meta.height ?? 0;

    const derivatives: GeneratedDerivative[] = [];
    let totalDerivativeBytes = 0;

    for (const spec of IMAGE_DERIVATIVE_SPECS) {
      const targetRel = path.posix.join(params.outputDirRelative.replace(/\\/g, '/'), `${spec.key}.webp`);
      const targetAbs = this.storage.resolveSafe(targetRel);
      await this.storage.ensureParentDir(targetAbs);

      await sharp(originalAbs)
        .rotate()
        .resize({ width: spec.width, withoutEnlargement: true })
        .toColorspace('srgb')
        .webp({ quality: spec.quality })
        .toFile(targetAbs);

      const outMeta = await sharp(targetAbs).metadata();
      const s = await stat(targetAbs);
      totalDerivativeBytes += s.size;

      // URL maps cleanly through NestJS/Nginx /media -> storage/uploads/
      const urlSuffix = targetRel.replace(/^uploads\//, '');
      derivatives.push({
        key: spec.key,
        format: 'webp',
        width: outMeta.width ?? Math.min(origWidth, spec.width),
        height: outMeta.height ?? origHeight,
        sizeBytes: s.size,
        relativePath: targetRel,
        publicUrl: `/api/v1/media/public/${urlSuffix}`,
      });
    }

    return {
      width: origWidth,
      height: origHeight,
      derivatives,
      totalDerivativeBytes,
      processingMs: Math.round(performance.now() - started),
    };
  }
}
