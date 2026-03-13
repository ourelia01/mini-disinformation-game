/*
  Warnings:

  - You are about to drop the `session_articles` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `stage2_comment_labels` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "session_articles" DROP CONSTRAINT "session_articles_article_id_fkey";

-- DropForeignKey
ALTER TABLE "session_articles" DROP CONSTRAINT "session_articles_session_id_fkey";

-- DropForeignKey
ALTER TABLE "stage2_comment_labels" DROP CONSTRAINT "stage2_comment_labels_comment_id_fkey";

-- DropForeignKey
ALTER TABLE "stage2_comment_labels" DROP CONSTRAINT "stage2_comment_labels_session_id_fkey";

-- AlterTable
ALTER TABLE "articles" ADD COLUMN     "body_md" TEXT;

-- DropTable
DROP TABLE "session_articles";

-- DropTable
DROP TABLE "stage2_comment_labels";

-- RenameIndex
ALTER INDEX "idx_assignments_session_article" RENAME TO "article_assignments_session_id_article_id_idx";

-- RenameIndex
ALTER INDEX "idx_comments_session_article" RENAME TO "comments_session_id_article_id_created_at_idx";

-- RenameIndex
ALTER INDEX "idx_phase_history" RENAME TO "session_phase_events_session_id_opened_at_idx";

-- RenameIndex
ALTER INDEX "idx_voting_questions_order" RENAME TO "voting_questions_session_id_display_order_idx";
