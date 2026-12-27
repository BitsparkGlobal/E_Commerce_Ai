-- AlterTable
ALTER TABLE `inv_balances` ADD COLUMN `blocked` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `defaultLocationId` CHAR(36) NULL,
    ADD COLUMN `inTransit` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `incoming` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `reorderPoint` INTEGER NOT NULL DEFAULT 25,
    ADD COLUMN `reorderQuantity` INTEGER NOT NULL DEFAULT 50;

-- AlterTable
ALTER TABLE `inv_movements` ADD COLUMN `correlationId` VARCHAR(100) NULL,
    ADD COLUMN `destLocationId` CHAR(36) NULL,
    ADD COLUMN `sourceLocationId` CHAR(36) NULL,
    ADD COLUMN `totalCost` DECIMAL(16, 2) NULL,
    ADD COLUMN `unitCost` DECIMAL(14, 2) NULL;

-- AlterTable
ALTER TABLE `inv_warehouses` ADD COLUMN `canPickup` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `canReceive` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `canReturn` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `canShip` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `capacityUnits` INTEGER NOT NULL DEFAULT 10000,
    ADD COLUMN `country` VARCHAR(80) NOT NULL DEFAULT 'Pakistan',
    ADD COLUMN `email` VARCHAR(140) NULL,
    ADD COLUMN `managerName` VARCHAR(140) NULL,
    ADD COLUMN `metadata` JSON NULL,
    ADD COLUMN `phone` VARCHAR(40) NULL,
    ADD COLUMN `postalCode` VARCHAR(20) NULL,
    ADD COLUMN `priority` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `province` VARCHAR(80) NULL,
    ADD COLUMN `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Karachi',
    ADD COLUMN `warehouseType` VARCHAR(40) NOT NULL DEFAULT 'MAIN_WAREHOUSE';

-- CreateTable
CREATE TABLE `wh_locations` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `code` VARCHAR(80) NOT NULL,
    `locationType` VARCHAR(32) NOT NULL DEFAULT 'STORAGE',
    `zone` VARCHAR(32) NOT NULL,
    `aisle` VARCHAR(24) NOT NULL,
    `rack` VARCHAR(24) NOT NULL,
    `shelf` VARCHAR(24) NOT NULL,
    `bin` VARCHAR(24) NOT NULL,
    `capacityUnits` INTEGER NOT NULL DEFAULT 500,
    `occupiedUnits` INTEGER NOT NULL DEFAULT 0,
    `priority` INTEGER NOT NULL DEFAULT 1,
    `isBlocked` BOOLEAN NOT NULL DEFAULT false,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `layoutX` INTEGER NOT NULL DEFAULT 0,
    `layoutY` INTEGER NOT NULL DEFAULT 0,
    `layoutW` INTEGER NOT NULL DEFAULT 1,
    `layoutH` INTEGER NOT NULL DEFAULT 1,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `wh_locations_organizationId_warehouseId_locationType_idx`(`organizationId`, `warehouseId`, `locationType`),
    UNIQUE INDEX `wh_locations_organizationId_warehouseId_code_key`(`organizationId`, `warehouseId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_transfers` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `transferNumber` VARCHAR(60) NOT NULL,
    `sourceWarehouseId` CHAR(36) NOT NULL,
    `destinationWarehouseId` CHAR(36) NOT NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    `notes` TEXT NULL,
    `requestedById` CHAR(36) NULL,
    `approvedById` CHAR(36) NULL,
    `dispatchedAt` DATETIME(3) NULL,
    `receivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `inv_transfers_organizationId_status_idx`(`organizationId`, `status`),
    UNIQUE INDEX `inv_transfers_organizationId_transferNumber_key`(`organizationId`, `transferNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_transfer_lines` (
    `id` CHAR(36) NOT NULL,
    `transferId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `requestedQty` INTEGER NOT NULL,
    `dispatchedQty` INTEGER NOT NULL DEFAULT 0,
    `receivedQty` INTEGER NOT NULL DEFAULT 0,
    `damagedQty` INTEGER NOT NULL DEFAULT 0,
    `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `discrepancyNote` VARCHAR(255) NULL,

    INDEX `inv_transfer_lines_transferId_idx`(`transferId`),
    INDEX `inv_transfer_lines_variantId_idx`(`variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_goods_receipts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `grnNumber` VARCHAR(60) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `supplierName` VARCHAR(160) NULL,
    `poReference` VARCHAR(80) NULL,
    `invoiceNumber` VARCHAR(80) NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    `notes` TEXT NULL,
    `receivedById` CHAR(36) NULL,
    `receivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `inv_goods_receipts_organizationId_status_idx`(`organizationId`, `status`),
    UNIQUE INDEX `inv_goods_receipts_organizationId_grnNumber_key`(`organizationId`, `grnNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_goods_receipt_lines` (
    `id` CHAR(36) NOT NULL,
    `receiptId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `orderedQty` INTEGER NOT NULL DEFAULT 0,
    `receivedQty` INTEGER NOT NULL,
    `acceptedQty` INTEGER NOT NULL DEFAULT 0,
    `quarantinedQty` INTEGER NOT NULL DEFAULT 0,
    `damagedQty` INTEGER NOT NULL DEFAULT 0,
    `rejectedQty` INTEGER NOT NULL DEFAULT 0,
    `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `batchNumber` VARCHAR(80) NULL,
    `defectNotes` VARCHAR(255) NULL,

    INDEX `inv_goods_receipt_lines_receiptId_idx`(`receiptId`),
    INDEX `inv_goods_receipt_lines_variantId_idx`(`variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_adjustment_requests` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `requestNumber` VARCHAR(60) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `adjustmentType` VARCHAR(40) NOT NULL,
    `expectedOnHand` INTEGER NOT NULL,
    `quantityDelta` INTEGER NOT NULL,
    `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `costImpact` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `reason` VARCHAR(255) NOT NULL,
    `notes` TEXT NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
    `requestedById` CHAR(36) NULL,
    `approvedById` CHAR(36) NULL,
    `postedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `inv_adjustment_requests_organizationId_status_idx`(`organizationId`, `status`),
    UNIQUE INDEX `inv_adjustment_requests_organizationId_requestNumber_key`(`organizationId`, `requestNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_stock_counts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `countNumber` VARCHAR(60) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `countType` VARCHAR(32) NOT NULL DEFAULT 'CYCLE',
    `isBlind` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(32) NOT NULL DEFAULT 'IN_PROGRESS',
    `notes` TEXT NULL,
    `createdById` CHAR(36) NULL,
    `approvedById` CHAR(36) NULL,
    `postedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `inv_stock_counts_organizationId_status_idx`(`organizationId`, `status`),
    UNIQUE INDEX `inv_stock_counts_organizationId_countNumber_key`(`organizationId`, `countNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_stock_count_lines` (
    `id` CHAR(36) NOT NULL,
    `stockCountId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `expectedQty` INTEGER NOT NULL,
    `countedQty` INTEGER NULL,
    `varianceQty` INTEGER NOT NULL DEFAULT 0,
    `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `varianceValue` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,

    INDEX `inv_stock_count_lines_stockCountId_idx`(`stockCountId`),
    INDEX `inv_stock_count_lines_variantId_idx`(`variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_cost_layers` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `sourceType` VARCHAR(40) NOT NULL,
    `sourceRef` VARCHAR(100) NULL,
    `receivedQty` INTEGER NOT NULL,
    `remainingQty` INTEGER NOT NULL,
    `unitCost` DECIMAL(14, 2) NOT NULL,
    `landedCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `inv_cost_layers_organizationId_warehouseId_variantId_receive_idx`(`organizationId`, `warehouseId`, `variantId`, `receivedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_reorder_policies` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `leadTimeDays` INTEGER NOT NULL DEFAULT 14,
    `serviceLevelPct` DECIMAL(5, 2) NOT NULL DEFAULT 95.00,
    `orderCost` DECIMAL(14, 2) NOT NULL DEFAULT 1500.00,
    `holdingCostPct` DECIMAL(5, 2) NOT NULL DEFAULT 20.00,
    `minOrderQty` INTEGER NOT NULL DEFAULT 10,
    `packSize` INTEGER NOT NULL DEFAULT 5,
    `safetyStock` INTEGER NOT NULL DEFAULT 10,
    `reorderPoint` INTEGER NOT NULL DEFAULT 25,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `inv_reorder_policies_organizationId_variantId_key`(`organizationId`, `variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `wh_locations` ADD CONSTRAINT `wh_locations_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wh_locations` ADD CONSTRAINT `wh_locations_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_transfers` ADD CONSTRAINT `inv_transfers_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_transfers` ADD CONSTRAINT `inv_transfers_sourceWarehouseId_fkey` FOREIGN KEY (`sourceWarehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_transfers` ADD CONSTRAINT `inv_transfers_destinationWarehouseId_fkey` FOREIGN KEY (`destinationWarehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_transfer_lines` ADD CONSTRAINT `inv_transfer_lines_transferId_fkey` FOREIGN KEY (`transferId`) REFERENCES `inv_transfers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_goods_receipts` ADD CONSTRAINT `inv_goods_receipts_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_goods_receipts` ADD CONSTRAINT `inv_goods_receipts_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_goods_receipt_lines` ADD CONSTRAINT `inv_goods_receipt_lines_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `inv_goods_receipts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_adjustment_requests` ADD CONSTRAINT `inv_adjustment_requests_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_adjustment_requests` ADD CONSTRAINT `inv_adjustment_requests_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_stock_counts` ADD CONSTRAINT `inv_stock_counts_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_stock_counts` ADD CONSTRAINT `inv_stock_counts_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_stock_count_lines` ADD CONSTRAINT `inv_stock_count_lines_stockCountId_fkey` FOREIGN KEY (`stockCountId`) REFERENCES `inv_stock_counts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_cost_layers` ADD CONSTRAINT `inv_cost_layers_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_cost_layers` ADD CONSTRAINT `inv_cost_layers_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_reorder_policies` ADD CONSTRAINT `inv_reorder_policies_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
