BEGIN;

CREATE TABLE IF NOT EXISTS agua_security_event_buckets (
  minute TIMESTAMPTZ NOT NULL,
  campaign_slug TEXT NOT NULL REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  outcome TEXT NOT NULL,
  candidate_key TEXT NOT NULL DEFAULT '',
  network_hash TEXT NOT NULL,
  agent_hash TEXT NOT NULL,
  client_family TEXT NOT NULL,
  count BIGINT NOT NULL DEFAULT 1 CHECK (count > 0),
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (minute, campaign_slug, outcome, candidate_key, network_hash, agent_hash)
);

CREATE INDEX IF NOT EXISTS agua_security_event_campaign_time_idx
  ON agua_security_event_buckets(campaign_slug, minute DESC);

CREATE INDEX IF NOT EXISTS agua_security_event_agent_idx
  ON agua_security_event_buckets(campaign_slug, agent_hash, minute DESC);

COMMIT;
