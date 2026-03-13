CREATE TABLE IF NOT EXISTS stage2_comment_labels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  comment_id UUID NOT NULL UNIQUE REFERENCES comments(id) ON DELETE CASCADE,
  is_parent BOOLEAN NOT NULL,
  assertiveness_score NUMERIC(4,1) NOT NULL,
  label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stage2_comment_labels_session_label
  ON stage2_comment_labels(session_id, label);

CREATE TABLE IF NOT EXISTS session_articles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(session_id, article_id)
);
