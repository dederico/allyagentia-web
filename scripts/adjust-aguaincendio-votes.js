import pg from "pg";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  const key = process.argv[index];
  if (!key.startsWith("--")) continue;
  const next = process.argv[index + 1];
  if (!next || next.startsWith("--")) args.set(key.slice(2), true);
  else { args.set(key.slice(2), next); index += 1; }
}

const campaign = String(args.get("campaign") || "").trim();
const candidate = String(args.get("candidate") || "").trim();
const apply = args.get("apply") === true;
const expected = Number(args.get("expected"));
const target = Number(args.get("target"));

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL es obligatoria.");
if (!campaign || !candidate) throw new Error("Usa --campaign y --candidate.");

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ||
    (process.env.NODE_ENV === "production" && process.env.DATABASE_SSL !== "false")
    ? { rejectUnauthorized: false }
    : false
});

try {
  const preview = await pool.query(`SELECT c.display_name,COALESCE(p.raw_count,0)::bigint raw_total,
      COALESCE(p.adjustment,0)::bigint adjustment,COALESCE(p.count,0)::bigint published_total,
      COUNT(r.voter_hash)::bigint receipt_backed
    FROM agua_candidates c
    LEFT JOIN agua_published_vote_totals p USING(campaign_slug,candidate_key)
    LEFT JOIN agua_voter_receipts r USING(campaign_slug,candidate_key)
    WHERE c.campaign_slug=$1 AND c.candidate_key=$2
    GROUP BY c.display_name,p.raw_count,p.adjustment,p.count`, [campaign, candidate]);
  if (!preview.rowCount) throw new Error("Campaña o candidato inexistente.");

  if (!apply) {
    console.log(JSON.stringify({ mode: "preview", campaign, candidate, ...preview.rows[0], next: "Agrega --apply junto con --expected y --target." }, null, 2));
  } else {
    if (!Number.isSafeInteger(expected) || expected < 0) throw new Error("--expected debe ser un entero no negativo.");
    if (!Number.isSafeInteger(target) || target < 0) throw new Error("--target debe ser un entero no negativo.");
    const result = await pool.query("SELECT * FROM agua_set_published_vote_total($1,$2,$3,$4)", [campaign, candidate, expected, target]);
    console.log(JSON.stringify({ mode: "applied", campaign, candidate, ...result.rows[0] }, null, 2));
  }
} finally {
  await pool.end();
}
