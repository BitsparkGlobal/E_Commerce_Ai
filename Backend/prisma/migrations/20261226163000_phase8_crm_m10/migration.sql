-- CreateTable
CREATE TABLE `cust_sequences` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `year` INTEGER NOT NULL,
    `lastValue` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `cust_sequences_organizationId_year_key`(`organizationId`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_customers` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `customerCode` VARCHAR(48) NOT NULL,
    `userId` CHAR(36) NULL,
    `customerType` VARCHAR(24) NOT NULL DEFAULT 'GUEST',
    `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    `firstName` VARCHAR(100) NOT NULL,
    `lastName` VARCHAR(100) NULL,
    `displayName` VARCHAR(180) NOT NULL,
    `companyName` VARCHAR(160) NULL,
    `primaryPhone` VARCHAR(40) NULL,
    `alternatePhone` VARCHAR(40) NULL,
    `phoneVerified` BOOLEAN NOT NULL DEFAULT false,
    `primaryEmail` VARCHAR(180) NULL,
    `emailVerified` BOOLEAN NOT NULL DEFAULT false,
    `country` VARCHAR(80) NOT NULL DEFAULT 'Pakistan',
    `province` VARCHAR(80) NULL,
    `city` VARCHAR(80) NULL,
    `preferredLanguage` VARCHAR(12) NOT NULL DEFAULT 'en',
    `preferredPayment` VARCHAR(32) NULL,
    `preferredSize` VARCHAR(24) NULL,
    `preferredCategory` VARCHAR(80) NULL,
    `preferredFabric` VARCHAR(80) NULL,
    `source` VARCHAR(32) NOT NULL DEFAULT 'STOREFRONT',
    `tags` JSON NULL,
    `marketingEmailConsent` BOOLEAN NOT NULL DEFAULT false,
    `marketingSmsConsent` BOOLEAN NOT NULL DEFAULT false,
    `riskScore` INTEGER NOT NULL DEFAULT 0,
    `riskLevel` VARCHAR(24) NOT NULL DEFAULT 'LOW',
    `assignedToId` CHAR(36) NULL,
    `mergedIntoCustomerId` CHAR(36) NULL,
    `idempotencyKey` VARCHAR(160) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cust_customers_organizationId_primaryPhone_idx`(`organizationId`, `primaryPhone`),
    INDEX `cust_customers_organizationId_primaryEmail_idx`(`organizationId`, `primaryEmail`),
    INDEX `cust_customers_organizationId_status_city_idx`(`organizationId`, `status`, `city`),
    UNIQUE INDEX `cust_customers_organizationId_customerCode_key`(`organizationId`, `customerCode`),
    UNIQUE INDEX `cust_customers_organizationId_idempotencyKey_key`(`organizationId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_addresses` (
    `id` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NOT NULL,
    `label` VARCHAR(40) NOT NULL DEFAULT 'Home',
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
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cust_addresses_customerId_idx`(`customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_preferences` (
    `id` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NOT NULL,
    `prefType` VARCHAR(40) NOT NULL,
    `prefValue` VARCHAR(100) NOT NULL,
    `source` VARCHAR(24) NOT NULL DEFAULT 'EXPLICIT',
    `score` DECIMAL(10, 4) NOT NULL DEFAULT 1.0000,
    `updatedAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `cust_preferences_customerId_prefType_prefValue_key`(`customerId`, `prefType`, `prefValue`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_measurements` (
    `id` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NOT NULL,
    `category` VARCHAR(48) NOT NULL DEFAULT 'T-SHIRTS',
    `preferredFit` VARCHAR(24) NOT NULL DEFAULT 'REGULAR',
    `chestCm` DECIMAL(7, 2) NULL,
    `waistCm` DECIMAL(7, 2) NULL,
    `hipCm` DECIMAL(7, 2) NULL,
    `shoulderCm` DECIMAL(7, 2) NULL,
    `sleeveCm` DECIMAL(7, 2) NULL,
    `inseamCm` DECIMAL(7, 2) NULL,
    `lengthCm` DECIMAL(7, 2) NULL,
    `heightCm` DECIMAL(7, 2) NULL,
    `footCm` DECIMAL(7, 2) NULL,
    `updatedAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `cust_measurements_customerId_category_key`(`customerId`, `category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_segments` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` VARCHAR(255) NULL,
    `segmentType` VARCHAR(24) NOT NULL DEFAULT 'DYNAMIC',
    `logic` VARCHAR(8) NOT NULL DEFAULT 'AND',
    `rules` JSON NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cust_segments_organizationId_name_key`(`organizationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_notes` (
    `id` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NOT NULL,
    `body` TEXT NOT NULL,
    `authorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cust_notes_customerId_createdAt_idx`(`customerId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_tasks` (
    `id` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `priority` VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
    `status` VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    `dueDate` DATETIME(3) NULL,
    `assignedToId` CHAR(36) NULL,
    `notes` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cust_tasks_customerId_status_idx`(`customerId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_activities` (
    `id` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NOT NULL,
    `eventType` VARCHAR(48) NOT NULL,
    `summary` VARCHAR(255) NOT NULL,
    `referenceType` VARCHAR(32) NULL,
    `referenceId` VARCHAR(80) NULL,
    `eventFingerprint` VARCHAR(120) NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `cust_activities_eventFingerprint_key`(`eventFingerprint`),
    INDEX `cust_activities_customerId_createdAt_idx`(`customerId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_consent_history` (
    `id` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NOT NULL,
    `channel` VARCHAR(24) NOT NULL,
    `purpose` VARCHAR(32) NOT NULL,
    `granted` BOOLEAN NOT NULL,
    `source` VARCHAR(40) NOT NULL DEFAULT 'ADMIN',
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cust_consent_history_customerId_createdAt_idx`(`customerId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_merge_history` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `survivingId` CHAR(36) NOT NULL,
    `mergedId` CHAR(36) NOT NULL,
    `survivingCode` VARCHAR(48) NOT NULL,
    `mergedCode` VARCHAR(48) NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `actorId` CHAR(36) NULL,
    `snapshotBeforeJson` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cust_merge_history_organizationId_createdAt_idx`(`organizationId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cust_sequences` ADD CONSTRAINT `cust_sequences_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_customers` ADD CONSTRAINT `cust_customers_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_addresses` ADD CONSTRAINT `cust_addresses_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `cust_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_preferences` ADD CONSTRAINT `cust_preferences_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `cust_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_measurements` ADD CONSTRAINT `cust_measurements_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `cust_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_segments` ADD CONSTRAINT `cust_segments_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_notes` ADD CONSTRAINT `cust_notes_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `cust_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_tasks` ADD CONSTRAINT `cust_tasks_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `cust_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_activities` ADD CONSTRAINT `cust_activities_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `cust_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_consent_history` ADD CONSTRAINT `cust_consent_history_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `cust_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
