BEGIN;

WITH marker AS (
  INSERT INTO agua_data_fixes(fix_key)
  VALUES ('regenerate-cienega-equal-panel-video-2026-12-15')
  ON CONFLICT DO NOTHING
  RETURNING fix_key
)
UPDATE agua_campaigns
SET video_status = 'pending', generation_error = NULL, updated_at = NOW()
WHERE slug = 'cienega-de-flores'
  AND status = 'active'
  AND EXISTS (SELECT 1 FROM marker);

COMMIT;
