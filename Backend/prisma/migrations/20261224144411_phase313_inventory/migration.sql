-- CreateTable
CREATE TABLE `inv_warehouses` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(140) NOT NULL,
    `code` VARCHAR(40) NOT NULL,
    `city` VARCHAR(80) NULL,
    `address` VARCHAR(255) NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `inv_warehouses_organizationId_isActive_idx`(`organizationId`, `isActive`),
    UNIQUE INDEX `inv_warehouses_organizationId_code_key`(`organizationId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_balances` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `onHand` INTEGER NOT NULL DEFAULT 0,
    `reserved` INTEGER NOT NULL DEFAULT 0,
    `damaged` INTEGER NOT NULL DEFAULT 0,
    `quarantined` INTEGER NOT NULL DEFAULT 0,
    `safetyStock` INTEGER NOT NULL DEFAULT 0,
    `lowStockThreshold` INTEGER NOT NULL DEFAULT 20,
    `criticalThreshold` INTEGER NOT NULL DEFAULT 5,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `inv_balances_organizationId_warehouseId_idx`(`organizationId`, `warehouseId`),
    INDEX `inv_balances_variantId_idx`(`variantId`),
    UNIQUE INDEX `inv_balances_organizationId_variantId_warehouseId_key`(`organizationId`, `variantId`, `warehouseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_movements` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `type` ENUM('OPENING_STOCK', 'PURCHASE_RECEIPT', 'MANUAL_INCREASE', 'MANUAL_DECREASE', 'ORDER_RESERVATION', 'RESERVATION_RELEASE', 'ORDER_DISPATCH', 'CUSTOMER_RETURN', 'DAMAGED_STOCK', 'QUARANTINE', 'QUALITY_RELEASE', 'STOCK_TRANSFER_OUT', 'STOCK_TRANSFER_IN', 'STOCK_WRITE_OFF', 'STOCK_CORRECTION', 'RESERVATION_EXPIRY') NOT NULL,
    `quantityDelta` INTEGER NOT NULL,
    `onHandDelta` INTEGER NOT NULL DEFAULT 0,
    `reservedDelta` INTEGER NOT NULL DEFAULT 0,
    `damagedDelta` INTEGER NOT NULL DEFAULT 0,
    `quarantineDelta` INTEGER NOT NULL DEFAULT 0,
    `previousOnHand` INTEGER NOT NULL,
    `newOnHand` INTEGER NOT NULL,
    `referenceType` VARCHAR(48) NULL,
    `referenceId` VARCHAR(100) NULL,
    `reason` VARCHAR(255) NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `inv_movements_organizationId_variantId_createdAt_idx`(`organizationId`, `variantId`, `createdAt`),
    INDEX `inv_movements_organizationId_type_createdAt_idx`(`organizationId`, `type`, `createdAt`),
    UNIQUE INDEX `inv_movements_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_reservations` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `status` ENUM('ACTIVE', 'RELEASED', 'DISPATCHED', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE',
    `referenceId` VARCHAR(100) NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `inv_reservations_organizationId_status_expiresAt_idx`(`organizationId`, `status`, `expiresAt`),
    INDEX `inv_reservations_variantId_warehouseId_status_idx`(`variantId`, `warehouseId`, `status`),
    UNIQUE INDEX `inv_reservations_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inv_stock_alerts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `level` VARCHAR(24) NOT NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    `availableQty` INTEGER NOT NULL,
    `thresholdQty` INTEGER NOT NULL,
    `resolvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `inv_stock_alerts_organizationId_status_level_idx`(`organizationId`, `status`, `level`),
    INDEX `inv_stock_alerts_variantId_warehouseId_status_idx`(`variantId`, `warehouseId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_sale_schedules` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NULL,
    `colorCode` VARCHAR(32) NULL,
    `name` VARCHAR(140) NOT NULL,
    `discountType` ENUM('PERCENTAGE', 'FIXED', 'DIRECT_SALE') NOT NULL,
    `discountValue` DECIMAL(14, 2) NOT NULL,
    `regularPrice` DECIMAL(14, 2) NOT NULL,
    `salePrice` DECIMAL(14, 2) NOT NULL,
    `discountAmount` DECIMAL(14, 2) NOT NULL,
    `discountPercent` DECIMAL(7, 2) NOT NULL,
    `startAt` DATETIME(3) NOT NULL,
    `endAt` DATETIME(3) NULL,
    `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Karachi',
    `status` ENUM('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
    `createdById` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `catalog_sale_schedules_organizationId_productId_status_idx`(`organizationId`, `productId`, `status`),
    INDEX `catalog_sale_schedules_organizationId_startAt_endAt_idx`(`organizationId`, `startAt`, `endAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `inv_warehouses` ADD CONSTRAINT `inv_warehouses_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_balances` ADD CONSTRAINT `inv_balances_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_balances` ADD CONSTRAINT `inv_balances_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `catalog_product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_balances` ADD CONSTRAINT `inv_balances_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_movements` ADD CONSTRAINT `inv_movements_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_movements` ADD CONSTRAINT `inv_movements_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `catalog_product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_movements` ADD CONSTRAINT `inv_movements_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_reservations` ADD CONSTRAINT `inv_reservations_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `catalog_product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_reservations` ADD CONSTRAINT `inv_reservations_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_stock_alerts` ADD CONSTRAINT `inv_stock_alerts_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `catalog_product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inv_stock_alerts` ADD CONSTRAINT `inv_stock_alerts_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `inv_warehouses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_sale_schedules` ADD CONSTRAINT `catalog_sale_schedules_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
