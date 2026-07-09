-- CreateEnum
CREATE TYPE "AnalysisVerdict" AS ENUM ('PASS', 'FAIL', 'INCONCLUSIVE');
CREATE TYPE "ViolationSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "AlertDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- AlterEnum
ALTER TYPE "QueueJobStatus" ADD VALUE IF NOT EXISTS 'ANALYZING';
ALTER TYPE "QueueJobStatus" ADD VALUE IF NOT EXISTS 'COMPLETED';

-- AlterTable
ALTER TABLE "queue_jobs" ADD COLUMN "media_asset_id" UUID;

-- CreateTable
CREATE TABLE "rule_sets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "rule_sets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "rule_set_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" "ViolationSeverity" NOT NULL DEFAULT 'MEDIUM',
    CONSTRAINT "rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "analysis_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "queue_job_id" UUID NOT NULL,
    "media_asset_id" UUID NOT NULL,
    "verdict" "AnalysisVerdict" NOT NULL,
    "severity" "ViolationSeverity",
    "summary" TEXT,
    "evidence" JSONB,
    "analyzed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "analysis_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "violation_alerts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "licensed_profile_id" UUID NOT NULL,
    "analysis_result_id" UUID NOT NULL,
    "severity" "ViolationSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "delivery_status" "AlertDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "delivered_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "violation_alerts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_notification_settings" (
    "tenant_id" UUID NOT NULL,
    "webhook_url" TEXT,
    "alert_email" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "tenant_notification_settings_pkey" PRIMARY KEY ("tenant_id")
);

CREATE TABLE "usage_ledger_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "resource_type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_cost_cents" INTEGER NOT NULL DEFAULT 0,
    "reference_id" TEXT,
    "metadata" JSONB,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "usage_ledger_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "user_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rule_sets_tenant_id_name_version_key" ON "rule_sets"("tenant_id", "name", "version");
CREATE UNIQUE INDEX "rules_rule_set_id_code_key" ON "rules"("rule_set_id", "code");
CREATE INDEX "analysis_results_tenant_id_verdict_analyzed_at_idx" ON "analysis_results"("tenant_id", "verdict", "analyzed_at");
CREATE UNIQUE INDEX "violation_alerts_tenant_id_dedupe_key_key" ON "violation_alerts"("tenant_id", "dedupe_key");
CREATE INDEX "violation_alerts_tenant_id_delivery_status_idx" ON "violation_alerts"("tenant_id", "delivery_status");
CREATE INDEX "usage_ledger_entries_tenant_id_recorded_at_idx" ON "usage_ledger_entries"("tenant_id", "recorded_at");
CREATE INDEX "audit_logs_tenant_id_created_at_idx" ON "audit_logs"("tenant_id", "created_at");
CREATE INDEX "queue_jobs_media_asset_id_idx" ON "queue_jobs"("media_asset_id");

-- AddForeignKey
ALTER TABLE "queue_jobs" ADD CONSTRAINT "queue_jobs_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "rule_sets" ADD CONSTRAINT "rule_sets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rules" ADD CONSTRAINT "rules_rule_set_id_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "rule_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "analysis_results" ADD CONSTRAINT "analysis_results_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "analysis_results" ADD CONSTRAINT "analysis_results_queue_job_id_fkey" FOREIGN KEY ("queue_job_id") REFERENCES "queue_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "analysis_results" ADD CONSTRAINT "analysis_results_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "violation_alerts" ADD CONSTRAINT "violation_alerts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "violation_alerts" ADD CONSTRAINT "violation_alerts_tenant_id_licensed_profile_id_fkey" FOREIGN KEY ("tenant_id", "licensed_profile_id") REFERENCES "licensed_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "violation_alerts" ADD CONSTRAINT "violation_alerts_analysis_result_id_fkey" FOREIGN KEY ("analysis_result_id") REFERENCES "analysis_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_notification_settings" ADD CONSTRAINT "tenant_notification_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "usage_ledger_entries" ADD CONSTRAINT "usage_ledger_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
