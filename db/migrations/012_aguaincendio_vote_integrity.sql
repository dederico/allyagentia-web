BEGIN;

ALTER TABLE agua_voter_receipts
  ADD COLUMN IF NOT EXISTS verification_version SMALLINT NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS agua_ballot_sessions (
  token_hash TEXT PRIMARY KEY,
  campaign_slug TEXT NOT NULL REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  voter_hash TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  CHECK (expires_at > issued_at)
);

CREATE INDEX IF NOT EXISTS agua_ballot_sessions_campaign_voter_idx
  ON agua_ballot_sessions(campaign_slug, voter_hash, issued_at DESC);

CREATE INDEX IF NOT EXISTS agua_ballot_sessions_expiry_idx
  ON agua_ballot_sessions(expires_at)
  WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS agua_network_vote_limits (
  campaign_slug TEXT NOT NULL REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  window_start TIMESTAMPTZ NOT NULL,
  network_hash TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (campaign_slug, window_start, network_hash)
);

CREATE INDEX IF NOT EXISTS agua_network_vote_limits_expiry_idx
  ON agua_network_vote_limits(expires_at);

COMMIT;
