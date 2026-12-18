BEGIN;

ALTER TABLE agua_campaigns
  DROP CONSTRAINT IF EXISTS agua_campaigns_status_check;

ALTER TABLE agua_campaigns
  ADD CONSTRAINT agua_campaigns_status_check
  CHECK (status IN ('active','paused','deleted'));

CREATE TABLE IF NOT EXISTS agua_data_fixes (
  fix_key TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

WITH marker AS (
  INSERT INTO agua_data_fixes(fix_key)
  VALUES ('delete-guadalupe-mc-2026-12-18')
  ON CONFLICT DO NOTHING
  RETURNING fix_key
)
UPDATE agua_campaigns
SET status = 'deleted', updated_at = NOW()
WHERE slug IN ('guadalupe-mc', 'guadalupe_mc')
  AND EXISTS (SELECT 1 FROM marker);

COMMIT;
