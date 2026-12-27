-- CreateTable
CREATE TABLE `catalog_product_templates` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `code` VARCHAR(60) NOT NULL,
    `productType` ENUM('SIMPLE', 'VARIABLE', 'CLOTHING', 'ACCESSORY', 'STITCHED_GARMENT', 'UNSTITCHED_FABRIC', 'FABRIC_BY_LENGTH', 'BUNDLE', 'SET', 'MADE_TO_ORDER', 'PREORDER', 'LIMITED_EDITION') NOT NULL DEFAULT 'CLOTHING',
    `description` VARCHAR(255) NULL,
    `defaultConfig` JSON NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `catalog_product_templates_organizationId_isActive_idx`(`organizationId`, `isActive`),
    UNIQUE INDEX `catalog_product_templates_organizationId_code_key`(`organizationId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_products` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `brandId` CHAR(36) NULL,
    `templateId` CHAR(36) NULL,
    `sizeChartId` CHAR(36) NULL,
    `primaryCategoryId` CHAR(36) NULL,
    `productCode` VARCHAR(64) NOT NULL,
    `name` VARCHAR(220) NOT NULL,
    `slug` VARCHAR(220) NOT NULL,
    `productType` ENUM('SIMPLE', 'VARIABLE', 'CLOTHING', 'ACCESSORY', 'STITCHED_GARMENT', 'UNSTITCHED_FABRIC', 'FABRIC_BY_LENGTH', 'BUNDLE', 'SET', 'MADE_TO_ORDER', 'PREORDER', 'LIMITED_EDITION') NOT NULL DEFAULT 'CLOTHING',
    `status` ENUM('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'HIDDEN', 'ARCHIVED', 'DISCONTINUED') NOT NULL DEFAULT 'DRAFT',
    `shortDescription` VARCHAR(500) NULL,
    `description` TEXT NULL,
    `unitOfMeasure` VARCHAR(24) NOT NULL DEFAULT 'PIECE',
    `quantityIncrement` DECIMAL(10, 3) NOT NULL DEFAULT 1.000,
    `gender` VARCHAR(32) NULL,
    `season` VARCHAR(48) NULL,
    `occasion` VARCHAR(64) NULL,
    `countryOfOrigin` VARCHAR(64) NULL,
    `fabricComposition` JSON NULL,
    `gsm` INTEGER NULL,
    `fitType` VARCHAR(48) NULL,
    `careInstructions` JSON NULL,
    `costPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `sellingPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `compareAtPrice` DECIMAL(14, 2) NULL,
    `wholesalePrice` DECIMAL(14, 2) NULL,
    `minSellingPrice` DECIMAL(14, 2) NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'PKR',
    `taxClass` VARCHAR(32) NULL,
    `trackInventory` BOOLEAN NOT NULL DEFAULT true,
    `allowBackorder` BOOLEAN NOT NULL DEFAULT false,
    `reorderThreshold` INTEGER NOT NULL DEFAULT 10,
    `weightGrams` DECIMAL(10, 2) NULL,
    `dimensionsCm` JSON NULL,
    `seoTitle` VARCHAR(180) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `canonicalUrl` VARCHAR(500) NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `isNewArrival` BOOLEAN NOT NULL DEFAULT false,
    `completenessScore` INTEGER NOT NULL DEFAULT 0,
    `version` INTEGER NOT NULL DEFAULT 1,
    `publishedAt` DATETIME(3) NULL,
    `scheduledPublishAt` DATETIME(3) NULL,
    `archivedAt` DATETIME(3) NULL,
    `metadata` JSON NULL,
    `createdById` CHAR(36) NULL,
    `updatedById` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `catalog_products_organizationId_status_archivedAt_idx`(`organizationId`, `status`, `archivedAt`),
    INDEX `catalog_products_organizationId_primaryCategoryId_idx`(`organizationId`, `primaryCategoryId`),
    INDEX `catalog_products_organizationId_brandId_idx`(`organizationId`, `brandId`),
    INDEX `catalog_products_organizationId_updatedAt_idx`(`organizationId`, `updatedAt`),
    UNIQUE INDEX `catalog_products_organizationId_slug_key`(`organizationId`, `slug`),
    UNIQUE INDEX `catalog_products_organizationId_productCode_key`(`organizationId`, `productCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_status_history` (
    `id` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `previousStatus` ENUM('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'HIDDEN', 'ARCHIVED', 'DISCONTINUED') NOT NULL,
    `newStatus` ENUM('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'HIDDEN', 'ARCHIVED', 'DISCONTINUED') NOT NULL,
    `actorId` CHAR(36) NULL,
    `reason` VARCHAR(500) NULL,
    `productVersion` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `catalog_product_status_history_productId_createdAt_idx`(`productId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_revisions` (
    `id` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `summary` VARCHAR(255) NULL,
    `snapshot` JSON NOT NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `catalog_product_revisions_productId_createdAt_idx`(`productId`, `createdAt`),
    UNIQUE INDEX `catalog_product_revisions_productId_version_key`(`productId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_options` (
    `id` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `code` VARCHAR(48) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `catalog_product_options_productId_code_key`(`productId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_option_values` (
    `id` CHAR(36) NOT NULL,
    `optionId` CHAR(36) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `code` VARCHAR(48) NOT NULL,
    `swatchHex` VARCHAR(16) NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `catalog_product_option_values_optionId_code_key`(`optionId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_variants` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `combinationSignature` VARCHAR(255) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `barcode` VARCHAR(64) NULL,
    `barcodeType` ENUM('CODE128', 'EAN13', 'UPCA', 'QR', 'INTERNAL') NOT NULL DEFAULT 'INTERNAL',
    `costPrice` DECIMAL(14, 2) NULL,
    `sellingPrice` DECIMAL(14, 2) NULL,
    `compareAtPrice` DECIMAL(14, 2) NULL,
    `weightGrams` DECIMAL(10, 2) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `isExcluded` BOOLEAN NOT NULL DEFAULT false,
    `position` INTEGER NOT NULL DEFAULT 0,
    `archivedAt` DATETIME(3) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `catalog_product_variants_organizationId_barcode_idx`(`organizationId`, `barcode`),
    INDEX `catalog_product_variants_productId_isActive_isExcluded_idx`(`productId`, `isActive`, `isExcluded`),
    UNIQUE INDEX `catalog_product_variants_organizationId_sku_key`(`organizationId`, `sku`),
    UNIQUE INDEX `catalog_product_variants_productId_combinationSignature_key`(`productId`, `combinationSignature`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_variant_option_values` (
    `variantId` CHAR(36) NOT NULL,
    `optionValueId` CHAR(36) NOT NULL,

    PRIMARY KEY (`variantId`, `optionValueId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_sku_sequences` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `prefix` VARCHAR(80) NOT NULL,
    `lastValue` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `catalog_sku_sequences_organizationId_prefix_key`(`organizationId`, `prefix`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_categories` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `parentId` CHAR(36) NULL,
    `name` VARCHAR(140) NOT NULL,
    `slug` VARCHAR(160) NOT NULL,
    `code` VARCHAR(32) NULL,
    `description` TEXT NULL,
    `imageUrl` VARCHAR(500) NULL,
    `seoTitle` VARCHAR(180) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `catalog_categories_organizationId_parentId_position_idx`(`organizationId`, `parentId`, `position`),
    UNIQUE INDEX `catalog_categories_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_category_closures` (
    `ancestorId` CHAR(36) NOT NULL,
    `descendantId` CHAR(36) NOT NULL,
    `depth` INTEGER NOT NULL,

    INDEX `catalog_category_closures_descendantId_depth_idx`(`descendantId`, `depth`),
    PRIMARY KEY (`ancestorId`, `descendantId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_category_products` (
    `categoryId` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`categoryId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_collections` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `slug` VARCHAR(180) NOT NULL,
    `type` ENUM('MANUAL', 'SMART', 'SEASONAL', 'LIMITED_EDITION', 'FEATURED', 'SCHEDULED', 'PROMOTIONAL', 'NEW_ARRIVALS') NOT NULL DEFAULT 'MANUAL',
    `description` TEXT NULL,
    `bannerUrl` VARCHAR(500) NULL,
    `ruleAst` JSON NULL,
    `sortOrder` VARCHAR(32) NOT NULL DEFAULT 'MANUAL',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `startAt` DATETIME(3) NULL,
    `endAt` DATETIME(3) NULL,
    `seoTitle` VARCHAR(180) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `catalog_collections_organizationId_type_isActive_idx`(`organizationId`, `type`, `isActive`),
    UNIQUE INDEX `catalog_collections_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_collection_products` (
    `collectionId` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `source` VARCHAR(16) NOT NULL DEFAULT 'MANUAL',
    `addedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`collectionId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_collection_rule_versions` (
    `id` CHAR(36) NOT NULL,
    `collectionId` CHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `ruleAst` JSON NOT NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `catalog_collection_rule_versions_collectionId_version_key`(`collectionId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_colors` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `code` VARCHAR(32) NOT NULL,
    `family` VARCHAR(48) NOT NULL,
    `hex` VARCHAR(7) NOT NULL,
    `swatchUrl` VARCHAR(500) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `catalog_colors_organizationId_family_idx`(`organizationId`, `family`),
    UNIQUE INDEX `catalog_colors_organizationId_code_key`(`organizationId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_sizes` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `label` VARCHAR(32) NOT NULL,
    `code` VARCHAR(24) NOT NULL,
    `sizeGroup` VARCHAR(32) NOT NULL DEFAULT 'ALPHA',
    `position` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    INDEX `catalog_sizes_organizationId_sizeGroup_position_idx`(`organizationId`, `sizeGroup`, `position`),
    UNIQUE INDEX `catalog_sizes_organizationId_code_key`(`organizationId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_fabrics` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `code` VARCHAR(40) NOT NULL,
    `composition` JSON NOT NULL,
    `gsm` INTEGER NULL,
    `weave` VARCHAR(64) NULL,
    `stretch` VARCHAR(32) NULL,
    `breathability` VARCHAR(32) NULL,
    `season` VARCHAR(48) NULL,
    `origin` VARCHAR(64) NULL,
    `careNotes` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `catalog_fabrics_organizationId_code_key`(`organizationId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_size_charts` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(140) NOT NULL,
    `categoryHint` VARCHAR(80) NULL,
    `measurementType` VARCHAR(24) NOT NULL DEFAULT 'GARMENT',
    `baseUnit` VARCHAR(8) NOT NULL DEFAULT 'CM',
    `version` INTEGER NOT NULL DEFAULT 1,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `catalog_size_charts_organizationId_isActive_idx`(`organizationId`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_size_measurements` (
    `id` CHAR(36) NOT NULL,
    `sizeChartId` CHAR(36) NOT NULL,
    `sizeLabel` VARCHAR(32) NOT NULL,
    `dimension` VARCHAR(64) NOT NULL,
    `valueCm` DECIMAL(8, 2) NOT NULL,
    `toleranceCm` DECIMAL(6, 2) NULL,

    UNIQUE INDEX `catalog_size_measurements_sizeChartId_sizeLabel_dimension_key`(`sizeChartId`, `sizeLabel`, `dimension`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_attribute_definitions` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `label` VARCHAR(120) NOT NULL,
    `dataType` VARCHAR(32) NOT NULL,
    `options` JSON NULL,
    `isRequired` BOOLEAN NOT NULL DEFAULT false,
    `isFilterable` BOOLEAN NOT NULL DEFAULT true,
    `isSearchable` BOOLEAN NOT NULL DEFAULT true,
    `productTypes` JSON NULL,
    `displayOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `catalog_attribute_definitions_organizationId_key_key`(`organizationId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_attribute_values` (
    `id` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `attributeId` CHAR(36) NOT NULL,
    `valueJson` JSON NOT NULL,

    UNIQUE INDEX `catalog_product_attribute_values_productId_attributeId_key`(`productId`, `attributeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_tags` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `catalog_tags_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_tags` (
    `productId` CHAR(36) NOT NULL,
    `tagId` CHAR(36) NOT NULL,

    PRIMARY KEY (`productId`, `tagId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_media_assets` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `filename` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(120) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `checksumSha256` CHAR(64) NOT NULL,
    `storageKey` VARCHAR(500) NOT NULL,
    `publicUrl` VARCHAR(500) NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `altText` VARCHAR(255) NULL,
    `status` ENUM('UPLOADED', 'QUEUED', 'PROCESSING', 'READY', 'FAILED', 'QUARANTINED') NOT NULL DEFAULT 'UPLOADED',
    `derivatives` JSON NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `catalog_media_assets_organizationId_checksumSha256_idx`(`organizationId`, `checksumSha256`),
    INDEX `catalog_media_assets_organizationId_status_idx`(`organizationId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_product_media` (
    `id` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `assetId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `catalog_product_media_productId_assetId_key`(`productId`, `assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_price_history` (
    `id` CHAR(36) NOT NULL,
    `productId` CHAR(36) NOT NULL,
    `variantId` CHAR(36) NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'PKR',
    `previousPrice` DECIMAL(14, 2) NULL,
    `newPrice` DECIMAL(14, 2) NOT NULL,
    `source` VARCHAR(32) NOT NULL DEFAULT 'MANUAL',
    `reason` VARCHAR(255) NULL,
    `actorId` CHAR(36) NULL,
    `effectiveFrom` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `effectiveTo` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `catalog_price_history_productId_createdAt_idx`(`productId`, `createdAt`),
    INDEX `catalog_price_history_variantId_createdAt_idx`(`variantId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_import_jobs` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `filename` VARCHAR(255) NOT NULL,
    `mode` VARCHAR(32) NOT NULL DEFAULT 'CREATE_AND_UPDATE',
    `status` ENUM('PENDING', 'VALIDATING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `totalRows` INTEGER NOT NULL DEFAULT 0,
    `processedRows` INTEGER NOT NULL DEFAULT 0,
    `succeededRows` INTEGER NOT NULL DEFAULT 0,
    `failedRows` INTEGER NOT NULL DEFAULT 0,
    `errorReport` JSON NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completedAt` DATETIME(3) NULL,

    INDEX `catalog_import_jobs_organizationId_status_createdAt_idx`(`organizationId`, `status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_outbox_events` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `eventType` VARCHAR(120) NOT NULL,
    `eventVersion` INTEGER NOT NULL DEFAULT 1,
    `aggregateType` VARCHAR(64) NOT NULL,
    `aggregateId` CHAR(36) NOT NULL,
    `payload` JSON NOT NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `catalog_outbox_events_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `catalog_outbox_events_organizationId_eventType_idx`(`organizationId`, `eventType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_idempotency_records` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `key` VARCHAR(160) NOT NULL,
    `responseJson` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `catalog_idempotency_records_expiresAt_idx`(`expiresAt`),
    UNIQUE INDEX `catalog_idempotency_records_organizationId_key_key`(`organizationId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `saved_views` ADD CONSTRAINT `saved_views_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_templates` ADD CONSTRAINT `catalog_product_templates_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_products` ADD CONSTRAINT `catalog_products_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_products` ADD CONSTRAINT `catalog_products_brandId_fkey` FOREIGN KEY (`brandId`) REFERENCES `brands`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_products` ADD CONSTRAINT `catalog_products_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `catalog_product_templates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_products` ADD CONSTRAINT `catalog_products_sizeChartId_fkey` FOREIGN KEY (`sizeChartId`) REFERENCES `catalog_size_charts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_products` ADD CONSTRAINT `catalog_products_primaryCategoryId_fkey` FOREIGN KEY (`primaryCategoryId`) REFERENCES `catalog_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_status_history` ADD CONSTRAINT `catalog_product_status_history_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_revisions` ADD CONSTRAINT `catalog_product_revisions_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_options` ADD CONSTRAINT `catalog_product_options_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_option_values` ADD CONSTRAINT `catalog_product_option_values_optionId_fkey` FOREIGN KEY (`optionId`) REFERENCES `catalog_product_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_variants` ADD CONSTRAINT `catalog_product_variants_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_variant_option_values` ADD CONSTRAINT `catalog_variant_option_values_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `catalog_product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_variant_option_values` ADD CONSTRAINT `catalog_variant_option_values_optionValueId_fkey` FOREIGN KEY (`optionValueId`) REFERENCES `catalog_product_option_values`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_sku_sequences` ADD CONSTRAINT `catalog_sku_sequences_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_categories` ADD CONSTRAINT `catalog_categories_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_categories` ADD CONSTRAINT `catalog_categories_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `catalog_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_category_closures` ADD CONSTRAINT `catalog_category_closures_ancestorId_fkey` FOREIGN KEY (`ancestorId`) REFERENCES `catalog_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_category_closures` ADD CONSTRAINT `catalog_category_closures_descendantId_fkey` FOREIGN KEY (`descendantId`) REFERENCES `catalog_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_category_products` ADD CONSTRAINT `catalog_category_products_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `catalog_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_category_products` ADD CONSTRAINT `catalog_category_products_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_collections` ADD CONSTRAINT `catalog_collections_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_collection_products` ADD CONSTRAINT `catalog_collection_products_collectionId_fkey` FOREIGN KEY (`collectionId`) REFERENCES `catalog_collections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_collection_products` ADD CONSTRAINT `catalog_collection_products_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_collection_rule_versions` ADD CONSTRAINT `catalog_collection_rule_versions_collectionId_fkey` FOREIGN KEY (`collectionId`) REFERENCES `catalog_collections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_colors` ADD CONSTRAINT `catalog_colors_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_sizes` ADD CONSTRAINT `catalog_sizes_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_fabrics` ADD CONSTRAINT `catalog_fabrics_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_size_charts` ADD CONSTRAINT `catalog_size_charts_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_size_measurements` ADD CONSTRAINT `catalog_size_measurements_sizeChartId_fkey` FOREIGN KEY (`sizeChartId`) REFERENCES `catalog_size_charts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_attribute_definitions` ADD CONSTRAINT `catalog_attribute_definitions_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_attribute_values` ADD CONSTRAINT `catalog_product_attribute_values_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_attribute_values` ADD CONSTRAINT `catalog_product_attribute_values_attributeId_fkey` FOREIGN KEY (`attributeId`) REFERENCES `catalog_attribute_definitions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_tags` ADD CONSTRAINT `catalog_tags_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_tags` ADD CONSTRAINT `catalog_product_tags_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_tags` ADD CONSTRAINT `catalog_product_tags_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `catalog_tags`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_media_assets` ADD CONSTRAINT `catalog_media_assets_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_media` ADD CONSTRAINT `catalog_product_media_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_product_media` ADD CONSTRAINT `catalog_product_media_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `catalog_media_assets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_price_history` ADD CONSTRAINT `catalog_price_history_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `catalog_products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_price_history` ADD CONSTRAINT `catalog_price_history_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `catalog_product_variants`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_import_jobs` ADD CONSTRAINT `catalog_import_jobs_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_outbox_events` ADD CONSTRAINT `catalog_outbox_events_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
