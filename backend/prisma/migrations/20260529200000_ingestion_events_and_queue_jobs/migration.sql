-- CreateEnum
CREATE TYPE "IngestionEventSource" AS ENUM ('WEBHOOK', 'SYNC');

-- CreateEnum
CREATE TYPE "IngestionEventStatus" AS ENUM ('RECEIVED', 'NORMALIZED', 'QUEUED', 'FAILED');

-- CreateEnum
CREATE TYPE "QueueJobStatus" AS ENUM ('RECEIVED', 'PREPARING', 'READY_FOR_ANALYSIS', 'FAILED_RETRYABLE', 'FAILED_FINAL');

-- AlterTable
ALTER TABLE "social_connections" ADD COLUMN "last_synced_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "ingestion_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "licensed_profile_id" UUID,
    "social_connection_id" UUID,
    "source" "IngestionEventSource" NOT NULL,
    "status" "IngestionEventStatus" NOT NULL DEFAULT 'RECEIVED',
    "platform" TEXT NOT NULL DEFAULT 'instagram',
    "external_event_id" TEXT NOT NULL,
    "external_media_id" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "raw_payload" JSONB NOT NULL,
    "normalized_payload" JSONB,
    "error_message" TEXT,
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMPTZ(6),

    CONSTRAINT "ingestion_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queue_jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "licensed_profile_id" UUID NOT NULL,
    "ingestion_event_id" UUID,
    "status" "QueueJobStatus" NOT NULL DEFAULT 'RECEIVED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "queue_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ingestion_events_idempotency_key_key" ON "ingestion_events"("idempotency_key");

-- CreateIndex
CREATE INDEX "ingestion_events_tenant_id_status_received_at_idx" ON "ingestion_events"("tenant_id", "status", "received_at");

-- CreateIndex
CREATE INDEX "ingestion_events_tenant_id_licensed_profile_id_idx" ON "ingestion_events"("tenant_id", "licensed_profile_id");

-- CreateIndex
CREATE INDEX "queue_jobs_tenant_id_status_idx" ON "queue_jobs"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "queue_jobs_ingestion_event_id_idx" ON "queue_jobs"("ingestion_event_id");

-- AddForeignKey
ALTER TABLE "ingestion_events" ADD CONSTRAINT "ingestion_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingestion_events" ADD CONSTRAINT "ingestion_events_tenant_id_licensed_profile_id_fkey" FOREIGN KEY ("tenant_id", "licensed_profile_id") REFERENCES "licensed_profiles"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingestion_events" ADD CONSTRAINT "ingestion_events_social_connection_id_fkey" FOREIGN KEY ("social_connection_id") REFERENCES "social_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_jobs" ADD CONSTRAINT "queue_jobs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_jobs" ADD CONSTRAINT "queue_jobs_tenant_id_licensed_profile_id_fkey" FOREIGN KEY ("tenant_id", "licensed_profile_id") REFERENCES "licensed_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_jobs" ADD CONSTRAINT "queue_jobs_ingestion_event_id_fkey" FOREIGN KEY ("ingestion_event_id") REFERENCES "ingestion_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;
