import { Body, Controller, Get, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import { OrdersService, type CreateOrderInput } from '../services/orders.service';

@ApiTags('Order Management (M07)')
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  // ---- Public Secure Order Tracking ----
  @Get('orders/track/:token')
  trackPublic(@Param('token') token: string) {
    return this.orders.trackOrderPublic(token);
  }

  // ---- Admin Dashboard & Explorer ----
  @Get('admin/orders/dashboard')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.orders.getDashboard(user);
  }

  @Get('admin/orders')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('channel') channel?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.orders.listOrders(user, {
      search,
      status,
      paymentStatus,
      channel,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Post('admin/orders')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateOrderInput) {
    return this.orders.createOrder(user, body);
  }

  @Get('admin/orders/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.orders.getOrder(user, id);
  }

  @Post('admin/orders/:id/dispatch')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  dispatch(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { courierName?: string; trackingNumber?: string },
  ) {
    return this.orders.dispatchOrder(user, id, body);
  }

  @Post('admin/orders/:id/deliver')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  deliver(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.orders.markDelivered(user, id);
  }

  @Post('admin/orders/:id/cancel')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.orders.cancelOrder(user, id, body?.reason);
  }

  @Post('admin/orders/:id/payments')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  pay(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { amount: number; method: string; reference?: string; notes?: string },
  ) {
    return this.orders.recordPayment(user, id, body);
  }

  @Post('admin/orders/:id/notes')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  addNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { body: string; isInternal?: boolean },
  ) {
    return this.orders.addNote(user, id, body.body, body.isInternal ?? true);
  }

  @Get('admin/orders/:id/invoice.pdf')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async invoicePdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() reply: FastifyReply,
  ) {
    const buf = await this.orders.generateInvoicePdf(user, id);
    reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="invoice-${id}.pdf"`)
      .send(buf);
  }

  @Post('admin/orders/intelligence/query')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  aiQuery(@CurrentUser() user: AuthenticatedUser, @Body() body: { question: string }) {
    return this.orders.queryOrderAi(user, body.question ?? '');
  }
}
