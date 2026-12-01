BEGIN;

CREATE TABLE IF NOT EXISTS surveys (
  id UUID PRIMARY KEY,
  question TEXT NOT NULL CHECK (length(question) BETWEEN 5 AND 500),
  status TEXT NOT NULL CHECK (status IN ('draft', 'active', 'closed')),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS options (
  id UUID PRIMARY KEY,
  survey_id UUID NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (length(label) BETWEEN 1 AND 120),
  image_url TEXT,
  display_order SMALLINT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (survey_id, id)
);

CREATE TABLE IF NOT EXISTS response_totals (
  survey_id UUID NOT NULL,
  option_id UUID NOT NULL,
  count BIGINT NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (survey_id, option_id),
  FOREIGN KEY (survey_id, option_id) REFERENCES options(survey_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS traffic_totals (
  day DATE NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('facebook', 'instagram', 'x', 'tiktok', 'whatsapp', 'direct', 'unknown')),
  count BIGINT NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (day, source)
);

INSERT INTO surveys (id, question, status, starts_at, ends_at)
VALUES (
  '10000000-0000-4000-8000-000000000001',
  'Encuesta demostrativa: ¿a quién prefieres como opción para Nuevo León?',
  'active',
  NOW(),
  NULL
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO options (id, survey_id, label, image_url, display_order, active) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Mariana Rodríguez', '/encuesta/assets/mariana-rodriguez-editorial.webp', 10, TRUE),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Héctor García', '/encuesta/assets/hector-garcia-editorial.webp', 20, TRUE),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Ninguna de las anteriores', NULL, 30, TRUE),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'Aún no decido', NULL, 40, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO response_totals (survey_id, option_id, count)
SELECT survey_id, id, 0 FROM options
ON CONFLICT (survey_id, option_id) DO NOTHING;

COMMIT;
