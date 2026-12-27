import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

export type DashboardEventName =
  | 'dashboard.updated'
  | 'dashboard.metrics.updated'
  | 'dashboard.alert.created'
  | 'dashboard.layout.updated'
  | 'order.created'
  | 'order.updated'
  | 'inventory.updated'
  | 'inventory.low'
  | 'customer.created'
  | 'notification.created';

@WebSocketGateway({
  namespace: '/dashboard',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class DashboardGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(DashboardGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) return authToken.trim();

    const cookieHeader = client.handshake.headers.cookie;
    if (cookieHeader) {
      const match = cookieHeader.match(/(?:^|;\s*)forme_access_token=([^;]+)/);
      if (match) return decodeURIComponent(match[1]);
    }
    return null;
  }

  async handleConnection(client: Socket) {
    try {
      const token = this.extractToken(client);
      if (!token) {
        client.disconnect(true);
        return;
      }

      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        org: string;
        sid: string;
        typ: string;
      }>(token, {
        secret: this.configService.getOrThrow<string>('JWT_SECRET'),
        issuer: this.configService.get<string>('JWT_ISSUER', 'forme-auth'),
        audience: this.configService.get<string>('JWT_AUDIENCE', 'forme-platform'),
        algorithms: ['HS256'],
      });

      if (payload.typ !== 'access' || !payload.org) {
        client.disconnect(true);
        return;
      }

      // Join strictly scoped organization room (clients cannot pick arbitrary rooms)
      await client.join(`org:${payload.org}`);
      client.data.userId = payload.sub;
      client.data.organizationId = payload.org;
      this.logger.debug(`Socket ${client.id} joined org:${payload.org}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Socket disconnected: ${client.id}`);
  }

  emitToOrganization(organizationId: string, event: DashboardEventName, payload: unknown) {
    if (!this.server) return;
    this.server.to(`org:${organizationId}`).emit(event, {
      event,
      timestamp: new Date().toISOString(),
      payload,
    });
  }
}
