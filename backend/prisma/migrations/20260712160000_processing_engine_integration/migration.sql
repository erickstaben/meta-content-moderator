-- AlterEnum
ALTER TYPE "QueueJobStatus" ADD VALUE IF NOT EXISTS 'CANCELED';

-- AlterTable
ALTER TABLE "queue_jobs" ADD COLUMN IF NOT EXISTS "engine_job_id" TEXT;
ALTER TABLE "queue_jobs" ADD COLUMN IF NOT EXISTS "priority" INTEGER;
ALTER TABLE "queue_jobs" ADD COLUMN IF NOT EXISTS "deadline" TIMESTAMPTZ(6);
ALTER TABLE "queue_jobs" ADD COLUMN IF NOT EXISTS "dispatched_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "queue_jobs_engine_job_id_key" ON "queue_jobs"("engine_job_id");
CREATE INDEX IF NOT EXISTS "queue_jobs_engine_job_id_idx" ON "queue_jobs"("engine_job_id");

-- CreateTable
CREATE TABLE IF NOT EXISTS "processing_callback_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" TEXT NOT NULL,
    "queue_job_id" UUID NOT NULL,
    "event" TEXT NOT NULL,
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payload" JSONB NOT NULL,

    CONSTRAINT "processing_callback_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "processing_callback_events_event_id_key" ON "processing_callback_events"("event_id");
CREATE INDEX IF NOT EXISTS "processing_callback_events_queue_job_id_idx" ON "processing_callback_events"("queue_job_id");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "processing_callback_events" ADD CONSTRAINT "processing_callback_events_queue_job_id_fkey" FOREIGN KEY ("queue_job_id") REFERENCES "queue_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
