-- CreateTable
CREATE TABLE `cust_automation_rules` (
    `id` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `name` VARCHAR(140) NOT NULL,
    `triggerEvent` VARCHAR(64) NOT NULL,
    `conditionJson` JSON NULL,
    `actionType` VARCHAR(48) NOT NULL,
    `actionConfig` JSON NULL,
    `graphJson` JSON NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `cust_automation_rules_organizationId_isActive_triggerEvent_idx`(`organizationId`, `isActive`, `triggerEvent`),
    UNIQUE INDEX `cust_automation_rules_organizationId_name_key`(`organizationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cust_automation_executions` (
    `id` CHAR(36) NOT NULL,
    `ruleId` CHAR(36) NOT NULL,
    `organizationId` CHAR(36) NOT NULL,
    `customerId` CHAR(36) NULL,
    `eventFingerprint` VARCHAR(120) NOT NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'COMPLETED',
    `resultSummary` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `cust_automation_executions_eventFingerprint_key`(`eventFingerprint`),
    INDEX `cust_automation_executions_ruleId_createdAt_idx`(`ruleId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cust_automation_rules` ADD CONSTRAINT `cust_automation_rules_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cust_automation_executions` ADD CONSTRAINT `cust_automation_executions_ruleId_fkey` FOREIGN KEY (`ruleId`) REFERENCES `cust_automation_rules`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
