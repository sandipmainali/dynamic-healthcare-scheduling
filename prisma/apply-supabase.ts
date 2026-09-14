import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";

async function main() {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DIRECT_URL or DATABASE_URL is required");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const migrationDir = path.join(process.cwd(), "supabase/migrations");
  const migrations = readdirSync(migrationDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const migration of migrations) {
    await client.query(readFileSync(path.join(migrationDir, migration), "utf8"));
    console.log(`Applied ${migration}`);
  }
  await client.end();
  console.log("Applied Supabase migrations");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
