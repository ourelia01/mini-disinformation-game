-- Rename the responses table to votes to reflect broader usage
ALTER TABLE "voting_responses" RENAME TO "voting_votes";

-- Ensure the existing uniqueness constraint no longer conflicts with upcoming indices
ALTER TABLE "voting_votes"
  DROP CONSTRAINT IF EXISTS "voting_responses_question_id_participant_id_key";

-- Add new metadata columns for session scoping and updates
ALTER TABLE "voting_votes"
  ADD COLUMN "session_id" UUID,
  ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now();

-- Align the timestamp column naming with the Prisma schema
ALTER TABLE "voting_votes" RENAME COLUMN "responded_at" TO "created_at";

-- Backfill session_id based on the owning question
UPDATE "voting_votes" AS v
SET session_id = q.session_id
FROM "voting_questions" AS q
WHERE v.question_id = q.id;

-- Enforce NOT NULL and link to sessions
ALTER TABLE "voting_votes"
  ALTER COLUMN "session_id" SET NOT NULL,
  ALTER COLUMN "created_at" SET DEFAULT now(),
  ADD CONSTRAINT "voting_votes_session_id_fkey" FOREIGN KEY (session_id) REFERENCES "sessions"(id) ON DELETE CASCADE ON UPDATE NO ACTION;

-- Rebuild uniqueness + helpful indexes for aggregation queries
ALTER TABLE "voting_votes"
  ADD CONSTRAINT "voting_votes_session_id_participant_id_question_id_key"
  UNIQUE (session_id, participant_id, question_id);

CREATE INDEX IF NOT EXISTS "voting_votes_session_id_idx" ON "voting_votes"(session_id);
CREATE INDEX IF NOT EXISTS "voting_votes_question_id_idx" ON "voting_votes"(question_id);
