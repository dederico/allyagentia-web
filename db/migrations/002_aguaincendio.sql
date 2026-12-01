BEGIN;

CREATE TABLE IF NOT EXISTS agua_campaigns (
  slug TEXT PRIMARY KEY,
  city_name TEXT NOT NULL,
  drive_folder_id TEXT NOT NULL UNIQUE,
  asset_fingerprint TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused')),
  video_status TEXT NOT NULL DEFAULT 'pending' CHECK (video_status IN ('pending','generating','ready','failed')),
  video_data BYTEA,
  video_mime TEXT,
  logo_data BYTEA,
  logo_mime TEXT,
  generation_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agua_candidates (
  campaign_slug TEXT NOT NULL REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  candidate_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  source_file_id TEXT NOT NULL,
  source_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  image_data BYTEA NOT NULL,
  display_order SMALLINT NOT NULL,
  PRIMARY KEY (campaign_slug,candidate_key),
  UNIQUE (campaign_slug,display_order)
);

CREATE TABLE IF NOT EXISTS agua_vote_totals (
  campaign_slug TEXT NOT NULL,
  candidate_key TEXT NOT NULL,
  count BIGINT NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (campaign_slug,candidate_key),
  FOREIGN KEY (campaign_slug,candidate_key) REFERENCES agua_candidates(campaign_slug,candidate_key) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS agua_traffic_totals (
  day DATE NOT NULL,
  campaign_slug TEXT NOT NULL REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('facebook','instagram','x','tiktok','whatsapp','direct','unknown')),
  count BIGINT NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (day,campaign_slug,source)
);

CREATE INDEX IF NOT EXISTS agua_traffic_campaign_day_idx ON agua_traffic_totals(campaign_slug,day);
COMMIT;
