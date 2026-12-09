-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lastTotpStep" INTEGER,
ADD COLUMN     "recoveryCodeHashes" TEXT[];
