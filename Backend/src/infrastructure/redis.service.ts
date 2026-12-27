import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis | null = null;
  private readonly enabled: boolean;

  constructor(configService: ConfigService) {
    this.enabled = configService.get<boolean>('REDIS_ENABLED', false);
    if (!this.enabled) {
      this.logger.log('Redis client disabled (REDIS_ENABLED=false)');
      return;
    }

    const host = configService.get<string>('REDIS_HOST', '127.0.0.1');
    const port = configService.get<number>('REDIS_PORT', 6379);
    const password = configService.get<string>('REDIS_PASSWORD');
    const db = configService.get<number>('REDIS_DB', 0);

    this.client = new Redis({
      host,
      port,
      password: password || undefined,
      db,
      lazyConnect: true,
      maxRetriesPerRequest: 2,
    });

    this.client.on('error', (err) => {
      this.logger.warn(`Redis error: ${err.message}`);
    });
  }

  getClient(): Redis | null {
    return this.client;
  }

  async isHealthy(): Promise<'up' | 'down' | 'disabled'> {
    if (!this.enabled || !this.client) return 'disabled';
    try {
      const pong = await this.client.ping();
      return pong === 'PONG' ? 'up' : 'down';
    } catch {
      return 'down';
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
      this.logger.log('Redis connection closed');
    }
  }
}
