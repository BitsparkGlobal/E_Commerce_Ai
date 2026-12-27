import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../infrastructure/redis.service';

@Injectable()
export class DashboardCacheService {
  private readonly logger = new Logger(DashboardCacheService.name);
  private readonly memoryFallback = new Map<string, { value: string; expiresAt: number }>();

  constructor(private readonly redisService: RedisService) {}

  buildKey(params: {
    scope: string;
    organizationId: string;
    storeId?: string;
    currency?: string;
    startDate?: string;
    endDate?: string;
    timezone?: string;
    metricVersion?: string;
  }): string {
    return [
      'dash',
      params.metricVersion ?? 'v1',
      params.scope,
      params.organizationId,
      params.storeId ?? 'all',
      params.currency ?? 'default',
      params.startDate ?? 'auto',
      params.endDate ?? 'auto',
      params.timezone ?? 'Asia/Karachi',
    ].join(':');
  }

  async get<T>(key: string): Promise<T | null> {
    const redis = this.redisService.getClient();
    if (redis) {
      try {
        const raw = await redis.get(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        this.logger.warn(`Redis GET failed for ${key}; falling back to memory`);
      }
    }

    const mem = this.memoryFallback.get(key);
    if (!mem) return null;
    if (mem.expiresAt <= Date.now()) {
      this.memoryFallback.delete(key);
      return null;
    }
    return JSON.parse(mem.value) as T;
  }

  async set(key: string, value: unknown, ttlSeconds = 30): Promise<void> {
    const serialized = JSON.stringify(value);
    const redis = this.redisService.getClient();
    if (redis) {
      try {
        await redis.set(key, serialized, 'EX', ttlSeconds);
        return;
      } catch {
        this.logger.warn(`Redis SET failed for ${key}; using memory fallback`);
      }
    }

    this.memoryFallback.set(key, {
      value: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async invalidateOrganization(organizationId: string): Promise<void> {
    for (const k of this.memoryFallback.keys()) {
      if (k.includes(`:${organizationId}:`)) {
        this.memoryFallback.delete(k);
      }
    }
    const redis = this.redisService.getClient();
    if (redis) {
      try {
        const keys = await redis.keys(`dash:*:*:${organizationId}:*`);
        if (keys.length > 0) await redis.del(...keys);
      } catch {
        this.logger.warn(`Redis invalidation failed for org ${organizationId}`);
      }
    }
  }
}
