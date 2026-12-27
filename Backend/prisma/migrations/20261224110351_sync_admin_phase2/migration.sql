-- DropForeignKey
ALTER TABLE `saved_views` DROP FOREIGN KEY `saved_views_userId_fkey`;

-- DropIndex
DROP INDEX `saved_views_userId_moduleId_idx` ON `saved_views`;

-- AlterTable
ALTER TABLE `admin_preferences` DROP COLUMN `defaultLandingPage`,
    ADD COLUMN `dashboardConfig` JSON NULL,
    ADD COLUMN `defaultLandingRoute` VARCHAR(180) NOT NULL DEFAULT '/admin/dashboard',
    ADD COLUMN `metadata` JSON NULL,
    ADD COLUMN `organizationId` CHAR(36) NOT NULL,
    MODIFY `tableDensity` VARCHAR(20) NOT NULL DEFAULT 'comfortable';

-- AlterTable
ALTER TABLE `module_favorites` MODIFY `moduleId` VARCHAR(24) NOT NULL;

-- AlterTable
ALTER TABLE `notifications` DROP COLUMN `href`,
    ADD COLUMN `actionUrl` VARCHAR(255) NULL,
    MODIFY `category` VARCHAR(40) NOT NULL DEFAULT 'SYSTEM',
    MODIFY `priority` VARCHAR(20) NOT NULL DEFAULT 'NORMAL';

-- AlterTable
ALTER TABLE `recent_modules` ADD COLUMN `title` VARCHAR(140) NOT NULL,
    MODIFY `moduleId` VARCHAR(24) NOT NULL;

-- AlterTable
ALTER TABLE `saved_views` DROP COLUMN `columns`,
    DROP COLUMN `filters`,
    DROP COLUMN `sort`,
    ADD COLUMN `config` JSON NOT NULL,
    ADD COLUMN `description` VARCHAR(255) NULL,
    ADD COLUMN `isShared` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `organizationId` CHAR(36) NOT NULL,
    MODIFY `moduleId` VARCHAR(24) NOT NULL;

-- CreateIndex
CREATE INDEX `admin_preferences_organizationId_idx` ON `admin_preferences`(`organizationId`);

-- CreateIndex
CREATE INDEX `admin_preferences_activeStoreId_idx` ON `admin_preferences`(`activeStoreId`);

-- CreateIndex
CREATE INDEX `notifications_organizationId_category_idx` ON `notifications`(`organizationId`, `category`);

-- CreateIndex
CREATE INDEX `saved_views_organizationId_userId_moduleId_idx` ON `saved_views`(`organizationId`, `userId`, `moduleId`);

-- AddForeignKey
ALTER TABLE `admin_preferences` ADD CONSTRAINT `admin_preferences_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `admin_preferences` ADD CONSTRAINT `admin_preferences_activeStoreId_fkey` FOREIGN KEY (`activeStoreId`) REFERENCES `stores`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `saved_views` ADD CONSTRAINT `saved_views_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;