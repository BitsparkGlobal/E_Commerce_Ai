import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../infrastructure/redis.service';
import { AiServiceClient } from '../../integrations/ai-service.client';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly aiClient: AiServiceClient,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Overall service health check' })
  async check() {
    const [dbUp, redisStatus] = await Promise.all([
      this.prisma.isHealthy(),
      this.redis.isHealthy(),
    ]);

    return {
      status: dbUp ? 'ok' : 'degraded',
      uptimeSeconds: Math.round(process.uptime()),
      services: {
        database: dbUp ? 'up' : 'down',
        redis: redisStatus,
      },
    };
  }

  @Get('ai')
  @ApiOperation({ summary: 'Check connectivity to AI FastAPI service' })
  async checkAi() {
    const ai = await this.aiClient.health();
    return {
      status: ai.reachable ? 'ok' : 'degraded',
      ai,
    };
  }
}
