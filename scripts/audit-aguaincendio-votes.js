import pg from "pg";

const slug = String(process.argv[2] || "gubernatura").trim().toLowerCase();
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL es obligatoria para auditar votos.");
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ||
    (process.env.NODE_ENV === "production" && process.env.DATABASE_SSL !== "false")
    ? { rejectUnauthorized: false }
    : false
});

try {
  const client = await pool.connect();
  try {
    await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const reconciliation = await client.query(`WITH receipts AS (
        SELECT candidate_key,COUNT(*)::bigint receipt_backed,
          COUNT(*) FILTER(WHERE verification_version>=2)::bigint ballot_protected
        FROM agua_voter_receipts WHERE campaign_slug=$1 GROUP BY candidate_key
      )
      SELECT c.candidate_key,c.display_name,COALESCE(v.raw_count,0)::bigint raw_total,
        COALESCE(v.adjustment,0)::bigint audited_adjustment,
        COALESCE(v.count,0)::bigint published_total,
        COALESCE(r.receipt_backed,0)::bigint receipt_backed,
        COALESCE(r.ballot_protected,0)::bigint ballot_protected,
        GREATEST(COALESCE(v.raw_count,0)-COALESCE(r.receipt_backed,0),0)::bigint legacy_unverifiable
      FROM agua_candidates c
      LEFT JOIN agua_published_vote_totals v USING(campaign_slug,candidate_key)
      LEFT JOIN receipts r USING(candidate_key)
      WHERE c.campaign_slug=$1 ORDER BY c.display_order`, [slug]);
    const orphanReceipts = await client.query(`SELECT r.candidate_key,COUNT(*)::bigint receipts,MIN(r.created_at) first_seen,MAX(r.created_at) last_seen
      FROM agua_voter_receipts r LEFT JOIN agua_candidates c
        ON c.campaign_slug=r.campaign_slug AND c.candidate_key=r.candidate_key
      WHERE r.campaign_slug=$1 AND c.candidate_key IS NULL
      GROUP BY r.candidate_key ORDER BY receipts DESC`, [slug]);
    const daily = await client.query(`WITH receipt_days AS (
        SELECT (created_at AT TIME ZONE 'UTC')::date day,COUNT(*)::bigint receipts
        FROM agua_voter_receipts WHERE campaign_slug=$1 GROUP BY 1
      ), traffic_days AS (
        SELECT day,SUM(count)::bigint visits FROM agua_traffic_totals WHERE campaign_slug=$1 GROUP BY day
      ), days AS (SELECT day FROM receipt_days UNION SELECT day FROM traffic_days)
      SELECT d.day,COALESCE(t.visits,0)::bigint visits,COALESCE(r.receipts,0)::bigint receipt_backed_votes
      FROM days d LEFT JOIN receipt_days r USING(day) LEFT JOIN traffic_days t USING(day) ORDER BY d.day`, [slug]);
    const bursts = await client.query(`SELECT date_trunc('minute',created_at) minute,candidate_key,COUNT(*)::bigint receipts
      FROM agua_voter_receipts WHERE campaign_slug=$1 GROUP BY 1,2 ORDER BY receipts DESC,minute DESC LIMIT 100`, [slug]);
    await client.query("COMMIT");
    console.log(JSON.stringify({ slug, generatedAt: new Date().toISOString(), reconciliation: reconciliation.rows, orphanReceipts: orphanReceipts.rows, daily: daily.rows, largestMinuteBursts: bursts.rows }, null, 2));
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
