import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AiServiceClient {
  private readonly baseUrl: string;
  private readonly token?: string;

  constructor(
    private readonly httpService: HttpService,
    configService: ConfigService,
  ) {
    this.baseUrl = configService
      .get<string>('AI_SERVICE_URL', 'http://127.0.0.1:8000/api/v1')
      .replace(/\/$/, '');
    this.token = configService.get<string>('AI_SERVICE_TOKEN');
  }

  async health(): Promise<{ reachable: boolean; statusCode?: number; error?: string }> {
    try {
      const headers = this.token ? { 'X-Service-Token': this.token } : undefined;
      const response = await firstValueFrom(
        this.httpService.get(`${this.baseUrl}/health`, { timeout: 5000, headers }),
      );
      return { reachable: response.status === 200, statusCode: response.status };
    } catch (error) {
      return {
        reachable: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
