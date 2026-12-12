-- AlterTable
ALTER TABLE "saved_jobs" ADD COLUMN "match_score" DOUBLE PRECISION,
ADD COLUMN "application_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "saved_jobs_application_id_key" ON "saved_jobs"("application_id");

-- AddForeignKey
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_application_id_fkey"
    FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill job-radar AI scores from notes ("⭐ 85/100"); keyword scores ("關鍵字分數 12") stay NULL.
UPDATE "saved_jobs"
SET "match_score" = substring("notes" from '⭐\s*(\d{1,3})/100')::double precision
WHERE "notes" ~ '⭐\s*\d{1,3}/100';
