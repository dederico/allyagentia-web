UPDATE agua_campaign_content
SET content = jsonb_set(
  content,
  '{privacy}',
  to_jsonb(trim(replace(
    content->>'privacy',
    'Resultados no representativos de la población general.',
    ''
  ))),
  false
), updated_at = NOW()
WHERE campaign_slug = 'gobernatura'
  AND content->>'privacy' LIKE '%Resultados no representativos de la población general.%';
