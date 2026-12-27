import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import type { SegmentRuleCondition } from '../algorithms/crm-algorithms';
import { CustomersService } from '../services/customers.service';

@ApiTags('Customer Relationship Management (M10)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/customers')
export class CustomersController {
  constructor(private readonly crm: CustomersService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.getDashboard(user);
  }

  @Get('rfm')
  rfm(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.getRfmReport(user);
  }

  @Get('segments')
  listSegments(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.listSegments(user);
  }

  @Post('segments')
  createSegment(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { name: string; description?: string; logic?: 'AND' | 'OR'; rules: SegmentRuleCondition[] },
  ) {
    return this.crm.createSegment(user, body);
  }

  @Get('duplicates')
  duplicates(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.findDuplicates(user);
  }

  @Post('merge')
  merge(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { survivingId: string; mergedId: string; reason: string },
  ) {
    return this.crm.mergeCustomers(user, body);
  }

  @Get('cohorts')
  cohorts(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.getCohortRetention(user);
  }

  @Post('import')
  importBulk(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      dryRun?: boolean;
      rows: Array<{ firstName?: string; lastName?: string; phone?: string; email?: string; city?: string; province?: string; customerType?: string }>;
    },
  ) {
    return this.crm.importCustomersBulk(user, body);
  }

  @Get('automations')
  listAutomations(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.listAutomations(user);
  }

  @Post('automations')
  createAutomation(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      name: string;
      triggerEvent: string;
      actionType: string;
      conditionJson?: object;
      actionConfig?: object;
      graphJson?: object;
      isActive?: boolean;
    },
  ) {
    return this.crm.createAutomation(user, body);
  }

  @Post('automations/:id/toggle')
  toggleAutomation(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.crm.toggleAutomation(user, id);
  }

  @Post('automations/:id/execute')
  executeAutomation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { customerId: string; eventId: string },
  ) {
    return this.crm.executeAutomation(user, id, body);
  }

  @Get('export.csv')
  async exportCsv(@CurrentUser() user: AuthenticatedUser, @Res() reply: FastifyReply) {
    const csv = await this.crm.exportCustomersCsv(user);
    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="forme-customers.csv"')
      .send(csv);
  }

  @Post('intelligence/query')
  aiQuery(@CurrentUser() user: AuthenticatedUser, @Body() body: { question: string }) {
    return this.crm.queryCustomerAi(user, body.question ?? '');
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('search') search?: string,
    @Query('customerType') customerType?: string,
    @Query('status') status?: string,
    @Query('city') city?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.crm.listCustomers(user, {
      search,
      customerType,
      status,
      city,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      firstName: string;
      lastName?: string;
      customerType?: string;
      primaryPhone?: string;
      primaryEmail?: string;
      city?: string;
      province?: string;
      companyName?: string;
      preferredSize?: string;
      preferredCategory?: string;
      preferredFabric?: string;
      preferredPayment?: string;
      marketingEmailConsent?: boolean;
      marketingSmsConsent?: boolean;
      idempotencyKey?: string;
    },
  ) {
    return this.crm.createCustomer(user, body);
  }

  @Get(':id')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.crm.getCustomer360(user, id);
  }

  @Post(':id/notes')
  addNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { body: string },
  ) {
    return this.crm.addNote(user, id, body.body);
  }

  @Post(':id/tasks')
  addTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { title: string; priority?: string; dueDate?: string },
  ) {
    return this.crm.addTask(user, id, body);
  }

  @Post(':id/measurements')
  upsertMeasurement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      category: string;
      preferredFit?: string;
      unit?: 'CM' | 'IN';
      chest?: number;
      waist?: number;
      shoulder?: number;
      hip?: number;
      length?: number;
    },
  ) {
    return this.crm.upsertMeasurement(user, id, body);
  }

  @Post(':id/consent')
  updateConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { channel: 'EMAIL' | 'SMS' | 'WHATSAPP'; purpose: 'MARKETING' | 'TRANSACTIONAL'; granted: boolean },
  ) {
    return this.crm.updateConsent(user, id, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      firstName?: string;
      lastName?: string;
      customerType?: string;
      primaryPhone?: string;
      primaryEmail?: string;
      city?: string;
      province?: string;
      preferredSize?: string;
      preferredCategory?: string;
      preferredFabric?: string;
      preferredPayment?: string;
    },
  ) {
    return this.crm.updateCustomer(user, id, body);
  }

  @Post(':id/archive')
  archive(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.crm.archiveCustomer(user, id);
  }

  @Post(':id/anonymize')
  anonymize(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.crm.anonymizeCustomer(user, id);
  }

  @Post(':id/addresses')
  addAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: { label?: string; fullName: string; phone: string; province?: string; city: string; area?: string; postalCode?: string; streetLine: string; landmark?: string; isDefault?: boolean },
  ) {
    return this.crm.addAddress(user, id, body);
  }

  @Delete(':id/addresses/:addressId')
  deleteAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('addressId') addressId: string,
  ) {
    return this.crm.deleteAddress(user, id, addressId);
  }
}
