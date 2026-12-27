-- CreateTable
CREATE TABLE `ord_sequences` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `year` INTEGER NOT NULL,
    `lastValue` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `ord_sequences_organizationId_year_key`(`organizationId`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_orders` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `orderNumber` VARCHAR(48) NOT NULL,
    `trackingToken` VARCHAR(80) NOT NULL,
    `salesChannel` VARCHAR(40) NOT NULL DEFAULT 'MANUAL_ADMIN',
    `orderStatus` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    `paymentStatus` VARCHAR(32) NOT NULL DEFAULT 'UNPAID',
    `fulfillmentStatus` VARCHAR(32) NOT NULL DEFAULT 'UNALLOCATED',
    `shipmentStatus` VARCHAR(32) NOT NULL DEFAULT 'NOT_SHIPPED',
    `returnStatus` VARCHAR(32) NOT NULL DEFAULT 'NONE',
    `paymentMethod` VARCHAR(32) NOT NULL DEFAULT 'COD',
    `currency` CHAR(3) NOT NULL DEFAULT 'PKR',
    `customerId` CHAR(36) NULL,
    `customerName` VARCHAR(160) NOT NULL,
    `customerPhone` VARCHAR(40) NOT NULL,
    `customerEmail` VARCHAR(180) NULL,
    `shippingCity` VARCHAR(80) NULL,
    `grossSubtotal` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `itemDiscountTotal` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `orderDiscountTotal` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `couponCode` VARCHAR(48) NULL,
    `couponDiscountTotal` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `taxTotal` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `shippingCharge` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `codCharge` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `grandTotal` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `paidAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `refundedAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `codAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `codCollectedAmount` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `codSettled` BOOLEAN NOT NULL DEFAULT false,
    `estimatedCost` DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
    `riskScore` INTEGER NOT NULL DEFAULT 0,
    `riskLevel` VARCHAR(24) NOT NULL DEFAULT 'LOW',
    `riskSignals` JSON NULL,
    `trackingNumber` VARCHAR(80) NULL,
    `courierName` VARCHAR(80) NULL,
    `customerNote` TEXT NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdById` CHAR(36) NULL,
    `confirmedAt` DATETIME(3) NULL,
    `dispatchedAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ord_orders_trackingToken_key`(`trackingToken`),
    INDEX `ord_orders_organizationId_orderStatus_createdAt_idx`(`organizationId`, `orderStatus`, `createdAt`),
    INDEX `ord_orders_organizationId_paymentStatus_idx`(`organizationId`, `paymentStatus`),
    INDEX `ord_orders_organizationId_customerPhone_idx`(`organizationId`, `customerPhone`),
    UNIQUE INDEX `ord_orders_organizationId_orderNumber_key`(`organizationId`, `orderNumber`),
    UNIQUE INDEX `ord_orders_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_items` (
    `id` CHAR(36) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `warehouseId` CHAR(36) NULL,
    `reservationId` CHAR(36) NULL,
    `productTitle` VARCHAR(220) NOT NULL,
    `variantTitle` VARCHAR(140) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `thumbnailUrl` VARCHAR(500) NULL,
    `quantity` INTEGER NOT NULL,
    `dispatchedQty` INTEGER NOT NULL DEFAULT 0,
    `cancelledQty` INTEGER NOT NULL DEFAULT 0,
    `returnedQty` INTEGER NOT NULL DEFAULT 0,
    `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `listPrice` DECIMAL(14, 2) NOT NULL,
    `discountPct` DECIMAL(7, 2) NOT NULL DEFAULT 0.00,
    `discountAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `unitPrice` DECIMAL(14, 2) NOT NULL,
    `taxAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `lineTotal` DECIMAL(16, 2) NOT NULL,

    INDEX `ord_items_orderId_idx`(`orderId`),
    INDEX `ord_items_variantId_idx`(`variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_addresses` (
    `id` CHAR(36) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `type` VARCHAR(20) NOT NULL DEFAULT 'SHIPPING',
    `fullName` VARCHAR(160) NOT NULL,
    `phone` VARCHAR(40) NOT NULL,
    `country` VARCHAR(80) NOT NULL DEFAULT 'Pakistan',
    `province` VARCHAR(80) NULL,
    `city` VARCHAR(80) NOT NULL,
    `area` VARCHAR(120) NULL,
    `postalCode` VARCHAR(20) NULL,
    `streetLine` VARCHAR(255) NOT NULL,
    `landmark` VARCHAR(160) NULL,
    `instructions` VARCHAR(255) NULL,

    INDEX `ord_addresses_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_payments` (
    `id` CHAR(36) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `paymentNumber` VARCHAR(60) NOT NULL,
    `method` VARCHAR(32) NOT NULL,
    `amount` DECIMAL(16, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'PKR',
    `status` VARCHAR(32) NOT NULL DEFAULT 'CAPTURED',
    `reference` VARCHAR(120) NULL,
    `notes` VARCHAR(255) NULL,
    `verifiedById` CHAR(36) NULL,
    `paidAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ord_payments_orderId_idx`(`orderId`),
    INDEX `ord_payments_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_status_history` (
    `id` CHAR(36) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `field` VARCHAR(32) NOT NULL,
    `previousStatus` VARCHAR(32) NULL,
    `newStatus` VARCHAR(32) NOT NULL,
    `reason` VARCHAR(255) NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ord_status_history_orderId_createdAt_idx`(`orderId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_notes` (
    `id` CHAR(36) NOT NULL,
    `orderId` CHAR(36) NOT NULL,
    `isInternal` BOOLEAN NOT NULL DEFAULT true,
    `body` TEXT NOT NULL,
    `authorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ord_notes_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_coupons` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `code` VARCHAR(48) NOT NULL,
    `discountType` VARCHAR(24) NOT NULL DEFAULT 'PERCENTAGE',
    `discountValue` DECIMAL(14, 2) NOT NULL,
    `minOrderAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `maxDiscount` DECIMAL(14, 2) NULL,
    `usageLimit` INTEGER NULL,
    `usedCount` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `startsAt` DATETIME(3) NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ord_coupons_organizationId_code_key`(`organizationId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_carts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `userId` CHAR(36) NULL,
    `guestToken` VARCHAR(80) NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'PKR',
    `updatedAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ord_carts_guestToken_key`(`guestToken`),
    INDEX `ord_carts_organizationId_userId_idx`(`organizationId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ord_cart_items` (
    `id` CHAR(36) NOT NULL,
    `cartId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `ord_cart_items_cartId_variantId_key`(`cartId`, `variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ord_sequences` ADD CONSTRAINT `ord_sequences_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_orders` ADD CONSTRAINT `ord_orders_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_items` ADD CONSTRAINT `ord_items_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ord_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_addresses` ADD CONSTRAINT `ord_addresses_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ord_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_payments` ADD CONSTRAINT `ord_payments_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ord_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_status_history` ADD CONSTRAINT `ord_status_history_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ord_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_notes` ADD CONSTRAINT `ord_notes_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ord_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_coupons` ADD CONSTRAINT `ord_coupons_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_carts` ADD CONSTRAINT `ord_carts_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ord_cart_items` ADD CONSTRAINT `ord_cart_items_cartId_fkey` FOREIGN KEY (`cartId`) REFERENCES `ord_carts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
