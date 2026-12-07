-- AlterTable: SystemConfig (SMTP email server settings)
ALTER TABLE `SystemConfig`
    ADD COLUMN `smtpHost` VARCHAR(191) NULL,
    ADD COLUMN `smtpPort` INTEGER NOT NULL DEFAULT 587,
    ADD COLUMN `smtpSecure` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `smtpUser` VARCHAR(191) NULL,
    ADD COLUMN `smtpPasswordEnc` TEXT NULL,
    ADD COLUMN `smtpFromEmail` VARCHAR(191) NULL,
    ADD COLUMN `smtpFromName` VARCHAR(191) NULL;

-- AlterTable: User (default role = 'default')
ALTER TABLE `User`
    MODIFY `role` VARCHAR(191) NOT NULL DEFAULT 'default';

-- AlterTable: WorldShare (granular guest permissions JSON)
ALTER TABLE `WorldShare`
    ADD COLUMN `permissionsJson` LONGTEXT NULL;

-- CreateTable: UserInvite (email invitation tokens & pre-assigned scopes)
CREATE TABLE `UserInvite` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'default',
    `token` VARCHAR(191) NOT NULL,
    `invitedById` VARCHAR(191) NULL,
    `projectScopesJson` LONGTEXT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `acceptedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `UserInvite_token_key`(`token`),
    INDEX `UserInvite_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `UserInvite`
    ADD CONSTRAINT `UserInvite_invitedById_fkey`
    FOREIGN KEY (`invitedById`) REFERENCES `User`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
