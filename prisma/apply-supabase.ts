import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";

async function main() {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DIRECT_URL or DATABASE_URL is required");
  const sql = readFileSync(path.join(process.cwd(), "supabase/migrations/20260826_auth_profiles_rls.sql"), "utf8");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query(sql);
  await client.end();
  console.log("Applied Supabase auth trigger and RLS policies");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
