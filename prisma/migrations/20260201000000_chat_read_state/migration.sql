-- Phase 3: per-participant read markers for chat unread counts.
ALTER TABLE "Match" ADD COLUMN "user1ReadAt" TIMESTAMP(3);
ALTER TABLE "Match" ADD COLUMN "user2ReadAt" TIMESTAMP(3);
