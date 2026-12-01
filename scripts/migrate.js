import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL es obligatoria para ejecutar migraciones.");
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
  const directory = path.resolve("db/migrations");
  const files = (await fs.readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    await pool.query(await fs.readFile(path.join(directory, file), "utf8"));
    console.log(`Migración aplicada: ${file}`);
  }
} finally {
  await pool.end();
}
