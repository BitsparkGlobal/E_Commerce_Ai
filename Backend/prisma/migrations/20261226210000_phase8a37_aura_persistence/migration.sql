CREATE TABLE IF NOT EXISTS `aura_conversations` (
  `id` CHAR(36) NOT NULL,
  `organizationId` CHAR(36) NOT NULL,
  `userId` CHAR(36) NOT NULL,
  `title` VARCHAR(180) NULL,
  `summary` TEXT NULL,
  `activeContext` JSON NULL,
  `privacyMode` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `aura_conversations_org_user_updated_idx` (`organizationId`, `userId`, `updatedAt`),
  CONSTRAINT `aura_conversations_org_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `aura_conversation_turns` (
  `id` CHAR(36) NOT NULL,
  `conversationId` CHAR(36) NOT NULL,
  `role` VARCHAR(24) NOT NULL,
  `content` TEXT NOT NULL,
  `intent` VARCHAR(64) NULL,
  `agentId` VARCHAR(48) NULL,
  `traceId` VARCHAR(64) NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `aura_conversation_turns_conv_created_idx` (`conversationId`, `createdAt`),
  CONSTRAINT `aura_conversation_turns_conv_fkey` FOREIGN KEY (`conversationId`) REFERENCES `aura_conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `aura_memories` (
  `id` CHAR(36) NOT NULL,
  `organizationId` CHAR(36) NOT NULL,
  `userId` CHAR(36) NOT NULL,
  `scope` VARCHAR(32) NOT NULL DEFAULT 'USER_PREFERENCE',
  `memoryKey` VARCHAR(120) NOT NULL,
  `memoryValue` TEXT NOT NULL,
  `source` VARCHAR(32) NOT NULL DEFAULT 'EXPLICIT',
  `expiresAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `aura_memories_org_user_key_unique` (`organizationId`, `userId`, `memoryKey`),
  INDEX `aura_memories_org_user_scope_idx` (`organizationId`, `userId`, `scope`),
  CONSTRAINT `aura_memories_org_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `aura_approvals` (
  `id` CHAR(36) NOT NULL,
  `organizationId` CHAR(36) NOT NULL,
  `requestedByUserId` CHAR(36) NOT NULL,
  `toolId` VARCHAR(80) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `summary` TEXT NOT NULL,
  `riskLevel` VARCHAR(16) NOT NULL DEFAULT 'LEVEL_4',
  `payloadJson` JSON NOT NULL,
  `payloadDigest` VARCHAR(64) NOT NULL,
  `resourceIdsJson` JSON NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  `idempotencyKey` VARCHAR(120) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `decidedByUserId` CHAR(36) NULL,
  `decidedAt` DATETIME(3) NULL,
  `decisionNote` VARCHAR(255) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `aura_approvals_idempotencyKey_unique` (`idempotencyKey`),
  INDEX `aura_approvals_org_status_expires_idx` (`organizationId`, `status`, `expiresAt`),
  CONSTRAINT `aura_approvals_org_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `aura_audit_events` (
  `id` CHAR(36) NOT NULL,
  `organizationId` CHAR(36) NOT NULL,
  `userId` CHAR(36) NOT NULL,
  `action` VARCHAR(80) NOT NULL,
  `agentId` VARCHAR(48) NOT NULL,
  `riskLevel` VARCHAR(16) NOT NULL DEFAULT 'LEVEL_1',
  `status` VARCHAR(32) NOT NULL,
  `traceId` VARCHAR(64) NOT NULL,
  `summary` VARCHAR(255) NOT NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `aura_audit_events_org_created_idx` (`organizationId`, `createdAt`),
  CONSTRAINT `aura_audit_events_org_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `aura_knowledge_documents` (
  `id` CHAR(36) NOT NULL,
  `organizationId` CHAR(36) NOT NULL,
  `externalDocId` VARCHAR(80) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `filename` VARCHAR(200) NOT NULL,
  `sourceType` VARCHAR(40) NOT NULL DEFAULT 'policy',
  `moduleCode` VARCHAR(16) NOT NULL DEFAULT 'M24',
  `version` INT NOT NULL DEFAULT 1,
  `status` VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
  `sensitivity` VARCHAR(24) NOT NULL DEFAULT 'INTERNAL',
  `embeddingModel` VARCHAR(120) NOT NULL,
  `contentChecksum` VARCHAR(64) NOT NULL,
  `chunksCount` INT NOT NULL DEFAULT 0,
  `untrustedInstructionFlagged` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `aura_knowledge_documents_org_ext_unique` (`organizationId`, `externalDocId`),
  INDEX `aura_knowledge_documents_org_mod_status_idx` (`organizationId`, `moduleCode`, `status`),
  CONSTRAINT `aura_knowledge_documents_org_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
