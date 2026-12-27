-- CreateTable
CREATE TABLE `ret_sequences` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `prefix` VARCHAR(16) NOT NULL,
    `year` INTEGER NOT NULL,
    `lastValue` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `ret_sequences_organizationId_prefix_year_key`(`organizationId`, `prefix`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_policies` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(140) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `returnWindowDays` INTEGER NOT NULL DEFAULT 14,
    `exchangeWindowDays` INTEGER NOT NULL DEFAULT 14,
    `allowRefund` BOOLEAN NOT NULL DEFAULT true,
    `allowSizeExchange` BOOLEAN NOT NULL DEFAULT true,
    `allowColorExchange` BOOLEAN NOT NULL DEFAULT true,
    `allowProductExchange` BOOLEAN NOT NULL DEFAULT true,
    `allowStoreCredit` BOOLEAN NOT NULL DEFAULT true,
    `freeFirstExchange` BOOLEAN NOT NULL DEFAULT true,
    `requireOriginalTags` BOOLEAN NOT NULL DEFAULT true,
    `requireEvidence` BOOLEAN NOT NULL DEFAULT false,
    `restockingFeePct` DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    `returnShippingFee` DECIMAL(14, 2) NOT NULL DEFAULT 150.00,
    `exchangeShippingFee` DECIMAL(14, 2) NOT NULL DEFAULT 250.00,
    `maxExchangesPerOrder` INTEGER NOT NULL DEFAULT 2,
    `autoApproveThreshold` DECIMAL(14, 2) NOT NULL DEFAULT 5000.00,
    `restrictedCategories` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ret_policies_organizationId_isActive_isDefault_idx`(`organizationId`, `isActive`, `isDefault`),
    UNIQUE INDEX `ret_policies_organizationId_name_version_key`(`organizationId`, `name`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_requests` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `rmaNumber` VARCHAR(48) NOT NULL,
    `trackingToken` VARCHAR(64) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `orderNumber` VARCHAR(48) NOT NULL,
    `warehouseId` CHAR(36) NULL,
    `policyId` CHAR(36) NULL,
    `policyVersion` INTEGER NOT NULL DEFAULT 1,
    `resolutionType` VARCHAR(32) NOT NULL DEFAULT 'REFUND',
    `returnMethod` VARCHAR(32) NOT NULL DEFAULT 'COURIER_PICKUP',
    `status` VARCHAR(36) NOT NULL DEFAULT 'SUBMITTED',
    `inspectionStatus` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    `refundStatus` VARCHAR(32) NOT NULL DEFAULT 'NOT_INITIATED',
    `reverseShipmentStatus` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    `reverseCourier` VARCHAR(48) NULL,
    `reverseTrackingNumber` VARCHAR(100) NULL,
    `customerName` VARCHAR(160) NOT NULL,
    `customerPhone` VARCHAR(40) NOT NULL,
    `customerEmail` VARCHAR(180) NULL,
    `reasonSummary` VARCHAR(255) NULL,
    `customerNotes` TEXT NULL,
    `internalNotes` TEXT NULL,
    `merchandiseCredit` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `returnShippingFee` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `restockingFee` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `netRefundAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `restoredCostValue` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `riskScore` INTEGER NOT NULL DEFAULT 0,
    `riskLevel` VARCHAR(24) NOT NULL DEFAULT 'LOW',
    `riskSignals` JSON NULL,
    `isDisputed` BOOLEAN NOT NULL DEFAULT false,
    `disputeReason` VARCHAR(255) NULL,
    `policyOverrideReason` VARCHAR(255) NULL,
    `assignedToId` CHAR(36) NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `approvedAt` DATETIME(3) NULL,
    `receivedAt` DATETIME(3) NULL,
    `inspectedAt` DATETIME(3) NULL,
    `resolvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ret_requests_trackingToken_key`(`trackingToken`),
    INDEX `ret_requests_organizationId_status_createdAt_idx`(`organizationId`, `status`, `createdAt`),
    INDEX `ret_requests_organizationId_orderId_idx`(`organizationId`, `orderId`),
    INDEX `ret_requests_organizationId_customerPhone_idx`(`organizationId`, `customerPhone`),
    UNIQUE INDEX `ret_requests_organizationId_rmaNumber_key`(`organizationId`, `rmaNumber`),
    UNIQUE INDEX `ret_requests_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_items` (
    `id` CHAR(36) NOT NULL,
    `returnRequestId` CHAR(36) NOT NULL,
    `orderItemId` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NULL,
    `productTitle` VARCHAR(220) NOT NULL,
    `variantTitle` VARCHAR(140) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `color` VARCHAR(60) NULL,
    `size` VARCHAR(40) NULL,
    `thumbnailUrl` VARCHAR(500) NULL,
    `requestedQty` INTEGER NOT NULL,
    `approvedQty` INTEGER NOT NULL DEFAULT 0,
    `receivedQty` INTEGER NOT NULL DEFAULT 0,
    `restockedQty` INTEGER NOT NULL DEFAULT 0,
    `damagedQty` INTEGER NOT NULL DEFAULT 0,
    `repairQty` INTEGER NOT NULL DEFAULT 0,
    `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `listPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `unitPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `allocatedDiscount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `allocatedCoupon` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `netPaidAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `refundableAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `reason` VARCHAR(64) NOT NULL,
    `conditionGrade` VARCHAR(12) NULL,
    `disposition` VARCHAR(32) NULL,
    `inspectionScore` INTEGER NULL,
    `inspectionNotes` VARCHAR(255) NULL,
    `inspectionData` JSON NULL,

    INDEX `ret_items_returnRequestId_idx`(`returnRequestId`),
    INDEX `ret_items_orderItemId_idx`(`orderItemId`),
    INDEX `ret_items_variantId_idx`(`variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_status_history` (
    `id` CHAR(36) NOT NULL,
    `returnRequestId` CHAR(36) NOT NULL,
    `field` VARCHAR(32) NOT NULL,
    `previousStatus` VARCHAR(36) NULL,
    `newStatus` VARCHAR(36) NOT NULL,
    `reason` VARCHAR(255) NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ret_status_history_returnRequestId_createdAt_idx`(`returnRequestId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_evidence` (
    `id` CHAR(36) NOT NULL,
    `returnRequestId` CHAR(36) NOT NULL,
    `storageKey` VARCHAR(500) NOT NULL,
    `mimeType` VARCHAR(80) NOT NULL,
    `caption` VARCHAR(180) NULL,
    `uploadedBy` VARCHAR(24) NOT NULL DEFAULT 'CUSTOMER',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ret_evidence_returnRequestId_idx`(`returnRequestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_exchanges` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `exchangeNumber` VARCHAR(48) NOT NULL,
    `returnRequestId` CHAR(36) NOT NULL,
    `exchangeType` VARCHAR(24) NOT NULL DEFAULT 'SIZE',
    `status` VARCHAR(36) NOT NULL DEFAULT 'REQUESTED',
    `originalOrderId` CHAR(36) NOT NULL,
    `originalOrderItemId` CHAR(36) NOT NULL,
    `originalVariantId` CHAR(36) NOT NULL,
    `originalSku` VARCHAR(100) NOT NULL,
    `originalSize` VARCHAR(40) NULL,
    `originalColor` VARCHAR(60) NULL,
    `replacementVariantId` CHAR(36) NOT NULL,
    `replacementProductId` CHAR(36) NOT NULL,
    `replacementTitle` VARCHAR(220) NOT NULL,
    `replacementSku` VARCHAR(100) NOT NULL,
    `replacementSize` VARCHAR(40) NULL,
    `replacementColor` VARCHAR(60) NULL,
    `warehouseId` CHAR(36) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `exchangeCredit` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `replacementAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `exchangeShippingFee` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `priceDifference` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `additionalPaid` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `reservationId` CHAR(36) NULL,
    `reservationExpiresAt` DATETIME(3) NULL,
    `replacementOrderId` CHAR(36) NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `dispatchedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ret_exchanges_organizationId_status_createdAt_idx`(`organizationId`, `status`, `createdAt`),
    INDEX `ret_exchanges_originalVariantId_idx`(`originalVariantId`),
    INDEX `ret_exchanges_replacementVariantId_idx`(`replacementVariantId`),
    UNIQUE INDEX `ret_exchanges_organizationId_exchangeNumber_key`(`organizationId`, `exchangeNumber`),
    UNIQUE INDEX `ret_exchanges_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_refunds` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `refundNumber` VARCHAR(48) NOT NULL,
    `returnRequestId` CHAR(36) NULL,
    `orderId` CHAR(36) NOT NULL,
    `method` VARCHAR(32) NOT NULL DEFAULT 'ORIGINAL_PAYMENT',
    `status` VARCHAR(32) NOT NULL DEFAULT 'REQUESTED',
    `requestedAmount` DECIMAL(16, 2) NOT NULL,
    `approvedAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `processedAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `currency` CHAR(3) NOT NULL DEFAULT 'PKR',
    `bankReference` VARCHAR(120) NULL,
    `providerReference` VARCHAR(120) NULL,
    `failureReason` VARCHAR(255) NULL,
    `notes` VARCHAR(255) NULL,
    `approvedById` CHAR(36) NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ret_refunds_organizationId_orderId_status_idx`(`organizationId`, `orderId`, `status`),
    UNIQUE INDEX `ret_refunds_organizationId_refundNumber_key`(`organizationId`, `refundNumber`),
    UNIQUE INDEX `ret_refunds_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_store_credit_accounts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `customerPhone` VARCHAR(40) NOT NULL,
    `customerName` VARCHAR(160) NOT NULL,
    `customerEmail` VARCHAR(180) NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'PKR',
    `balance` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `version` INTEGER NOT NULL DEFAULT 1,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ret_store_credit_accounts_organizationId_balance_idx`(`organizationId`, `balance`),
    UNIQUE INDEX `ret_store_credit_accounts_organizationId_customerPhone_key`(`organizationId`, `customerPhone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ret_store_credit_ledger` (
    `id` CHAR(36) NOT NULL,
    `accountId` CHAR(36) NOT NULL,
    `type` VARCHAR(24) NOT NULL,
    `amount` DECIMAL(16, 2) NOT NULL,
    `balanceAfter` DECIMAL(16, 2) NOT NULL,
    `referenceType` VARCHAR(32) NULL,
    `referenceId` VARCHAR(80) NULL,
    `reason` VARCHAR(255) NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ret_store_credit_ledger_idempotencyKey_key`(`idempotencyKey`),
    INDEX `ret_store_credit_ledger_accountId_createdAt_idx`(`accountId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ret_sequences` ADD CONSTRAINT `ret_sequences_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_policies` ADD CONSTRAINT `ret_policies_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_requests` ADD CONSTRAINT `ret_requests_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_items` ADD CONSTRAINT `ret_items_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `ret_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_status_history` ADD CONSTRAINT `ret_status_history_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `ret_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_evidence` ADD CONSTRAINT `ret_evidence_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `ret_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_exchanges` ADD CONSTRAINT `ret_exchanges_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_exchanges` ADD CONSTRAINT `ret_exchanges_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `ret_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_refunds` ADD CONSTRAINT `ret_refunds_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_refunds` ADD CONSTRAINT `ret_refunds_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `ret_requests`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_store_credit_accounts` ADD CONSTRAINT `ret_store_credit_accounts_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ret_store_credit_ledger` ADD CONSTRAINT `ret_store_credit_ledger_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `ret_store_credit_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

