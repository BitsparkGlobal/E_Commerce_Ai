import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthService, type AuthSessionTokens } from './auth.service';
import { type AuthenticatedUser, CurrentUser, Public, Roles } from './decorators/auth.decorators';
import {
  ChangePasswordDto,
  DisableTwoFactorDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResendOtpDto,
  ResendVerificationDto,
  ResetPasswordDto,
  TotpCodeDto,
  VerifyEmailDto,
  VerifyOtpDto,
  VerifyTwoFactorLoginDto,
} from './dto/auth.dto';
import {
  ACCESS_TOKEN_COOKIE,
  CSRF_TOKEN_COOKIE,
  JwtAuthGuard,
  REFRESH_TOKEN_COOKIE,
  RolesGuard,
} from './guards/auth.guards';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly cookieSecure: boolean;

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    this.cookieSecure =
      this.configService.get<boolean>('COOKIE_SECURE', false) ||
      this.configService.get<string>('NODE_ENV') === 'production';
  }

  private getMeta(req: FastifyRequest) {
    const forwarded = req.headers['x-forwarded-for'];
    const ipAddress =
      typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.ip;
    const userAgent =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;
    return { ipAddress, userAgent };
  }

  private setAuthCookies(reply: FastifyReply, tokens: AuthSessionTokens) {
    reply.setCookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60,
    });
    reply.setCookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      path: '/api/v1/auth',
      expires: tokens.expiresAt,
    });
    reply.setCookie(CSRF_TOKEN_COOKIE, tokens.csrfToken, {
      httpOnly: false,
      secure: this.cookieSecure,
      sameSite: 'lax',
      path: '/',
      expires: tokens.expiresAt,
    });
  }

  private clearAuthCookies(reply: FastifyReply) {
    reply.clearCookie(ACCESS_TOKEN_COOKIE, { path: '/' });
    reply.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/api/v1/auth' });
    reply.clearCookie(CSRF_TOKEN_COOKIE, { path: '/' });
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a new USER account and send email verification OTP' })
  register(@Body() dto: RegisterDto, @Req() req: FastifyRequest) {
    return this.authService.register(dto, this.getMeta(req));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Authenticate with email & password' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.login(dto, this.getMeta(req));
    if ('tokens' in result) {
      this.setAuthCookies(reply, result.tokens);
      return {
        user: result.user,
        redirectTo: result.user.redirectTo,
        csrfToken: result.tokens.csrfToken,
      };
    }
    return result;
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ApiOperation({ summary: 'Logout current session' })
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const res = await this.authService.logout(user);
    this.clearAuthCookies(reply);
    return res;
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('logout-all')
  @ApiOperation({ summary: 'Revoke all active sessions for the current user' })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const res = await this.authService.logoutAll(user);
    this.clearAuthCookies(reply);
    return res;
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  async refresh(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const cookies = (req as FastifyRequest & { cookies?: Record<string, string> }).cookies;
    const rawRefresh = cookies?.[REFRESH_TOKEN_COOKIE];
    const tokens = await this.authService.refresh(rawRefresh, this.getMeta(req));
    this.setAuthCookies(reply, tokens);
    return {
      refreshed: true,
      sessionId: tokens.sessionId,
      csrfToken: tokens.csrfToken,
    };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile and roles' })
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user);
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  @ApiOperation({ summary: 'Verify email using 6-digit OTP challenge' })
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.challengeId, dto.code);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  @ApiOperation({ summary: 'Resend email verification OTP with cooldown' })
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-otp')
  @ApiOperation({ summary: 'Verify purpose-bound OTP challenge' })
  verifyOtp(@Body() dto: VerifyOtpDto, @Req() req: FastifyRequest) {
    return this.authService.verifyOtp(dto, this.getMeta(req));
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('resend-otp')
  @ApiOperation({ summary: 'Resend purpose-bound OTP challenge' })
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  @ApiOperation({ summary: 'Start password recovery (generic non-enumerating response)' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password using single-use restricted recovery grant' })
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req: FastifyRequest) {
    return this.authService.resetPassword(dto, this.getMeta(req));
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('change-password')
  @ApiOperation({ summary: 'Change password and rotate current session' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const res = await this.authService.changePassword(user, dto, this.getMeta(req));
    this.setAuthCookies(reply, res.tokens);
    return { changed: true, csrfToken: res.tokens.csrfToken };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('sessions')
  @ApiOperation({ summary: 'List active device sessions' })
  getSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getSessions(user);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Revoke a specific device session' })
  revokeSession(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.authService.revokeSession(user, id);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('security/activity')
  @ApiOperation({ summary: 'Get recent security events and remaining recovery codes' })
  getSecurityActivity(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getSecurityActivity(user);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('2fa/setup')
  @ApiOperation({ summary: 'Generate TOTP authenticator secret and QR code' })
  setupTwoFactor(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.setupTwoFactor(user);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('2fa/confirm')
  @ApiOperation({ summary: 'Verify first TOTP code and enable 2FA with recovery codes' })
  confirmTwoFactor(@CurrentUser() user: AuthenticatedUser, @Body() dto: TotpCodeDto) {
    return this.authService.confirmTwoFactor(user, dto.code);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('2fa/verify')
  @ApiOperation({ summary: 'Complete login with TOTP or one-time recovery code' })
  async verifyTwoFactor(
    @Body() dto: VerifyTwoFactorLoginDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.authService.verifyTwoFactorLogin(
      dto.mfaToken,
      dto.code,
      this.getMeta(req),
    );
    this.setAuthCookies(reply, result.tokens);
    return {
      user: result.user,
      redirectTo: result.user.redirectTo,
      csrfToken: result.tokens.csrfToken,
    };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('2fa/disable')
  @ApiOperation({ summary: 'Disable two-factor authentication' })
  disableTwoFactor(@CurrentUser() user: AuthenticatedUser, @Body() dto: DisableTwoFactorDto) {
    return this.authService.disableTwoFactor(user, dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('2fa/recovery')
  @ApiOperation({ summary: 'Regenerate one-time recovery codes' })
  regenerateRecovery(@CurrentUser() user: AuthenticatedUser, @Body() dto: TotpCodeDto) {
    return this.authService.regenerateRecoveryCodes(user, dto.code);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('admin/ping')
  @ApiOperation({ summary: 'Verify ADMIN role-protected access' })
  adminPing(@CurrentUser() user: AuthenticatedUser) {
    return { ok: true, role: 'ADMIN', email: user.email };
  }

  @Public()
  @Get('google')
  @ApiOperation({ summary: 'Initiate Google OAuth flow (configurable)' })
  googleAuth() {
    const res = this.authService.getGoogleAuthUrl();
    if (!res.configured) {
      throw new ServiceUnavailableException(
        'Google OAuth is not configured in this environment. Set GOOGLE_CLIENT_ID and GOOGLE_CALLBACK_URL.',
      );
    }
    return res;
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({ summary: 'Google OAuth callback endpoint' })
  googleCallback() {
    const res = this.authService.getGoogleAuthUrl();
    if (!res.configured) {
      throw new ServiceUnavailableException('Google OAuth is not configured.');
    }
    return { status: 'configured' };
  }
}
