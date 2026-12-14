-- Dismiss hides a saved job instead of deleting it, so Job Radar's URL dedupe keeps it from coming back.
ALTER TABLE "saved_jobs" ADD COLUMN "dismissed_at" TIMESTAMP(3);
