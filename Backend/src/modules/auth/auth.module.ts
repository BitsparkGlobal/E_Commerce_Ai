import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import {
  AccountStatusGuard,
  JwtAuthGuard,
  MfaGuard,
  PermissionsGuard,
  RolesGuard,
  SessionGuard,
  VerifiedEmailGuard,
} from './guards/auth.guards';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtAuthGuard,
    SessionGuard,
    RolesGuard,
    PermissionsGuard,
    VerifiedEmailGuard,
    AccountStatusGuard,
    MfaGuard,
  ],
  exports: [
    AuthService,
    JwtModule,
    JwtAuthGuard,
    SessionGuard,
    RolesGuard,
    PermissionsGuard,
    VerifiedEmailGuard,
    AccountStatusGuard,
    MfaGuard,
  ],
})
export class AuthModule {}
