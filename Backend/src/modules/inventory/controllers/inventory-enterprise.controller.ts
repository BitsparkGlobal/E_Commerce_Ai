import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import { InventoryEnterpriseService } from '../services/inventory-enterprise.service';

@ApiTags('Enterprise Inventory (M05) & Warehouse Management (M06)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class InventoryEnterpriseController {
  constructor(private readonly ent: InventoryEnterpriseService) {}

  // ---- Dashboard Analytics ----
  @Get('inventory/dashboard')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.getDashboardAnalytics(user);
  }

  // ---- Reconciliation & Valuation ----
  @Get('inventory/reconciliation')
  reconcile(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.reconcileLedger(user);
  }

  @Post('inventory/cost-layers/backfill')
  backfillCostLayers(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.backfillMissingCostLayers(user);
  }

  @Get('inventory/valuation')
  valuation(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.getValuation(user);
  }

  // ---- Replenishment, ABC/XYZ, Forecasting & AI Intelligence ----
  @Get('inventory/replenishment')
  replenishment(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.getReplenishmentAndIntelligence(user);
  }

  @Post('inventory/intelligence/query')
  aiQuery(@CurrentUser() user: AuthenticatedUser, @Body() body: { question: string }) {
    return this.ent.queryAiAssistant(user, body.question ?? '');
  }

  // ---- Warehouses & Locations (M06) ----
  @Get('warehouses')
  listWarehouses(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.listWarehousesFull(user);
  }

  @Post('warehouses')
  upsertWarehouse(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      id?: string;
      name: string;
      code: string;
      warehouseType?: string;
      city?: string;
      province?: string;
      country?: string;
      address?: string;
      phone?: string;
      email?: string;
      managerName?: string;
      capacityUnits?: number;
      priority?: number;
      canReceive?: boolean;
      canShip?: boolean;
      canPickup?: boolean;
      canReturn?: boolean;
      isDefault?: boolean;
      isActive?: boolean;
    },
  ) {
    return this.ent.createOrUpdateWarehouse(user, body);
  }

  @Get('warehouses/:id/locations')
  listLocations(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ent.listLocations(user, id);
  }

  @Post('warehouses/:id/locations/bulk')
  bulkLocations(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      zone: string;
      aisle: string;
      rackCount: number;
      shelfCount: number;
      binCount: number;
      locationType?: string;
      capacityUnits?: number;
    },
  ) {
    return this.ent.createBulkLocations(user, id, body);
  }

  @Post('warehouses/:id/pick-route')
  pickRoute(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { locationIds?: string[] },
  ) {
    return this.ent.optimizePickList(user, id, body.locationIds ?? []);
  }

  // ---- Stock Transfers (Phase 4.8) ----
  @Get('inventory/transfers')
  listTransfers(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.listTransfers(user);
  }

  @Post('inventory/transfers')
  createTransfer(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      sourceWarehouseId: string;
      destinationWarehouseId: string;
      notes?: string;
      lines: Array<{ variantId: string; requestedQty: number }>;
    },
  ) {
    return this.ent.createTransfer(user, body);
  }

  @Post('inventory/transfers/:id/approve')
  approveTransfer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ent.approveTransfer(user, id);
  }

  @Post('inventory/transfers/:id/dispatch')
  dispatchTransfer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ent.dispatchTransfer(user, id);
  }

  @Post('inventory/transfers/:id/receive')
  receiveTransfer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      lines: Array<{
        lineId: string;
        receivedQty: number;
        damagedQty?: number;
        discrepancyNote?: string;
      }>;
    },
  ) {
    return this.ent.receiveTransfer(user, id, body);
  }

  // ---- Goods Receiving / GRN (Phase 4.6) ----
  @Get('inventory/receiving')
  listReceipts(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.listReceipts(user);
  }

  @Post('inventory/receiving')
  createReceipt(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      warehouseId: string;
      supplierName?: string;
      poReference?: string;
      invoiceNumber?: string;
      notes?: string;
      lines: Array<{
        variantId: string;
        orderedQty?: number;
        receivedQty: number;
        acceptedQty: number;
        quarantinedQty?: number;
        damagedQty?: number;
        unitCost: number;
        batchNumber?: string;
        defectNotes?: string;
      }>;
    },
  ) {
    return this.ent.createReceipt(user, body);
  }

  @Post('inventory/receiving/:id/post')
  postReceipt(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ent.postReceipt(user, id);
  }

  // ---- Stock Adjustments & Approvals (Phase 4.7) ----
  @Get('inventory/adjustment-requests')
  listAdjustments(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.listAdjustmentRequests(user);
  }

  @Post('inventory/adjustment-requests')
  createAdjustment(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      warehouseId: string;
      variantId: string;
      adjustmentType: string;
      quantityDelta: number;
      reason: string;
      notes?: string;
    },
  ) {
    return this.ent.createAdjustmentRequest(user, body);
  }

  @Post('inventory/adjustment-requests/:id/decide')
  decideAdjustment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean },
  ) {
    return this.ent.decideAdjustment(user, id, Boolean(body.approve));
  }

  // ---- Stock Counts (Phase 4.10) ----
  @Get('inventory/counts')
  listCounts(@CurrentUser() user: AuthenticatedUser) {
    return this.ent.listCounts(user);
  }

  @Post('inventory/counts')
  createCount(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: { warehouseId: string; countType?: string; isBlind?: boolean; notes?: string },
  ) {
    return this.ent.createStockCount(user, body);
  }

  @Post('inventory/counts/:id/submit')
  submitCount(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { lines: Array<{ lineId: string; countedQty: number }> },
  ) {
    return this.ent.submitCountQuantities(user, id, body);
  }

  @Post('inventory/counts/:id/post')
  postCount(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ent.postStockCount(user, id);
  }

  @Get('inventory/health')
  health(@Query('check') check?: string) {
    return { status: 'ok', module: 'M05/M06', check: check ?? 'basic' };
  }

  // ---- Phase 4.17: Barcode Lookup & 2D Warehouse Layout Persistence ----
  @Get('inventory/barcode/:code')
  lookupBarcode(@CurrentUser() user: AuthenticatedUser, @Param('code') code: string) {
    return this.ent.lookupBarcode(user, decodeURIComponent(code));
  }

  @Post('warehouses/:id/layout')
  saveLayout(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      nodes: Array<{
        id: string;
        layoutX: number;
        layoutY: number;
        layoutW?: number;
        layoutH?: number;
        locationType?: string;
        isBlocked?: boolean;
      }>;
    },
  ) {
    return this.ent.saveWarehouseLayout(user, id, body.nodes ?? []);
  }
}
