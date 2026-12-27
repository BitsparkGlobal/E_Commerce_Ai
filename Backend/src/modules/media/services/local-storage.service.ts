import { BadRequestException, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, stat, statfs, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { Readable } from 'node:stream';

const REQUIRED_DIRS = [
  'uploads/products',
  'uploads/categories',
  'uploads/collections',
  'uploads/brands',
  'uploads/banners',
  'uploads/descriptions',
  'uploads/avatars',
  'uploads/videos',
  'private/originals',
  'private/drafts',
  'private/documents',
  'private/invoices',
  'temporary',
  'quarantine',
  'exports',
  'trash',
];

@Injectable()
export class LocalStorageService implements OnModuleInit {
  private readonly logger = new Logger(LocalStorageService.name);
  public readonly rootDir: string;
  public readonly publicPrefix: string;

  constructor(private readonly config: ConfigService) {
    const configured = this.config.get<string>('STORAGE_ROOT', './storage');
    this.rootDir = path.isAbsolute(configured)
      ? path.normalize(configured)
      : path.resolve(process.cwd(), configured);
    this.publicPrefix = this.config
      .get<string>('MEDIA_PUBLIC_PREFIX', '/media')
      .replace(/\/+$/, '');
  }

  async onModuleInit() {
    for (const rel of REQUIRED_DIRS) {
      await mkdir(path.join(this.rootDir, rel), { recursive: true });
    }
    this.logger.log(`Local media storage ready at ${this.rootDir}`);
  }

  /** Strictly enforces that resolved paths stay inside STORAGE_ROOT (blocks traversal). */
  resolveSafe(relativePath: string): string {
    const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (normalized.includes('..') || normalized.includes('\0')) {
      throw new BadRequestException('Invalid storage path');
    }
    const full = path.resolve(this.rootDir, normalized);
    if (!full.startsWith(this.rootDir + path.sep) && full !== this.rootDir) {
      throw new BadRequestException('Path traversal blocked');
    }
    return full;
  }

  async ensureParentDir(absPath: string) {
    await mkdir(path.dirname(absPath), { recursive: true });
  }

  /** Streams directly to disk while computing SHA-256 and exact byte count (low memory). */
  async saveStreamWithHash(stream: Readable, relativePath: string, maxBytes: number) {
    const absPath = this.resolveSafe(relativePath);
    await this.ensureParentDir(absPath);

    const hash = createHash('sha256');
    let bytes = 0;

    stream.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        stream.destroy(
          new BadRequestException(
            `File exceeds maximum size of ${Math.round(maxBytes / 1024 / 1024)} MB`,
          ),
        );
      } else {
        hash.update(chunk);
      }
    });

    try {
      await pipeline(stream, createWriteStream(absPath, { flags: 'w' }));
    } catch (err) {
      await unlink(absPath).catch(() => undefined);
      throw err;
    }

    return {
      absPath,
      relativePath: relativePath.replace(/\\/g, '/'),
      sizeBytes: bytes,
      checksumSha256: hash.digest('hex'),
    };
  }

  async moveFile(fromRel: string, toRel: string) {
    const fromAbs = this.resolveSafe(fromRel);
    const toAbs = this.resolveSafe(toRel);
    await this.ensureParentDir(toAbs);
    await rename(fromAbs, toAbs);
    return toAbs;
  }

  async removeFile(relativePath: string) {
    const abs = this.resolveSafe(relativePath);
    await unlink(abs).catch(() => undefined);
  }

  async exists(relativePath: string): Promise<boolean> {
    try {
      await stat(this.resolveSafe(relativePath));
      return true;
    } catch {
      return false;
    }
  }

  openReadStream(relativePath: string) {
    return createReadStream(this.resolveSafe(relativePath));
  }

  async getFileStat(relativePath: string) {
    return stat(this.resolveSafe(relativePath));
  }

  async getDirectoryBytes(relDir: string): Promise<{ bytes: number; files: number }> {
    let bytes = 0;
    let files = 0;
    const walk = async (abs: string) => {
      const entries = await readdir(abs, { withFileTypes: true }).catch(() => []);
      for (const e of entries) {
        const next = path.join(abs, e.name);
        if (e.isDirectory()) {
          await walk(next);
        } else if (e.isFile()) {
          const s = await stat(next).catch(() => null);
          if (s) {
            bytes += s.size;
            files++;
          }
        }
      }
    };
    await walk(this.resolveSafe(relDir));
    return { bytes, files };
  }

  async getDiskInfo() {
    try {
      const s = await statfs(this.rootDir);
      const totalBytes = s.blocks * s.bsize;
      const freeBytes = s.bavail * s.bsize;
      return { totalBytes, freeBytes, usedBytes: Math.max(0, totalBytes - freeBytes) };
    } catch {
      return { totalBytes: 0, freeBytes: 0, usedBytes: 0 };
    }
  }

  async listExpiredTempFiles(ttlHours = 24) {
    const cutoff = Date.now() - ttlHours * 3_600_000;
    const absDir = this.resolveSafe('temporary');
    const entries = await readdir(absDir, { withFileTypes: true }).catch(() => []);
    const expired: Array<{ name: string; sizeBytes: number; mtime: string }> = [];
    for (const e of entries) {
      if (!e.isFile()) continue;
      const s = await stat(path.join(absDir, e.name)).catch(() => null);
      if (s && s.mtimeMs < cutoff) {
        expired.push({ name: e.name, sizeBytes: s.size, mtime: s.mtime.toISOString() });
      }
    }
    return expired;
  }
}
