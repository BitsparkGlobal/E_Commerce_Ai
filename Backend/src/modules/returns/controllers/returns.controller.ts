import { Body, Controller, Get, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import { ReturnsService } from '../services/returns.service';

@ApiTags('Returns, Refunds, Exchanges & Reverse Logistics (M09)')
@Controller()
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  // ---- Public Token-Scoped Return Tracking & Self-Service Portal ----
  @Get('returns/track/:token')
  trackPublic(@Param('token') token: string) {
    return this.returns.trackReturnPublic(token);
  }

  @Get('returns/policy')
  publicPolicy() {
    return this.returns.getPublicPolicy();
  }

  @Post('returns/request/lookup')
  lookupPublic(@Body() body: { orderNumber: string; customerPhone: string }) {
    return this.returns.lookupOrderForPublicReturn(body.orderNumber, body.customerPhone);
  }

  @Post('returns/request')
  submitPublic(
    @Body()
    body: {
      orderNumber: string;
      customerPhone: string;
      resolutionType?: string;
      customerNotes?: string;
      idempotencyKey?: string;
      items: Array<{ orderItemId: string; quantity: number; reason: string }>;
    },
  ) {
    return this.returns.submitPublicReturn(body);
  }

  // ---- Admin Dashboard & Analytics ----
  @Get('admin/returns/dashboard')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.returns.getDashboard(user);
  }

  // ---- Policies & Simulator ----
  @Get('admin/returns/policies')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listPolicies(@CurrentUser() user: AuthenticatedUser) {
    return this.returns.listPolicies(user);
  }

  @Post('admin/returns/policies')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  createPolicy(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      name: string;
      returnWindowDays?: number;
      exchangeWindowDays?: number;
      restockingFeePct?: number;
      returnShippingFee?: number;
      exchangeShippingFee?: number;
      freeFirstExchange?: boolean;
      requireOriginalTags?: boolean;
      requireEvidence?: boolean;
      isDefault?: boolean;
    },
  ) {
    return this.returns.createPolicy(user, body);
  }

  @Post('admin/returns/eligibility')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  simulate(@CurrentUser() user: AuthenticatedUser, @Body() body: { orderRef: string }) {
    return this.returns.simulateEligibility(user, body.orderRef);
  }

  // ---- Return Requests ----
  @Get('admin/returns')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('resolutionType') resolutionType?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.returns.listReturns(user, {
      search,
      status,
      resolutionType,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Post('admin/returns')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      orderId: string;
      resolutionType?: string;
      returnMethod?: string;
      customerNotes?: string;
      idempotencyKey?: string;
      items: Array<{ orderItemId: string; quantity: number; reason: string }>;
    },
  ) {
    return this.returns.createReturn(user, body);
  }

  @Get('admin/returns/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.returns.getReturn(user, id);
  }

  @Post('admin/returns/:id/approve')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() body: { note?: string }) {
    return this.returns.approveReturn(user, id, body?.note);
  }

  @Post('admin/returns/:id/reject')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  reject(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() body: { reason: string }) {
    return this.returns.rejectReturn(user, id, body?.reason);
  }

  @Post('admin/returns/:id/receive')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  receive(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() body: { warehouseId?: string }) {
    return this.returns.receiveIntoQuarantine(user, id, body?.warehouseId);
  }

  @Post('admin/returns/:id/inspect')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  inspect(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      items: Array<{
        returnItemId: string;
        restockQty: number;
        damagedQty: number;
        repairQty?: number;
        checks?: {
          correctProduct: boolean;
          correctColorSize: boolean;
          originalTags: boolean;
          fabricIntact: boolean;
          noStainsOrOdor: boolean;
          noVisibleWear: boolean;
        };
        notes?: string;
      }>;
    },
  ) {
    return this.returns.inspectAndDispose(user, id, body);
  }

  // ---- Exchanges ----
  @Get('admin/returns/exchanges/list')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listExchanges(@CurrentUser() user: AuthenticatedUser) {
    return this.returns.listExchanges(user);
  }

  @Post('admin/returns/exchanges')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  createExchange(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      returnRequestId: string;
      originalOrderItemId: string;
      replacementVariantId: string;
      exchangeType?: 'SIZE' | 'COLOR' | 'PRODUCT' | 'DEFECTIVE';
      quantity?: number;
      exchangeShippingFee?: number;
      waiveShipping?: boolean;
      idempotencyKey?: string;
    },
  ) {
    return this.returns.createExchange(user, body);
  }

  // ---- Refunds ----
  @Get('admin/returns/refunds/list')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listRefunds(@CurrentUser() user: AuthenticatedUser) {
    return this.returns.listRefunds(user);
  }

  @Post('admin/returns/refunds')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  createRefund(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      orderId: string;
      returnRequestId?: string;
      method: string;
      amount: number;
      bankReference?: string;
      notes?: string;
      idempotencyKey?: string;
    },
  ) {
    return this.returns.createRefund(user, body);
  }

  // ---- Store Credit ----
  @Get('admin/returns/store-credit/list')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listStoreCredits(@CurrentUser() user: AuthenticatedUser) {
    return this.returns.listStoreCredits(user);
  }

  @Post('admin/returns/store-credit')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  issueStoreCredit(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { customerPhone: string; customerName: string; amount: number; reason?: string; idempotencyKey?: string },
  ) {
    return this.returns.issueStoreCredit(user, body);
  }

  @Post('admin/returns/store-credit/:id/redeem')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  redeemStoreCredit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { amount: number; referenceId?: string },
  ) {
    return this.returns.redeemStoreCredit(user, id, body.amount, body.referenceId);
  }

  @Get('admin/returns/:id/credit-note.pdf')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async creditNotePdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ) {
    const buf = await this.returns.generateCreditNotePdf(user, id);
    reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="credit-note-${id}.pdf"`)
      .send(buf);
  }

  @Post('admin/returns/refunds/:id/mark-unknown')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  markUnknown(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.returns.markRefundUnknown(user, id, body?.reason);
  }

  @Post('admin/returns/refunds/:id/reconcile')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  reconcileRefund(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { outcome: 'SUCCEEDED' | 'FAILED'; providerReference?: string },
  ) {
    return this.returns.reconcileRefund(user, id, body.outcome, body.providerReference);
  }

  @Get('admin/returns/customer-summary/:phone')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  crmSummary(@CurrentUser() user: AuthenticatedUser, @Param('phone') phone: string) {
    return this.returns.getCustomerCrmSummary(user, phone);
  }

  // ---- AI Intelligence ----
  @Post('admin/returns/intelligence/query')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  aiQuery(@CurrentUser() user: AuthenticatedUser, @Body() body: { question: string }) {
    return this.returns.queryReturnsAi(user, body.question ?? '');
  }
}
