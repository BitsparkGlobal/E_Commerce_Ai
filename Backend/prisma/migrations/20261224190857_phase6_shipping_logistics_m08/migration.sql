-- CreateTable
CREATE TABLE `shp_sequences` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `year` INTEGER NOT NULL,
    `lastValue` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `shp_sequences_organizationId_year_key`(`organizationId`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shp_courier_accounts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `providerCode` VARCHAR(40) NOT NULL,
    `accountName` VARCHAR(140) NOT NULL,
    `connectionMode` VARCHAR(24) NOT NULL DEFAULT 'MANUAL',
    `accountNumber` VARCHAR(80) NULL,
    `originCity` VARCHAR(80) NOT NULL DEFAULT 'Karachi',
    `codEnabled` BOOLEAN NOT NULL DEFAULT true,
    `maxWeightKg` DECIMAL(8, 2) NOT NULL DEFAULT 30.00,
    `pickupCutoff` VARCHAR(16) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `hasCredentials` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `shp_courier_accounts_organizationId_providerCode_idx`(`organizationId`, `providerCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shp_rate_cards` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `courierAccountId` CHAR(36) NOT NULL,
    `serviceName` VARCHAR(80) NOT NULL,
    `originCity` VARCHAR(80) NOT NULL,
    `destinationCity` VARCHAR(80) NOT NULL,
    `includedWeightKg` DECIMAL(8, 2) NOT NULL DEFAULT 1.00,
    `baseCharge` DECIMAL(14, 2) NOT NULL DEFAULT 200.00,
    `incrementKg` DECIMAL(8, 2) NOT NULL DEFAULT 0.50,
    `incrementCharge` DECIMAL(14, 2) NOT NULL DEFAULT 50.00,
    `volumetricDivisor` INTEGER NOT NULL DEFAULT 5000,
    `fuelSurchargePct` DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    `codFeeFixed` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `rtoCharge` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `minDeliveryDays` INTEGER NOT NULL DEFAULT 2,
    `maxDeliveryDays` INTEGER NOT NULL DEFAULT 4,
    `successRatePct` DECIMAL(5, 2) NOT NULL DEFAULT 92.00,
    `rtoRatePct` DECIMAL(5, 2) NOT NULL DEFAULT 6.00,
    `sampleSize` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `shp_rate_cards_organizationId_originCity_destinationCity_idx`(`organizationId`, `originCity`, `destinationCity`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shp_shipments` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `shipmentNumber` VARCHAR(48) NOT NULL,
    `orderId` CHAR(36) NULL,
    `orderNumber` VARCHAR(48) NULL,
    `warehouseId` CHAR(36) NULL,
    `courierAccountId` CHAR(36) NULL,
    `providerCode` VARCHAR(40) NOT NULL DEFAULT 'MANUAL',
    `trackingNumber` VARCHAR(100) NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'BOOKED',
    `customerName` VARCHAR(160) NOT NULL,
    `customerPhone` VARCHAR(40) NOT NULL,
    `originCity` VARCHAR(80) NOT NULL DEFAULT 'Karachi',
    `destinationCity` VARCHAR(80) NOT NULL,
    `actualWeightKg` DECIMAL(8, 2) NOT NULL DEFAULT 0.50,
    `volumetricWeightKg` DECIMAL(8, 2) NOT NULL DEFAULT 0.50,
    `chargeableWeightKg` DECIMAL(8, 2) NOT NULL DEFAULT 0.50,
    `lengthCm` DECIMAL(8, 2) NOT NULL DEFAULT 25.00,
    `widthCm` DECIMAL(8, 2) NOT NULL DEFAULT 20.00,
    `heightCm` DECIMAL(8, 2) NOT NULL DEFAULT 8.00,
    `shippingCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `codFee` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `codAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `codCollected` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `expectedSettlement` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `actualSettlement` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `discrepancyAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `codSettled` BOOLEAN NOT NULL DEFAULT false,
    `idempotencyKey` VARCHAR(160) NULL,
    `dispatchedAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `shp_shipments_organizationId_status_createdAt_idx`(`organizationId`, `status`, `createdAt`),
    INDEX `shp_shipments_trackingNumber_idx`(`trackingNumber`),
    UNIQUE INDEX `shp_shipments_organizationId_shipmentNumber_key`(`organizationId`, `shipmentNumber`),
    UNIQUE INDEX `shp_shipments_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shp_tracking_events` (
    `id` CHAR(36) NOT NULL,
    `shipmentId` CHAR(36) NOT NULL,
    `eventFingerprint` VARCHAR(120) NOT NULL,
    `providerStatus` VARCHAR(80) NOT NULL,
    `normalizedStatus` VARCHAR(32) NOT NULL,
    `location` VARCHAR(120) NULL,
    `remarks` VARCHAR(255) NULL,
    `source` VARCHAR(24) NOT NULL DEFAULT 'API',
    `eventTimestamp` DATETIME(3) NOT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `shp_tracking_events_eventFingerprint_key`(`eventFingerprint`),
    INDEX `shp_tracking_events_shipmentId_eventTimestamp_idx`(`shipmentId`, `eventTimestamp`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shp_manifests` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `manifestNumber` VARCHAR(48) NOT NULL,
    `courierAccountId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NULL,
    `shipmentCount` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    `handedOverAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `shp_manifests_organizationId_manifestNumber_key`(`organizationId`, `manifestNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shp_settlements` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `settlementNumber` VARCHAR(48) NOT NULL,
    `courierAccountId` CHAR(36) NOT NULL,
    `expectedAmount` DECIMAL(16, 2) NOT NULL,
    `actualAmount` DECIMAL(16, 2) NOT NULL,
    `deductions` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `variance` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `bankReference` VARCHAR(120) NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `shp_settlements_organizationId_settlementNumber_key`(`organizationId`, `settlementNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shp_riders` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(140) NOT NULL,
    `phone` VARCHAR(40) NOT NULL,
    `vehicleType` VARCHAR(32) NOT NULL DEFAULT 'MOTORBIKE',
    `zone` VARCHAR(80) NULL,
    `maxParcels` INTEGER NOT NULL DEFAULT 25,
    `codLimit` DECIMAL(14, 2) NOT NULL DEFAULT 50000.00,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `shp_riders_organizationId_isActive_idx`(`organizationId`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `shp_sequences` ADD CONSTRAINT `shp_sequences_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_courier_accounts` ADD CONSTRAINT `shp_courier_accounts_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_rate_cards` ADD CONSTRAINT `shp_rate_cards_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_rate_cards` ADD CONSTRAINT `shp_rate_cards_courierAccountId_fkey` FOREIGN KEY (`courierAccountId`) REFERENCES `shp_courier_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_shipments` ADD CONSTRAINT `shp_shipments_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_shipments` ADD CONSTRAINT `shp_shipments_courierAccountId_fkey` FOREIGN KEY (`courierAccountId`) REFERENCES `shp_courier_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_tracking_events` ADD CONSTRAINT `shp_tracking_events_shipmentId_fkey` FOREIGN KEY (`shipmentId`) REFERENCES `shp_shipments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_manifests` ADD CONSTRAINT `shp_manifests_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_manifests` ADD CONSTRAINT `shp_manifests_courierAccountId_fkey` FOREIGN KEY (`courierAccountId`) REFERENCES `shp_courier_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_settlements` ADD CONSTRAINT `shp_settlements_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_settlements` ADD CONSTRAINT `shp_settlements_courierAccountId_fkey` FOREIGN KEY (`courierAccountId`) REFERENCES `shp_courier_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shp_riders` ADD CONSTRAINT `shp_riders_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
