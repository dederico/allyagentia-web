BEGIN;

INSERT INTO agua_campaign_content (campaign_slug, content)
SELECT slug, jsonb_build_object(
  'closesAt', '2026-12-13T23:59:00-06:00',
  'intro', 'Cierra el domingo 13 de diciembre a las 23:59.',
  'resultsEyebrow', 'Resultados en tiempo real',
  'metaDescription', 'Cierra el domingo 13 de diciembre a las 23:59.',
  'ogDescription', 'Cierra el domingo 13 de diciembre a las 23:59.'
)
FROM agua_campaigns
WHERE slug = 'gobernatura'
ON CONFLICT (campaign_slug) DO UPDATE
SET content = agua_campaign_content.content
  || CASE WHEN NOT agua_campaign_content.content ? 'closesAt'
    THEN jsonb_build_object('closesAt', '2026-12-13T23:59:00-06:00') ELSE '{}'::jsonb END
  || CASE WHEN agua_campaign_content.content->>'intro' = 'Abierto del 4 al 11 de diciembre.'
    THEN jsonb_build_object('intro', 'Cierra el domingo 13 de diciembre a las 23:59.') ELSE '{}'::jsonb END
  || CASE WHEN agua_campaign_content.content->>'resultsEyebrow' = 'Abierto del 4 al 11 de diciembre'
    THEN jsonb_build_object('resultsEyebrow', 'Resultados en tiempo real') ELSE '{}'::jsonb END
  || CASE WHEN agua_campaign_content.content->>'metaDescription' = 'Abierto del 4 al 11 de diciembre.'
    THEN jsonb_build_object('metaDescription', 'Cierra el domingo 13 de diciembre a las 23:59.') ELSE '{}'::jsonb END
  || CASE WHEN agua_campaign_content.content->>'ogDescription' = 'Abierto del 4 al 11 de diciembre.'
    THEN jsonb_build_object('ogDescription', 'Cierra el domingo 13 de diciembre a las 23:59.') ELSE '{}'::jsonb END,
  updated_at = NOW();

COMMIT;
