BEGIN;

CREATE TABLE IF NOT EXISTS agua_voter_receipts (
  campaign_slug TEXT NOT NULL REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  voter_hash TEXT NOT NULL,
  candidate_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (campaign_slug, voter_hash)
);

COMMIT;
