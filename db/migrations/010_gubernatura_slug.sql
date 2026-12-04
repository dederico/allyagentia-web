BEGIN;

DO $$
DECLARE
  original_folder_id TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM agua_campaigns WHERE slug = 'gobernatura')
     AND NOT EXISTS (SELECT 1 FROM agua_campaigns WHERE slug = 'gubernatura') THEN
    SELECT drive_folder_id INTO original_folder_id
    FROM agua_campaigns
    WHERE slug = 'gobernatura';

    UPDATE agua_campaigns
    SET drive_folder_id = original_folder_id || ':renaming-gubernatura'
    WHERE slug = 'gobernatura';

    INSERT INTO agua_campaigns (
      slug, city_name, drive_folder_id, asset_fingerprint, status,
      video_status, video_data, video_mime, logo_data, logo_mime,
      generation_error, created_at, updated_at, video_alert_key
    )
    SELECT
      'gubernatura', 'Gubernatura', original_folder_id, asset_fingerprint, status,
      video_status, video_data, video_mime, logo_data, logo_mime,
      generation_error, created_at, NOW(), video_alert_key
    FROM agua_campaigns
    WHERE slug = 'gobernatura';

    INSERT INTO agua_candidates (
      campaign_slug, candidate_key, display_name, source_file_id,
      source_filename, mime_type, image_data, display_order
    )
    SELECT
      'gubernatura', candidate_key, display_name, source_file_id,
      source_filename, mime_type, image_data, display_order
    FROM agua_candidates
    WHERE campaign_slug = 'gobernatura';

    INSERT INTO agua_vote_totals (campaign_slug, candidate_key, count)
    SELECT 'gubernatura', candidate_key, count
    FROM agua_vote_totals
    WHERE campaign_slug = 'gobernatura';

    INSERT INTO agua_voter_receipts (
      campaign_slug, voter_hash, candidate_key, created_at
    )
    SELECT 'gubernatura', voter_hash, candidate_key, created_at
    FROM agua_voter_receipts
    WHERE campaign_slug = 'gobernatura';

    INSERT INTO agua_traffic_totals (day, campaign_slug, source, count)
    SELECT day, 'gubernatura', source, count
    FROM agua_traffic_totals
    WHERE campaign_slug = 'gobernatura';

    INSERT INTO agua_campaign_content (campaign_slug, content, updated_at)
    SELECT
      'gubernatura',
      CASE
        WHEN content->>'canonicalUrl' = 'https://aguaincendio.mx/gobernatura'
          THEN jsonb_set(content, '{canonicalUrl}', '"https://aguaincendio.mx/gubernatura"'::jsonb, true)
        ELSE content
      END,
      NOW()
    FROM agua_campaign_content
    WHERE campaign_slug = 'gobernatura';

    DELETE FROM agua_campaigns WHERE slug = 'gobernatura';
  END IF;
END $$;

COMMIT;
