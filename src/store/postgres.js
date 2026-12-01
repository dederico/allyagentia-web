import pg from "pg";
import { buildSummary } from "./memory.js";

export class PostgresStore {
  constructor(config) {
    this.kind = "postgres";
    this.trafficThreshold = config.trafficThreshold;
    this.pool = new pg.Pool({
      connectionString: config.databaseUrl,
      ssl: config.databaseSsl ? { rejectUnauthorized: false } : false,
      max: 10
    });
  }

  async checkConnection() {
    await this.pool.query("SELECT 1");
  }

  async getCurrentSurvey() {
    const surveyResult = await this.pool.query(
      `SELECT id, question, status, starts_at, ends_at
       FROM surveys
       WHERE status = 'active'
         AND (starts_at IS NULL OR starts_at <= NOW())
         AND (ends_at IS NULL OR ends_at > NOW())
       ORDER BY starts_at DESC NULLS LAST, id
       LIMIT 1`
    );
    if (!surveyResult.rowCount) return null;
    const survey = surveyResult.rows[0];
    const optionsResult = await this.pool.query(
      `SELECT id, label, image_url FROM options
       WHERE survey_id = $1 AND active = TRUE
       ORDER BY display_order, id`,
      [survey.id]
    );
    return {
      id: survey.id,
      question: survey.question,
      status: survey.status,
      startsAt: survey.starts_at,
      endsAt: survey.ends_at,
      demo: survey.id === "10000000-0000-4000-8000-000000000001",
      options: optionsResult.rows.map((option) => ({
        id: option.id,
        label: option.label,
        imageUrl: option.image_url
      }))
    };
  }

  async incrementTraffic(source, day) {
    await this.pool.query(
      `INSERT INTO traffic_totals(day, source, count)
       VALUES ($1, $2, 1)
       ON CONFLICT (day, source)
       DO UPDATE SET count = traffic_totals.count + 1`,
      [day, source]
    );
  }

  async incrementResponse(surveyId, optionId) {
    const result = await this.pool.query(
      `INSERT INTO response_totals(survey_id, option_id, count)
       SELECT s.id, o.id, 1
       FROM surveys s
       JOIN options o ON o.survey_id = s.id
       WHERE s.id = $1 AND o.id = $2 AND o.active = TRUE
         AND s.status = 'active'
         AND (s.starts_at IS NULL OR s.starts_at <= NOW())
         AND (s.ends_at IS NULL OR s.ends_at > NOW())
       ON CONFLICT (survey_id, option_id)
       DO UPDATE SET count = response_totals.count + 1
       RETURNING option_id`,
      [surveyId, optionId]
    );
    return result.rowCount === 1;
  }

  async getSummary() {
    const survey = await this.getCurrentSurvey();
    if (!survey) return null;
    const responses = await this.pool.query(
      `SELECT o.id, o.label, COALESCE(rt.count, 0)::bigint AS count
       FROM options o
       LEFT JOIN response_totals rt ON rt.survey_id = o.survey_id AND rt.option_id = o.id
       WHERE o.survey_id = $1 AND o.active = TRUE
       ORDER BY o.display_order, o.id`,
      [survey.id]
    );
    const traffic = await this.pool.query(
      `SELECT day::text, source, count::bigint AS count
       FROM traffic_totals
       ORDER BY day, source`
    );
    const responseOptions = responses.rows.map((row) => ({ ...row, count: Number(row.count) }));
    const totalResponses = responseOptions.reduce((sum, option) => sum + option.count, 0);
    return buildSummary({
      responseOptions,
      trafficRows: traffic.rows,
      totalResponses,
      threshold: this.trafficThreshold,
      demo: false
    });
  }

  async close() {
    await this.pool.end();
  }
}
