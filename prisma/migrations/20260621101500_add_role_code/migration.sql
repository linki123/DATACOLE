-- AlterTable
ALTER TABLE "Role" ADD COLUMN     "code" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Role_code_key" ON "Role"("code");
