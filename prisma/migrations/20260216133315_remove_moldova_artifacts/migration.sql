-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "last_updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "voting_votes" RENAME CONSTRAINT "voting_responses_pkey" TO "voting_votes_pkey";

-- RenameForeignKey
ALTER TABLE "voting_votes" RENAME CONSTRAINT "voting_responses_participant_id_fkey" TO "voting_votes_participant_id_fkey";

-- RenameForeignKey
ALTER TABLE "voting_votes" RENAME CONSTRAINT "voting_responses_question_id_fkey" TO "voting_votes_question_id_fkey";
