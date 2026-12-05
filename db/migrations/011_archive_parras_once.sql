BEGIN;

CREATE TABLE IF NOT EXISTS agua_data_fixes (
  fix_key TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

WITH marker AS (
  INSERT INTO agua_data_fixes(fix_key)
  VALUES ('archive-parras-2026-12-04')
  ON CONFLICT DO NOTHING
  RETURNING fix_key
)
UPDATE agua_campaigns
SET status = 'paused', updated_at = NOW()
WHERE slug = 'parras'
  AND EXISTS (SELECT 1 FROM marker);

COMMIT;
