BEGIN;

CREATE TABLE IF NOT EXISTS agua_vote_adjustments (
  id BIGSERIAL PRIMARY KEY,
  campaign_slug TEXT NOT NULL REFERENCES agua_campaigns(slug) ON DELETE CASCADE,
  candidate_key TEXT NOT NULL,
  delta BIGINT NOT NULL CHECK (delta <> 0),
  previous_published_count BIGINT NOT NULL CHECK (previous_published_count >= 0),
  target_published_count BIGINT NOT NULL CHECK (target_published_count >= 0),
  operator_code TEXT NOT NULL DEFAULT 'operador-01'
    CHECK (operator_code ~ '^[a-z0-9_-]{3,32}$'),
  reverses_adjustment_id BIGINT UNIQUE REFERENCES agua_vote_adjustments(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (target_published_count = previous_published_count + delta)
);

ALTER TABLE agua_vote_adjustments
  DROP COLUMN IF EXISTS reason,
  DROP COLUMN IF EXISTS adjusted_by;

ALTER TABLE agua_vote_adjustments
  ADD COLUMN IF NOT EXISTS operator_code TEXT NOT NULL DEFAULT 'operador-01'
    CHECK (operator_code ~ '^[a-z0-9_-]{3,32}$');

CREATE INDEX IF NOT EXISTS agua_vote_adjustments_candidate_idx
  ON agua_vote_adjustments(campaign_slug, candidate_key, created_at DESC);

CREATE OR REPLACE VIEW agua_published_vote_totals AS
WITH adjustments AS (
  SELECT campaign_slug, candidate_key, SUM(delta)::bigint AS adjustment
  FROM agua_vote_adjustments
  GROUP BY campaign_slug, candidate_key
)
SELECT
  v.campaign_slug,
  v.candidate_key,
  v.count::bigint AS raw_count,
  COALESCE(a.adjustment, 0)::bigint AS adjustment,
  (v.count + COALESCE(a.adjustment, 0))::bigint AS count
FROM agua_vote_totals v
LEFT JOIN adjustments a USING (campaign_slug, candidate_key);

DROP FUNCTION IF EXISTS agua_set_published_vote_total(TEXT, TEXT, BIGINT, BIGINT, TEXT, TEXT);
DROP FUNCTION IF EXISTS agua_revert_vote_adjustment(BIGINT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION agua_set_published_vote_total(
  p_campaign_slug TEXT,
  p_candidate_key TEXT,
  p_expected_current BIGINT,
  p_target_count BIGINT
)
RETURNS TABLE (
  adjustment_id BIGINT,
  raw_total BIGINT,
  previous_published_total BIGINT,
  applied_delta BIGINT,
  new_published_total BIGINT,
  recorded_at TIMESTAMPTZ
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_raw BIGINT;
  v_adjustment BIGINT;
  v_current BIGINT;
  v_delta BIGINT;
  v_id BIGINT;
  v_created_at TIMESTAMPTZ;
BEGIN
  IF p_expected_current IS NULL OR p_expected_current < 0 THEN
    RAISE EXCEPTION 'expected_current es obligatorio y no puede ser negativo';
  END IF;
  IF p_target_count IS NULL OR p_target_count < 0 THEN
    RAISE EXCEPTION 'target_count es obligatorio y no puede ser negativo';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_campaign_slug || ':' || p_candidate_key, 0));

  INSERT INTO agua_vote_totals(campaign_slug, candidate_key, count)
  SELECT campaign_slug, candidate_key, 0
  FROM agua_candidates
  WHERE campaign_slug = p_campaign_slug AND candidate_key = p_candidate_key
  ON CONFLICT (campaign_slug, candidate_key) DO NOTHING;

  SELECT count INTO v_raw
  FROM agua_vote_totals
  WHERE campaign_slug = p_campaign_slug AND candidate_key = p_candidate_key
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No existe el candidato % en la campaña %', p_candidate_key, p_campaign_slug;
  END IF;

  SELECT COALESCE(SUM(delta), 0)::bigint INTO v_adjustment
  FROM agua_vote_adjustments
  WHERE campaign_slug = p_campaign_slug AND candidate_key = p_candidate_key;

  v_current := v_raw + v_adjustment;
  IF v_current <> p_expected_current THEN
    RAISE EXCEPTION 'El total cambió mientras revisabas: esperabas %, ahora es %. Recarga antes de ajustar.', p_expected_current, v_current;
  END IF;

  v_delta := p_target_count - v_current;
  IF v_delta = 0 THEN
    RAISE EXCEPTION 'El total solicitado ya es el total publicado';
  END IF;

  INSERT INTO agua_vote_adjustments(
    campaign_slug, candidate_key, delta, previous_published_count,
    target_published_count
  ) VALUES (
    p_campaign_slug, p_candidate_key, v_delta, v_current,
    p_target_count
  )
  RETURNING id, created_at INTO v_id, v_created_at;

  RETURN QUERY SELECT v_id, v_raw, v_current, v_delta, p_target_count, v_created_at;
END;
$$;

CREATE OR REPLACE FUNCTION agua_revert_vote_adjustment(
  p_adjustment_id BIGINT
)
RETURNS TABLE (
  adjustment_id BIGINT,
  raw_total BIGINT,
  previous_published_total BIGINT,
  applied_delta BIGINT,
  new_published_total BIGINT,
  recorded_at TIMESTAMPTZ
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_original agua_vote_adjustments%ROWTYPE;
  v_raw BIGINT;
  v_adjustment BIGINT;
  v_current BIGINT;
  v_delta BIGINT;
  v_target BIGINT;
  v_id BIGINT;
  v_created_at TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_original FROM agua_vote_adjustments WHERE id = p_adjustment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No existe el ajuste %', p_adjustment_id;
  END IF;
  IF EXISTS (SELECT 1 FROM agua_vote_adjustments WHERE reverses_adjustment_id = p_adjustment_id) THEN
    RAISE EXCEPTION 'El ajuste % ya fue revertido', p_adjustment_id;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_original.campaign_slug || ':' || v_original.candidate_key, 0));
  SELECT count INTO v_raw FROM agua_vote_totals
  WHERE campaign_slug = v_original.campaign_slug AND candidate_key = v_original.candidate_key
  FOR UPDATE;
  SELECT COALESCE(SUM(delta), 0)::bigint INTO v_adjustment
  FROM agua_vote_adjustments
  WHERE campaign_slug = v_original.campaign_slug AND candidate_key = v_original.candidate_key;

  v_current := v_raw + v_adjustment;
  v_delta := -v_original.delta;
  v_target := v_current + v_delta;
  IF v_target < 0 THEN
    RAISE EXCEPTION 'La reversión produciría un total negativo';
  END IF;

  INSERT INTO agua_vote_adjustments(
    campaign_slug, candidate_key, delta, previous_published_count,
    target_published_count, reverses_adjustment_id
  ) VALUES (
    v_original.campaign_slug, v_original.candidate_key, v_delta, v_current,
    v_target, p_adjustment_id
  )
  RETURNING id, created_at INTO v_id, v_created_at;

  RETURN QUERY SELECT v_id, v_raw, v_current, v_delta, v_target, v_created_at;
END;
$$;

COMMIT;
