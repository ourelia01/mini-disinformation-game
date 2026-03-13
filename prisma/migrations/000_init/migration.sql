-- Enable UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


CREATE TYPE "SessionPhase" AS ENUM ('intro', 'stage1', 'stage2', 'voting', 'results');
CREATE TYPE "ArticleVariantKey" AS ENUM ('A', 'B');
CREATE TYPE "VotingQuestionType" AS ENUM ('multiple_choice', 'agree_disagree', 'free_response');

-- Sessions + phases -------------------------------------------------------

CREATE TABLE sessions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  join_code       TEXT NOT NULL UNIQUE,
  status          TEXT NOT NULL DEFAULT 'draft',
  phase           "SessionPhase" NOT NULL DEFAULT 'intro',
  info_message    TEXT NULL,
  context_blurb   TEXT NULL,
  phase_opened_at TIMESTAMPTZ NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE session_phase_events (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  phase      "SessionPhase" NOT NULL,
  opened_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at  TIMESTAMPTZ NULL
);

CREATE INDEX idx_phase_history ON session_phase_events(session_id, opened_at);

-- Participants ------------------------------------------------------------

CREATE TABLE participants (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id       UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  full_name        TEXT NOT NULL,
  anonymized_label TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at     TIMESTAMPTZ NULL,
  UNIQUE(session_id, full_name),
  UNIQUE(session_id, anonymized_label)
);

-- Articles + variants -----------------------------------------------------

CREATE TABLE articles (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  topic_tag   TEXT NOT NULL,
  stage_num   INT  NOT NULL CHECK (stage_num BETWEEN 1 AND 2),
  is_moldova  BOOLEAN NOT NULL DEFAULT false,
  summary     TEXT NULL,
  hero_image  TEXT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE article_variants (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  variant    "ArticleVariantKey" NOT NULL,
  title      TEXT NOT NULL,
  dek        TEXT NULL,
  body_md    TEXT NOT NULL,
  hero_url   TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(article_id, variant)
);

CREATE TABLE article_assignments (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id     UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  article_id     UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  variant_id     UUID NOT NULL REFERENCES article_variants(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(participant_id, article_id)
);

CREATE INDEX idx_assignments_session_article
  ON article_assignments(session_id, article_id);

-- Comments ----------------------------------------------------------------

CREATE TABLE comments (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id        UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  article_id        UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  participant_id    UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  parent_comment_id UUID NULL REFERENCES comments(id) ON DELETE CASCADE,
  stage_num         INT  NOT NULL,
  body_md           TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ NULL
);

CREATE INDEX idx_comments_session_article
  ON comments(session_id, article_id, created_at);

-- Voting ------------------------------------------------------------------

CREATE TABLE voting_questions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id    UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  prompt        TEXT NOT NULL,
  question_type "VotingQuestionType" NOT NULL,
  options       JSONB NOT NULL DEFAULT '[]'::jsonb,
  required      BOOLEAN NOT NULL DEFAULT true,
  display_order INT  NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_voting_questions_order
  ON voting_questions(session_id, display_order);

CREATE TABLE voting_responses (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question_id    UUID NOT NULL REFERENCES voting_questions(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  response       JSONB NOT NULL,
  responded_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(question_id, participant_id)
);
