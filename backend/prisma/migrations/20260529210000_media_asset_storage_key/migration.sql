-- AlterTable
ALTER TABLE "media_assets" ADD COLUMN "media_type" TEXT;
ALTER TABLE "media_assets" ADD COLUMN "storage_key" TEXT;

-- CreateIndex
CREATE INDEX "media_assets_tenant_id_storage_key_idx" ON "media_assets"("tenant_id", "storage_key");
