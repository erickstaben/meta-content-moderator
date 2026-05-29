-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "SocialConnectionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'NEEDS_REAUTH', 'REVOKED');

-- CreateEnum
CREATE TYPE "TenantCircuitState" AS ENUM ('OK', 'SOFT_LIMIT', 'HARD_LIMIT');

-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "licensed_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "display_name" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "licensed_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_connections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "licensed_profile_id" UUID NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'instagram',
    "external_user_id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT,
    "status" "SocialConnectionStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ(6),
    "last_refresh_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "social_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "licensed_profile_id" UUID NOT NULL,
    "external_media_id" TEXT NOT NULL,
    "title" TEXT,
    "source_url" TEXT,
    "local_file_path" TEXT,
    "downloaded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_usage_policies" (
    "tenant_id" UUID NOT NULL,
    "max_analysis_jobs_per_day" INTEGER NOT NULL DEFAULT 1000,
    "max_analysis_cost_per_month_cents" INTEGER NOT NULL DEFAULT 100000,
    "max_ingestion_events_per_hour" INTEGER NOT NULL DEFAULT 500,
    "max_concurrent_jobs" INTEGER NOT NULL DEFAULT 10,
    "circuit_state" "TenantCircuitState" NOT NULL DEFAULT 'OK',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tenant_usage_policies_pkey" PRIMARY KEY ("tenant_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE INDEX "licensed_profiles_tenant_id_idx" ON "licensed_profiles"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "licensed_profiles_tenant_id_id_key" ON "licensed_profiles"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "social_connections_tenant_id_status_idx" ON "social_connections"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "social_connections_tenant_id_platform_external_user_id_key" ON "social_connections"("tenant_id", "platform", "external_user_id");

-- CreateIndex
CREATE INDEX "media_assets_tenant_id_licensed_profile_id_idx" ON "media_assets"("tenant_id", "licensed_profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_tenant_id_external_media_id_key" ON "media_assets"("tenant_id", "external_media_id");

-- AddForeignKey
ALTER TABLE "licensed_profiles" ADD CONSTRAINT "licensed_profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_connections" ADD CONSTRAINT "social_connections_tenant_id_licensed_profile_id_fkey" FOREIGN KEY ("tenant_id", "licensed_profile_id") REFERENCES "licensed_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_tenant_id_licensed_profile_id_fkey" FOREIGN KEY ("tenant_id", "licensed_profile_id") REFERENCES "licensed_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_usage_policies" ADD CONSTRAINT "tenant_usage_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

