import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { FastifyRequest } from 'fastify';
import { PrismaService } from '../../../database/prisma.service';
import { UserStatus } from '../../../generated/prisma';
import {
  type AuthenticatedUser,
  IS_PUBLIC_KEY,
  PERMISSIONS_KEY,
  ROLES_KEY,
} from '../decorators/auth.decorators';

interface JwtPayload {
  sub: string;
  sid: string;
  org: string;
  typ: string;
}

export const ACCESS_TOKEN_COOKIE = 'forme_access_token';
export const REFRESH_TOKEN_COOKIE = 'forme_refresh_token';
export const CSRF_TOKEN_COOKIE = 'forme_csrf_token';

function extractAccessToken(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies;
  if (cookies?.[ACCESS_TOKEN_COOKIE]) {
    return cookies[ACCESS_TOKEN_COOKIE];
  }
  return null;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<FastifyRequest & { user?: AuthenticatedUser }>();
    const token = extractAccessToken(request);
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_SECRET'),
        issuer: this.configService.get<string>('JWT_ISSUER', 'forme-auth'),
        audience: this.configService.get<string>('JWT_AUDIENCE', 'forme-platform'),
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    if (payload.typ !== 'access' || !payload.sub || !payload.sid) {
      throw new UnauthorizedException('Invalid token claims');
    }

    const now = new Date();
    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          include: {
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: {
                      include: { permission: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt ||
      session.expiresAt <= now ||
      (session.idleExpiresAt && session.idleExpiresAt <= now)
    ) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    const user = session.user;
    if (user.status === UserStatus.DISABLED || user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Account is unavailable');
    }

    const roles = user.userRoles.map((ur) => ur.role.slug);
    const permissions = Array.from(
      new Set(
        user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.code)),
      ),
    );

    request.user = {
      id: user.id,
      organizationId: user.organizationId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      mfaEnabled: user.mfaEnabled,
      mfaRequired: user.mfaRequired,
      mustChangePassword: user.mustChangePassword,
      sessionId: session.id,
      mfaVerifiedAt: session.mfaVerifiedAt,
      roles,
      permissions,
    };

    // Touch idle expiration asynchronously
    const adminIdleMinutes = this.configService.get<number>('ADMIN_IDLE_TIMEOUT_MINUTES', 30);
    const isAdmin = roles.includes('ADMIN');
    if (now.getTime() - session.lastActiveAt.getTime() > 60_000) {
      this.prisma.session
        .update({
          where: { id: session.id },
          data: {
            lastActiveAt: now,
            idleExpiresAt: isAdmin ? new Date(now.getTime() + adminIdleMinutes * 60_000) : null,
          },
        })
        .catch(() => undefined);
    }

    return true;
  }
}

@Injectable()
export class SessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (!request.user?.sessionId) {
      throw new UnauthorizedException('Active session required');
    }
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) { }

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const userRoles = request.user?.roles ?? [];
    if (!required.some((role) => userRoles.includes(role))) {
      throw new ForbiddenException('Insufficient role privileges');
    }
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) { }

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const userPermissions = request.user?.permissions ?? [];
    const hasAll =
      userPermissions.includes('platform:manage:all') ||
      required.every((perm) => userPermissions.includes(perm));
    if (!hasAll) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}

@Injectable()
export class VerifiedEmailGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (!request.user?.emailVerifiedAt) {
      throw new ForbiddenException('Email verification required');
    }
    return true;
  }
}

@Injectable()
export class AccountStatusGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (!request.user || request.user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is not active');
    }
    return true;
  }
}

@Injectable()
export class MfaGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (!request.user) throw new UnauthorizedException();
    if (request.user.mfaEnabled && !request.user.mfaVerifiedAt) {
      throw new ForbiddenException('Two-factor authentication verification required');
    }
    return true;
  }
}
