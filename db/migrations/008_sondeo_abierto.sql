BEGIN;

INSERT INTO agua_campaign_content (campaign_slug, content)
SELECT slug, jsonb_build_object('headerLabel', 'SONDEO ABIERTO')
FROM agua_campaigns
WHERE slug = 'gobernatura'
ON CONFLICT (campaign_slug) DO UPDATE
SET content = jsonb_set(
  agua_campaign_content.content,
  '{headerLabel}',
  to_jsonb('SONDEO ABIERTO'::text),
  true
), updated_at = NOW()
WHERE COALESCE(agua_campaign_content.content->>'headerLabel', 'SONDEO DEMOSTRATIVO') = 'SONDEO DEMOSTRATIVO';

COMMIT;
