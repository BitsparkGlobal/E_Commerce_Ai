import { Body, Controller, Delete, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/auth.guards';
import { CustomerAccountService } from './customer-account.service';

@ApiTags('Customer Self-Service Account Portal (M10)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('account')
export class CustomerAccountController {
  constructor(private readonly account: CustomerAccountService) {}

  @Get('profile')
  profile(@CurrentUser() user: AuthenticatedUser) {
    return this.account.getProfile(user);
  }

  @Patch('profile')
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: { firstName?: string; lastName?: string; phone?: string; city?: string; province?: string; preferredLanguage?: string },
  ) {
    return this.account.updateProfile(user, body);
  }

  @Get('addresses')
  addresses(@CurrentUser() user: AuthenticatedUser) {
    return this.account.listAddresses(user);
  }

  @Post('addresses')
  addAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: { label?: string; fullName: string; phone: string; province?: string; city: string; area?: string; postalCode?: string; streetLine: string; landmark?: string; isDefault?: boolean },
  ) {
    return this.account.addAddress(user, body);
  }

  @Delete('addresses/:id')
  deleteAddress(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.account.deleteAddress(user, id);
  }

  @Get('preferences')
  getPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.account.getPreferences(user);
  }

  @Put('preferences')
  savePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { preferredSize?: string; preferredFit?: string; colors?: string[]; fabrics?: string[] },
  ) {
    return this.account.savePreferences(user, body);
  }

  @Get('measurements')
  measurements(@CurrentUser() user: AuthenticatedUser) {
    return this.account.listMeasurements(user);
  }

  @Post('measurements')
  saveMeasurement(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: { category?: string; preferredFit?: string; unit?: 'CM' | 'IN'; chest?: number; waist?: number; shoulder?: number; hip?: number; length?: number },
  ) {
    return this.account.saveMeasurement(user, body);
  }

  @Delete('measurements/:id')
  deleteMeasurement(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.account.deleteMeasurement(user, id);
  }

  @Get('consents')
  consents(@CurrentUser() user: AuthenticatedUser) {
    return this.account.getConsents(user);
  }

  @Patch('consents')
  updateConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { channel: 'EMAIL' | 'SMS'; granted: boolean },
  ) {
    return this.account.updateConsent(user, body);
  }

  @Get('orders')
  orders(@CurrentUser() user: AuthenticatedUser) {
    return this.account.getOwnOrders(user);
  }

  @Get('store-credit')
  storeCredit(@CurrentUser() user: AuthenticatedUser) {
    return this.account.getOwnStoreCredit(user);
  }
}
