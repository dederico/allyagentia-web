BEGIN;

INSERT INTO agua_campaign_content (campaign_slug, content)
SELECT slug, jsonb_build_object(
  'metaDescription', 'Félix Arratia, Mariana Rodríguez o Héctor García. Vota antes del domingo 13 a las 23:59.',
  'ogDescription', 'Félix Arratia, Mariana Rodríguez o Héctor García. Vota antes del domingo 13 a las 23:59.'
)
FROM agua_campaigns
WHERE slug = 'gobernatura'
ON CONFLICT (campaign_slug) DO UPDATE
SET content = agua_campaign_content.content || jsonb_build_object(
  'metaDescription', 'Félix Arratia, Mariana Rodríguez o Héctor García. Vota antes del domingo 13 a las 23:59.',
  'ogDescription', 'Félix Arratia, Mariana Rodríguez o Héctor García. Vota antes del domingo 13 a las 23:59.'
), updated_at = NOW()
WHERE COALESCE(agua_campaign_content.content->>'ogDescription', '') IN (
  '',
  'Abierto del 4 al 11 de diciembre.',
  'Cierra el domingo 13 de diciembre a las 23:59.'
);

COMMIT;
