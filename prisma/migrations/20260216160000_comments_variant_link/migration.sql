-- AlterTable
ALTER TABLE "comments"
ADD COLUMN "variant_id" UUID;

ALTER TABLE "comments"
ADD CONSTRAINT "comments_variant_id_fkey"
FOREIGN KEY ("variant_id") REFERENCES "article_variants"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Backfill existing comments based on current assignments
UPDATE "comments" AS c
SET "variant_id" = aa.variant_id
FROM "article_assignments" AS aa
WHERE c.participant_id = aa.participant_id
  AND c.article_id = aa.article_id
  AND aa.variant_id IS NOT NULL;

CREATE INDEX "comments_variant_id_idx" ON "comments" ("variant_id");
