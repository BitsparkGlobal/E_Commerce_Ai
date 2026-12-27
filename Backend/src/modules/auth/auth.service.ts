import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../infrastructure/redis.service';
import { OtpPurpose, UserStatus } from '../../generated/prisma';
import { MailService } from '../mail/mail.service';
import {
  decryptSecret,
  encryptSecret,
  generateNumericOtp,
  generateOpaqueToken,
  generateRecoveryCodes,
  hashPassword,
  hmacOtp,
  isCommonPassword,
  safeCompareHex,
  sha256,
  verifyPassword,
} from './crypto.util';
import type { AuthenticatedUser } from './decorators/auth.decorators';
import { parseUserAgent } from './device.util';
import type {
  ChangePasswordDto,
  DisableTwoFactorDto,
  LoginDto,
  RegisterDto,
  ResendOtpDto,
  ResetPasswordDto,
  VerifyOtpDto,
} from './dto/auth.dto';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthSessionTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  sessionId: string;
  expiresAt: Date;
  rememberMe: boolean;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly otpSecret: string;
  private readonly mfaKey: string;
  private readonly jwtSecret: string;
  private readonly jwtIssuer: string;
  private readonly jwtAudience: string;
  private readonly otpTtlMin: number;
  private readonly otpCooldownSec: number;
  private readonly otpMaxAttempts: number;
  private readonly resetGrantTtlMin: number;
  private readonly sessionTtlHours: number;
  private readonly rememberMeDays: number;
  private readonly adminSessionTtlHours: number;
  private readonly adminIdleMinutes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    private readonly redisService: RedisService,
  ) {
    this.otpSecret = configService.getOrThrow<string>('OTP_SECRET');
    this.mfaKey = configService.getOrThrow<string>('MFA_ENCRYPTION_KEY');
    this.jwtSecret = configService.getOrThrow<string>('JWT_SECRET');
    this.jwtIssuer = configService.get<string>('JWT_ISSUER', 'forme-auth');
    this.jwtAudience = configService.get<string>('JWT_AUDIENCE', 'forme-platform');
    this.otpTtlMin = configService.get<number>('OTP_TTL_MINUTES', 5);
    this.otpCooldownSec = configService.get<number>('OTP_RESEND_COOLDOWN_SECONDS', 60);
    this.otpMaxAttempts = configService.get<number>('OTP_MAX_ATTEMPTS', 5);
    this.resetGrantTtlMin = configService.get<number>('RESET_GRANT_TTL_MINUTES', 10);
    this.sessionTtlHours = configService.get<number>('SESSION_TTL_HOURS', 24);
    this.rememberMeDays = configService.get<number>('REMEMBER_ME_TTL_DAYS', 30);
    this.adminSessionTtlHours = configService.get<number>('ADMIN_SESSION_TTL_HOURS', 8);
    this.adminIdleMinutes = configService.get<number>('ADMIN_IDLE_TIMEOUT_MINUTES', 30);
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async getDefaultOrganization() {
    const org = await this.prisma.organization.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!org) {
      throw new ServiceUnavailableException('Platform organization is not initialized');
    }
    return org;
  }

  private async logAudit(params: {
    organizationId: string;
    userId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    ipAddress?: string;
    metadata?: Record<string, unknown>;
  }) {
    await this.prisma.auditLog
      .create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          module: 'auth',
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId,
          ipAddress: params.ipAddress,
          metadata: (params.metadata ?? {}) as any,
        },
      })
      .catch(() => undefined);
  }

  private async logSecurityEvent(params: {
    organizationId: string;
    userId?: string;
    type: string;
    severity?: 'INFO' | 'WARN' | 'CRITICAL';
    meta?: RequestMeta;
    metadata?: Record<string, unknown>;
  }) {
    await this.prisma.securityEvent
      .create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          type: params.type,
          severity: params.severity ?? 'INFO',
          ipAddress: params.meta?.ipAddress,
          userAgent: params.meta?.userAgent,
          metadata: (params.metadata ?? {}) as any,
        },
      })
      .catch(() => undefined);
  }

  private async createOtpChallenge(userId: string, purpose: OtpPurpose) {
    const now = new Date();
    const existingRecent = await this.prisma.verificationChallenge.findFirst({
      where: {
        userId,
        purpose,
        consumedAt: null,
        invalidatedAt: null,
        resendAvailableAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existingRecent) {
      const waitSeconds = Math.ceil((existingRecent.resendAvailableAt.getTime() - now.getTime()) / 1000);
      throw new BadRequestException(`Please wait ${waitSeconds}s before requesting a new code.`);
    }

    // Invalidate all previous active challenges for this user + purpose
    await this.prisma.verificationChallenge.updateMany({
      where: {
        userId,
        purpose,
        consumedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });

    const challengeId = randomUUID();
    const otp = generateNumericOtp(6);
    const codeHash = hmacOtp(this.otpSecret, challengeId, otp);
    const expiresAt = new Date(now.getTime() + this.otpTtlMin * 60_000);
    const resendAvailableAt = new Date(now.getTime() + this.otpCooldownSec * 1000);

    await this.prisma.verificationChallenge.create({
      data: {
        id: challengeId,
        userId,
        purpose,
        codeHash,
        maxAttempts: this.otpMaxAttempts,
        expiresAt,
        resendAvailableAt,
      },
    });

    return { challengeId, otp, expiresAt, resendAvailableAt };
  }

  private async issueSessionTokens(params: {
    userId: string;
    organizationId: string;
    roles: string[];
    rememberMe: boolean;
    mfaVerifiedAt: Date | null;
    meta: RequestMeta;
    existingSessionId?: string;
  }): Promise<AuthSessionTokens> {
    const now = new Date();
    const isAdmin = params.roles.includes('ADMIN');
    const maxMs = isAdmin
      ? this.adminSessionTtlHours * 3600_000
      : params.rememberMe
        ? this.rememberMeDays * 86400_000
        : this.sessionTtlHours * 3600_000;
    const expiresAt = new Date(now.getTime() + maxMs);
    const idleExpiresAt = isAdmin
      ? new Date(now.getTime() + this.adminIdleMinutes * 60_000)
      : null;

    const tokenFamily = randomUUID();
    const device = parseUserAgent(params.meta.userAgent);
    const rawRefreshToken = generateOpaqueToken(48);
    const refreshTokenHash = sha256(rawRefreshToken);

    const session = await this.prisma.session.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId,
        tokenFamily,
        deviceName: device.deviceName,
        browser: device.browser,
        os: device.os,
        ipAddress: params.meta.ipAddress,
        userAgent: params.meta.userAgent,
        rememberMe: isAdmin ? false : params.rememberMe,
        mfaVerifiedAt: params.mfaVerifiedAt,
        lastActiveAt: now,
        idleExpiresAt,
        expiresAt,
      },
    });

    await this.prisma.refreshToken.create({
      data: {
        sessionId: session.id,
        userId: params.userId,
        tokenFamily,
        tokenHash: refreshTokenHash,
        expiresAt,
      },
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: params.userId,
        sid: session.id,
        org: params.organizationId,
        typ: 'access',
      },
      {
        secret: this.jwtSecret,
        issuer: this.jwtIssuer,
        audience: this.jwtAudience,
        algorithm: 'HS256',
        expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '15m') as any,
      },
    );

    const csrfToken = generateOpaqueToken(24);

    // Best-effort Redis cache entry for fast revocation checks
    const redis = this.redisService.getClient();
    if (redis) {
      await redis
        .set(`session:${session.id}`, 'active', 'EX', Math.ceil(maxMs / 1000))
        .catch(() => undefined);
    }

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      csrfToken,
      sessionId: session.id,
      expiresAt,
      rememberMe: isAdmin ? false : params.rememberMe,
    };
  }

  private getRedirectPath(roles: string[], user: { status: UserStatus; emailVerifiedAt: Date | null }) {
    if (!user.emailVerifiedAt || user.status === UserStatus.PENDING_VERIFICATION) {
      return '/verify-email';
    }
    if (roles.includes('ADMIN')) {
      return '/admin/dashboard';
    }
    return '/account';
  }

  private formatUserResponse(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    status: UserStatus;
    emailVerifiedAt: Date | null;
    mfaEnabled: boolean;
    mfaRequired: boolean;
    mustChangePassword: boolean;
    lastLoginAt: Date | null;
    roles: string[];
    permissions: string[];
  }) {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      status: user.status,
      emailVerified: Boolean(user.emailVerifiedAt),
      emailVerifiedAt: user.emailVerifiedAt,
      mfaEnabled: user.mfaEnabled,
      mfaRequired: user.mfaRequired,
      mustChangePassword: user.mustChangePassword,
      lastLoginAt: user.lastLoginAt,
      roles: user.roles,
      permissions: user.permissions,
      redirectTo: this.getRedirectPath(user.roles, user),
    };
  }

  // =========================================================
  // 1. REGISTER (Strictly assigns USER role)
  // =========================================================
  async register(dto: RegisterDto, meta: RequestMeta) {
    if (isCommonPassword(dto.password)) {
      throw new BadRequestException('Please choose a stronger, less common password.');
    }

    const email = this.normalizeEmail(dto.email);
    const org = await this.getDefaultOrganization();

    const existing = await this.prisma.user.findUnique({
      where: { organizationId_email: { organizationId: org.id, email } },
    });
    if (existing) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const userRole = await this.prisma.role.findUnique({
      where: { organizationId_slug: { organizationId: org.id, slug: 'USER' } },
    });
    if (!userRole) {
      throw new ServiceUnavailableException('Default USER role is not configured.');
    }

    const passwordHash = await hashPassword(dto.password);
    const now = new Date();

    const user = await this.prisma.user.create({
      data: {
        organizationId: org.id,
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        phone: dto.phone?.trim() || null,
        status: UserStatus.PENDING_VERIFICATION,
        acceptedTermsAt: now,
        passwordChangedAt: now,
        userRoles: {
          create: {
            roleId: userRole.id,
          },
        },
      },
    });

    const challenge = await this.createOtpChallenge(user.id, OtpPurpose.EMAIL_VERIFICATION);

    await Promise.all([
      this.mailService.send({
        to: user.email,
        template: 'welcome',
        data: { name: user.firstName },
        idempotencyKey: `welcome:${user.id}`,
      }),
      this.mailService.send({
        to: user.email,
        template: 'email-verification-otp',
        data: {
          name: user.firstName,
          otp: challenge.otp,
          expiresMinutes: this.otpTtlMin,
        },
        idempotencyKey: `verify:${challenge.challengeId}`,
      }),
      this.logAudit({
        organizationId: org.id,
        userId: user.id,
        action: 'REGISTER',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ipAddress,
      }),
    ]);

    return {
      requiresEmailVerification: true,
      challengeId: challenge.challengeId,
      email: user.email,
      expiresAt: challenge.expiresAt,
      resendAvailableAt: challenge.resendAvailableAt,
      redirectTo: `/verify-email?challengeId=${encodeURIComponent(challenge.challengeId)}&email=${encodeURIComponent(user.email)}`,
    };
  }

  // =========================================================
  // 2. LOGIN
  // =========================================================
  async login(dto: LoginDto, meta: RequestMeta): Promise<
    | { requiresEmailVerification: true; challengeId: string; email: string; redirectTo: string }
    | { requiresMfa: true; mfaToken: string; redirectTo: string }
    | { tokens: AuthSessionTokens; user: ReturnType<AuthService['formatUserResponse']> }
  > {
    const email = this.normalizeEmail(dto.email);
    const org = await this.getDefaultOrganization();
    const now = new Date();

    const user = await this.prisma.user.findUnique({
      where: { organizationId_email: { organizationId: org.id, email } },
      include: {
        userRoles: {
          include: {
            role: {
              include: { rolePermissions: { include: { permission: true } } },
            },
          },
        },
      },
    });

    if (!user) {
      await this.prisma.loginAttempt.create({
        data: {
          email,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          succeeded: false,
          failureReason: 'USER_NOT_FOUND',
        },
      });
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (user.lockedUntil && user.lockedUntil > now) {
      throw new ForbiddenException('Account is temporarily locked. Please try again later.');
    }

    if (user.status === UserStatus.DISABLED || user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('This account is unavailable. Contact support.');
    }

    const passwordValid = await verifyPassword(user.passwordHash, dto.password);
    if (!passwordValid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= 5;
      const lockedUntil = shouldLock ? new Date(now.getTime() + 15 * 60_000) : null;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil,
          status: shouldLock ? UserStatus.LOCKED : user.status,
        },
      });

      await this.prisma.loginAttempt.create({
        data: {
          email,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          succeeded: false,
          failureReason: 'INVALID_PASSWORD',
        },
      });

      if (shouldLock) {
        await this.logSecurityEvent({
          organizationId: org.id,
          userId: user.id,
          type: 'ACCOUNT_LOCKED',
          severity: 'WARN',
          meta,
        });
        await this.mailService.send({
          to: user.email,
          template: 'account-locked',
          data: { name: user.firstName },
        });
        throw new ForbiddenException('Account temporarily locked due to repeated failed attempts.');
      }

      throw new UnauthorizedException('Invalid email or password.');
    }

    // Clear failed attempts
    if (user.failedLoginAttempts > 0 || user.lockedUntil || user.status === UserStatus.LOCKED) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          status: user.emailVerifiedAt ? UserStatus.ACTIVE : UserStatus.PENDING_VERIFICATION,
        },
      });
    }

    // Unverified email redirect flow
    if (!user.emailVerifiedAt || user.status === UserStatus.PENDING_VERIFICATION) {
      let challengeId = '';
      try {
        const challenge = await this.createOtpChallenge(user.id, OtpPurpose.EMAIL_VERIFICATION);
        challengeId = challenge.challengeId;
        await this.mailService.send({
          to: user.email,
          template: 'email-verification-otp',
          data: {
            name: user.firstName,
            otp: challenge.otp,
            expiresMinutes: this.otpTtlMin,
          },
          idempotencyKey: `verify:${challenge.challengeId}`,
        });
      } catch {
        const existing = await this.prisma.verificationChallenge.findFirst({
          where: {
            userId: user.id,
            purpose: OtpPurpose.EMAIL_VERIFICATION,
            consumedAt: null,
            invalidatedAt: null,
          },
          orderBy: { createdAt: 'desc' },
        });
        challengeId = existing?.id ?? '';
      }

      return {
        requiresEmailVerification: true,
        challengeId,
        email: user.email,
        redirectTo: `/verify-email?challengeId=${encodeURIComponent(challengeId)}&email=${encodeURIComponent(user.email)}`,
      };
    }

    // MFA challenge if enabled
    if (user.mfaEnabled) {
      const mfaToken = await this.jwtService.signAsync(
        {
          sub: user.id,
          org: org.id,
          typ: 'mfa_pending',
          rem: Boolean(dto.rememberMe),
        },
        {
          secret: this.jwtSecret,
          issuer: this.jwtIssuer,
          audience: this.jwtAudience,
          algorithm: 'HS256',
          expiresIn: '5m',
        },
      );
      return {
        requiresMfa: true,
        mfaToken,
        redirectTo: '/two-factor',
      };
    }

    const roles = user.userRoles.map((ur) => ur.role.slug);
    const permissions = Array.from(
      new Set(
        user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.code)),
      ),
    );

    const tokens = await this.issueSessionTokens({
      userId: user.id,
      organizationId: org.id,
      roles,
      rememberMe: Boolean(dto.rememberMe),
      mfaVerifiedAt: null,
      meta,
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: now },
    });

    await this.prisma.loginAttempt.create({
      data: {
        email,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        succeeded: true,
      },
    });

    const device = parseUserAgent(meta.userAgent);
    await Promise.all([
      this.logAudit({
        organizationId: org.id,
        userId: user.id,
        action: 'LOGIN',
        entityType: 'Session',
        entityId: tokens.sessionId,
        ipAddress: meta.ipAddress,
      }),
      this.mailService.send({
        to: user.email,
        template: 'new-device-login',
        data: {
          name: user.firstName,
          device: device.deviceName,
          ipAddress: meta.ipAddress || 'Unknown',
          timestamp: now.toUTCString(),
        },
        idempotencyKey: `login:${tokens.sessionId}`,
      }),
    ]);

    return {
      tokens,
      user: this.formatUserResponse({
        ...user,
        lastLoginAt: now,
        roles,
        permissions,
      }),
    };
  }

  // =========================================================
  // 3. REFRESH TOKEN ROTATION + REUSE DETECTION
  // =========================================================
  async refresh(rawRefreshToken: string | undefined, meta: RequestMeta) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token required');
    }

    const tokenHash = sha256(rawRefreshToken);
    const now = new Date();

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        session: true,
        user: {
          include: {
            userRoles: {
              include: {
                role: { include: { rolePermissions: { include: { permission: true } } } },
              },
            },
          },
        },
      },
    });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if token was already revoked, revoke entire family!
    if (stored.revokedAt) {
      await this.prisma.$transaction([
        this.prisma.refreshToken.updateMany({
          where: { tokenFamily: stored.tokenFamily },
          data: { revokedAt: now },
        }),
        this.prisma.session.updateMany({
          where: { tokenFamily: stored.tokenFamily },
          data: { revokedAt: now, revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED' },
        }),
      ]);
      await this.logSecurityEvent({
        organizationId: stored.user.organizationId,
        userId: stored.userId,
        type: 'REFRESH_TOKEN_REUSE',
        severity: 'CRITICAL',
        meta,
      });
      throw new UnauthorizedException('Session compromised and revoked. Please sign in again.');
    }

    if (
      stored.expiresAt <= now ||
      stored.session.revokedAt ||
      stored.session.expiresAt <= now ||
      (stored.session.idleExpiresAt && stored.session.idleExpiresAt <= now)
    ) {
      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    const roles = stored.user.userRoles.map((ur) => ur.role.slug);
    const isAdmin = roles.includes('ADMIN');
    const newRawRefresh = generateOpaqueToken(48);
    const newRefreshHash = sha256(newRawRefresh);
    const idleExpiresAt = isAdmin ? new Date(now.getTime() + this.adminIdleMinutes * 60_000) : null;

    const newRecord = await this.prisma.refreshToken.create({
      data: {
        sessionId: stored.sessionId,
        userId: stored.userId,
        tokenFamily: stored.tokenFamily,
        tokenHash: newRefreshHash,
        expiresAt: stored.session.expiresAt,
      },
    });

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: now, replacedByTokenId: newRecord.id },
      }),
      this.prisma.session.update({
        where: { id: stored.sessionId },
        data: { lastActiveAt: now, idleExpiresAt },
      }),
    ]);

    const accessToken = await this.jwtService.signAsync(
      {
        sub: stored.userId,
        sid: stored.sessionId,
        org: stored.user.organizationId,
        typ: 'access',
      },
      {
        secret: this.jwtSecret,
        issuer: this.jwtIssuer,
        audience: this.jwtAudience,
        algorithm: 'HS256',
        expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '15m') as any,
      },
    );

    return {
      accessToken,
      refreshToken: newRawRefresh,
      csrfToken: generateOpaqueToken(24),
      sessionId: stored.sessionId,
      expiresAt: stored.session.expiresAt,
      rememberMe: stored.session.rememberMe,
    };
  }

  // =========================================================
  // 4. LOGOUT / LOGOUT ALL / SESSIONS
  // =========================================================
  async logout(user: AuthenticatedUser) {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.session.update({
        where: { id: user.sessionId },
        data: { revokedAt: now, revokedReason: 'USER_LOGOUT' },
      }),
      this.prisma.refreshToken.updateMany({
        where: { sessionId: user.sessionId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
    const redis = this.redisService.getClient();
    if (redis) await redis.del(`session:${user.sessionId}`).catch(() => undefined);
    return { loggedOut: true };
  }

  async logoutAll(user: AuthenticatedUser) {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now, revokedReason: 'USER_LOGOUT_ALL' },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
    return { loggedOutAll: true };
  }

  async getSessions(user: AuthenticatedUser) {
    const now = new Date();
    const sessions = await this.prisma.session.findMany({
      where: {
        userId: user.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { lastActiveAt: 'desc' },
      select: {
        id: true,
        deviceName: true,
        browser: true,
        os: true,
        ipAddress: true,
        rememberMe: true,
        lastActiveAt: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return sessions.map((s) => ({
      ...s,
      isCurrent: s.id === user.sessionId,
    }));
  }

  async revokeSession(user: AuthenticatedUser, sessionId: string) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId: user.id, revokedAt: null },
    });
    if (!session) {
      throw new NotFoundException('Session not found');
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: now, revokedReason: 'REVOKED_BY_USER' },
      }),
      this.prisma.refreshToken.updateMany({
        where: { sessionId: session.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await this.mailService.send({
      to: user.email,
      template: 'session-revoked',
      data: {
        name: user.firstName,
        device: session.deviceName || 'Unknown device',
        timestamp: now.toUTCString(),
      },
    });

    return { revoked: true, sessionId };
  }

  async getMe(user: AuthenticatedUser) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
    });
    if (!dbUser) throw new UnauthorizedException();
    return this.formatUserResponse({
      ...dbUser,
      roles: user.roles,
      permissions: user.permissions,
    });
  }

  // =========================================================
  // 5. OTP & EMAIL VERIFICATION
  // =========================================================
  private async consumeOtpChallenge(challengeId: string, purpose: OtpPurpose, code: string) {
    const now = new Date();
    const challenge = await this.prisma.verificationChallenge.findFirst({
      where: { id: challengeId, purpose },
      include: { user: true },
    });

    if (!challenge || challenge.consumedAt || challenge.invalidatedAt) {
      throw new BadRequestException('Invalid or already used verification code.');
    }
    if (challenge.expiresAt <= now) {
      throw new BadRequestException('Verification code has expired. Please request a new one.');
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      throw new BadRequestException('Maximum verification attempts exceeded. Request a new code.');
    }

    const expectedHash = hmacOtp(this.otpSecret, challenge.id, code.trim());
    const valid = safeCompareHex(challenge.codeHash, expectedHash);

    if (!valid) {
      const nextAttempts = challenge.attempts + 1;
      await this.prisma.verificationChallenge.update({
        where: { id: challenge.id },
        data: { attempts: nextAttempts },
      });
      const remaining = Math.max(0, challenge.maxAttempts - nextAttempts);
      throw new BadRequestException(
        remaining > 0
          ? `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Invalid verification code. Maximum attempts exceeded.',
      );
    }

    // Atomic consume
    const updated = await this.prisma.verificationChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (updated.count === 0) {
      throw new BadRequestException('Verification code has already been used.');
    }

    return challenge.user;
  }

  async verifyEmail(challengeId: string, code: string) {
    const user = await this.consumeOtpChallenge(challengeId, OtpPurpose.EMAIL_VERIFICATION, code);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifiedAt: new Date(),
        status: UserStatus.ACTIVE,
      },
    });
    await this.mailService.send({
      to: user.email,
      template: 'email-verified',
      data: { name: user.firstName },
      idempotencyKey: `email-verified:${user.id}`,
    });
    return { verified: true, redirectTo: '/login' };
  }

  async resendVerification(emailInput: string) {
    const email = this.normalizeEmail(emailInput);
    const org = await this.getDefaultOrganization();
    const user = await this.prisma.user.findUnique({
      where: { organizationId_email: { organizationId: org.id, email } },
    });

    if (!user || user.emailVerifiedAt) {
      return {
        sent: true,
        message: 'If an unverified account exists for that email, a new verification code has been sent.',
      };
    }

    const challenge = await this.createOtpChallenge(user.id, OtpPurpose.EMAIL_VERIFICATION);
    await this.mailService.send({
      to: user.email,
      template: 'email-verification-otp',
      data: {
        name: user.firstName,
        otp: challenge.otp,
        expiresMinutes: this.otpTtlMin,
      },
      idempotencyKey: `verify:${challenge.challengeId}`,
    });

    return {
      sent: true,
      challengeId: challenge.challengeId,
      expiresAt: challenge.expiresAt,
      resendAvailableAt: challenge.resendAvailableAt,
      message: 'Verification code sent.',
    };
  }

  // =========================================================
  // 6. FORGOT PASSWORD / VERIFY OTP / RESET PASSWORD
  // =========================================================
  async forgotPassword(emailInput: string) {
    const email = this.normalizeEmail(emailInput);
    const org = await this.getDefaultOrganization();
    const user = await this.prisma.user.findUnique({
      where: { organizationId_email: { organizationId: org.id, email } },
    });

    if (!user) {
      return {
        sent: true,
        message: 'If an account exists for that email, a recovery code has been sent.',
      };
    }

    try {
      const challenge = await this.createOtpChallenge(user.id, OtpPurpose.PASSWORD_RESET);
      await this.mailService.send({
        to: user.email,
        template: 'password-recovery-otp',
        data: {
          name: user.firstName,
          otp: challenge.otp,
          expiresMinutes: this.otpTtlMin,
        },
        idempotencyKey: `pwreset:${challenge.challengeId}`,
      });

      return {
        sent: true,
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
        resendAvailableAt: challenge.resendAvailableAt,
        message: 'If an account exists for that email, a recovery code has been sent.',
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      return {
        sent: true,
        message: 'If an account exists for that email, a recovery code has been sent.',
      };
    }
  }

  async verifyOtp(dto: VerifyOtpDto, meta: RequestMeta) {
    if (dto.purpose === OtpPurpose.EMAIL_VERIFICATION) {
      return this.verifyEmail(dto.challengeId, dto.code);
    }

    const user = await this.consumeOtpChallenge(dto.challengeId, dto.purpose, dto.code);

    if (dto.purpose === OtpPurpose.PASSWORD_RESET) {
      const rawGrant = generateOpaqueToken(40);
      const tokenHash = sha256(rawGrant);
      const expiresAt = new Date(Date.now() + this.resetGrantTtlMin * 60_000);

      await this.prisma.passwordResetGrant.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
          ipAddress: meta.ipAddress,
        },
      });

      // NEVER issue a normal authenticated session from password recovery OTP!
      return {
        verified: true,
        resetToken: rawGrant,
        expiresAt,
        redirectTo: `/reset-password?token=${encodeURIComponent(rawGrant)}`,
      };
    }

    return { verified: true };
  }

  async resendOtp(dto: ResendOtpDto) {
    if (dto.purpose === OtpPurpose.EMAIL_VERIFICATION) {
      return this.resendVerification(dto.email);
    }
    if (dto.purpose === OtpPurpose.PASSWORD_RESET) {
      return this.forgotPassword(dto.email);
    }
    return { sent: true };
  }

  async resetPassword(dto: ResetPasswordDto, meta: RequestMeta) {
    if (isCommonPassword(dto.newPassword)) {
      throw new BadRequestException('Please choose a stronger, less common password.');
    }

    const tokenHash = sha256(dto.resetToken);
    const now = new Date();
    const grant = await this.prisma.passwordResetGrant.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!grant || grant.consumedAt || grant.expiresAt <= now) {
      throw new BadRequestException('Password reset link is invalid or expired.');
    }

    const sameAsCurrent = await verifyPassword(grant.user.passwordHash, dto.newPassword);
    if (sameAsCurrent) {
      throw new BadRequestException('New password must be different from your current password.');
    }

    const newHash = await hashPassword(dto.newPassword);
    await this.prisma.$transaction([
      this.prisma.passwordResetGrant.update({
        where: { id: grant.id },
        data: { consumedAt: now },
      }),
      this.prisma.user.update({
        where: { id: grant.userId },
        data: {
          passwordHash: newHash,
          passwordChangedAt: now,
          mustChangePassword: false,
          failedLoginAttempts: 0,
          lockedUntil: null,
          status: grant.user.emailVerifiedAt ? UserStatus.ACTIVE : grant.user.status,
        },
      }),
      this.prisma.session.updateMany({
        where: { userId: grant.userId, revokedAt: null },
        data: { revokedAt: now, revokedReason: 'PASSWORD_RESET' },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: grant.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await Promise.all([
      this.logSecurityEvent({
        organizationId: grant.user.organizationId,
        userId: grant.userId,
        type: 'PASSWORD_RESET',
        severity: 'INFO',
        meta,
      }),
      this.mailService.send({
        to: grant.user.email,
        template: 'password-changed',
        data: { name: grant.user.firstName, timestamp: now.toUTCString() },
      }),
    ]);

    return { reset: true, redirectTo: '/login' };
  }

  async changePassword(user: AuthenticatedUser, dto: ChangePasswordDto, meta: RequestMeta) {
    if (isCommonPassword(dto.newPassword)) {
      throw new BadRequestException('Please choose a stronger, less common password.');
    }

    const dbUser = await this.prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser) throw new UnauthorizedException();

    const currentValid = await verifyPassword(dbUser.passwordHash, dto.currentPassword);
    if (!currentValid) {
      throw new BadRequestException('Current password is incorrect.');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from your current password.');
    }

    const now = new Date();
    const newHash = await hashPassword(dto.newPassword);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newHash,
          passwordChangedAt: now,
          mustChangePassword: false,
        },
      }),
      this.prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED' },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    // Rotate current session cleanly
    const tokens = await this.issueSessionTokens({
      userId: user.id,
      organizationId: user.organizationId,
      roles: user.roles,
      rememberMe: false,
      mfaVerifiedAt: user.mfaVerifiedAt,
      meta,
    });

    await this.mailService.send({
      to: user.email,
      template: 'password-changed',
      data: { name: user.firstName, timestamp: now.toUTCString() },
    });

    return { changed: true, tokens };
  }

  // =========================================================
  // 7. TWO-FACTOR AUTHENTICATION (TOTP + Recovery Codes)
  // =========================================================
  async setupTwoFactor(user: AuthenticatedUser) {
    const secret = authenticator.generateSecret(20);
    const otpauthUrl = authenticator.keyuri(user.email, 'FORME', secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);
    const secretEncrypted = encryptSecret(secret, this.mfaKey);

    await this.prisma.twoFactorAuthentication.upsert({
      where: { userId: user.id },
      update: { secretEncrypted, enabled: false, verifiedAt: null },
      create: { userId: user.id, secretEncrypted, enabled: false },
    });

    return {
      secret,
      otpauthUrl,
      qrCodeDataUrl,
    };
  }

  async confirmTwoFactor(user: AuthenticatedUser, code: string) {
    const record = await this.prisma.twoFactorAuthentication.findUnique({
      where: { userId: user.id },
    });
    if (!record) {
      throw new BadRequestException('Two-factor setup has not been started.');
    }

    const secret = decryptSecret(record.secretEncrypted, this.mfaKey);
    const valid = authenticator.verify({ token: code.trim(), secret });
    if (!valid) {
      throw new BadRequestException('Invalid authenticator code.');
    }

    const recoveryCodes = generateRecoveryCodes(10);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.twoFactorAuthentication.update({
        where: { userId: user.id },
        data: { enabled: true, verifiedAt: now },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { mfaEnabled: true },
      }),
      this.prisma.session.update({
        where: { id: user.sessionId },
        data: { mfaVerifiedAt: now },
      }),
      this.prisma.recoveryCode.deleteMany({ where: { userId: user.id } }),
      this.prisma.recoveryCode.createMany({
        data: recoveryCodes.map((rc) => ({
          userId: user.id,
          codeHash: sha256(rc.replace(/-/g, '').toUpperCase()),
        })),
      }),
    ]);

    await this.mailService.send({
      to: user.email,
      template: 'two-factor-enabled',
      data: { name: user.firstName },
    });

    return { enabled: true, recoveryCodes };
  }

  async verifyTwoFactorLogin(mfaToken: string, code: string, meta: RequestMeta) {
    let payload: { sub: string; org: string; typ: string; rem?: boolean };
    try {
      payload = await this.jwtService.verifyAsync(mfaToken, {
        secret: this.jwtSecret,
        issuer: this.jwtIssuer,
        audience: this.jwtAudience,
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Two-factor verification session expired. Please sign in again.');
    }

    if (payload.typ !== 'mfa_pending') {
      throw new UnauthorizedException('Invalid verification token.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        twoFactorAuth: true,
        userRoles: {
          include: {
            role: { include: { rolePermissions: { include: { permission: true } } } },
          },
        },
      },
    });
    if (!user || !user.twoFactorAuth?.enabled) {
      throw new UnauthorizedException('Two-factor authentication is not active.');
    }

    const normalized = code.trim().replace(/-/g, '').toUpperCase();
    let verified = false;

    if (/^\d{6}$/.test(normalized)) {
      const secret = decryptSecret(user.twoFactorAuth.secretEncrypted, this.mfaKey);
      verified = authenticator.verify({ token: normalized, secret });
    } else {
      const rcHash = sha256(normalized);
      const rc = await this.prisma.recoveryCode.findFirst({
        where: { userId: user.id, codeHash: rcHash, usedAt: null },
      });
      if (rc) {
        await this.prisma.recoveryCode.update({
          where: { id: rc.id },
          data: { usedAt: new Date() },
        });
        verified = true;
      }
    }

    if (!verified) {
      throw new UnauthorizedException('Invalid authentication or recovery code.');
    }

    const now = new Date();
    const roles = user.userRoles.map((ur) => ur.role.slug);
    const permissions = Array.from(
      new Set(
        user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.code)),
      ),
    );

    const tokens = await this.issueSessionTokens({
      userId: user.id,
      organizationId: user.organizationId,
      roles,
      rememberMe: Boolean(payload.rem),
      mfaVerifiedAt: now,
      meta,
    });

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });

    return {
      tokens,
      user: this.formatUserResponse({ ...user, lastLoginAt: now, roles, permissions }),
    };
  }

  async disableTwoFactor(user: AuthenticatedUser, dto: DisableTwoFactorDto) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { twoFactorAuth: true },
    });
    if (!dbUser || !dbUser.twoFactorAuth?.enabled) {
      throw new BadRequestException('Two-factor authentication is not enabled.');
    }
    if (user.roles.includes('ADMIN') && process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Administrators cannot disable MFA in production.');
    }

    const pwValid = await verifyPassword(dbUser.passwordHash, dto.password);
    if (!pwValid) throw new UnauthorizedException('Invalid password.');

    const secret = decryptSecret(dbUser.twoFactorAuth.secretEncrypted, this.mfaKey);
    const codeValid = authenticator.verify({ token: dto.code.trim(), secret });
    if (!codeValid) throw new UnauthorizedException('Invalid authenticator code.');

    await this.prisma.$transaction([
      this.prisma.twoFactorAuthentication.update({
        where: { userId: user.id },
        data: { enabled: false, verifiedAt: null },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { mfaEnabled: false },
      }),
      this.prisma.recoveryCode.deleteMany({ where: { userId: user.id } }),
    ]);

    return { disabled: true };
  }

  async regenerateRecoveryCodes(user: AuthenticatedUser, code: string) {
    const record = await this.prisma.twoFactorAuthentication.findUnique({
      where: { userId: user.id },
    });
    if (!record?.enabled) {
      throw new BadRequestException('Two-factor authentication is not enabled.');
    }

    const secret = decryptSecret(record.secretEncrypted, this.mfaKey);
    if (!authenticator.verify({ token: code.trim(), secret })) {
      throw new UnauthorizedException('Invalid authenticator code.');
    }

    const recoveryCodes = generateRecoveryCodes(10);
    await this.prisma.$transaction([
      this.prisma.recoveryCode.deleteMany({ where: { userId: user.id } }),
      this.prisma.recoveryCode.createMany({
        data: recoveryCodes.map((rc) => ({
          userId: user.id,
          codeHash: sha256(rc.replace(/-/g, '').toUpperCase()),
        })),
      }),
    ]);

    return { recoveryCodes };
  }

  async getSecurityActivity(user: AuthenticatedUser) {
    const [events, remainingCodes] = await Promise.all([
      this.prisma.securityEvent.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      this.prisma.recoveryCode.count({
        where: { userId: user.id, usedAt: null },
      }),
    ]);
    return { events, remainingRecoveryCodes: remainingCodes };
  }

  // =========================================================
  // 8. GOOGLE OAUTH STATUS
  // =========================================================
  getGoogleAuthUrl(): { configured: boolean; url?: string } {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    const redirectUri = this.configService.get<string>('GOOGLE_CALLBACK_URL');
    if (!clientId || !redirectUri) {
      return { configured: false };
    }
    const state = generateOpaqueToken(24);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      access_type: 'offline',
      prompt: 'consent',
    });
    return {
      configured: true,
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    };
  }
}
