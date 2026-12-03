BEGIN;

CREATE TABLE IF NOT EXISTS agua_campaign_content (
  campaign_slug TEXT PRIMARY KEY REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
