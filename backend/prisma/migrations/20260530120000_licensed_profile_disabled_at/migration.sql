ALTER TABLE "licensed_profiles" ADD COLUMN "disabled_at" TIMESTAMPTZ(6);

CREATE INDEX "licensed_profiles_tenant_id_disabled_at_idx" ON "licensed_profiles"("tenant_id", "disabled_at");
