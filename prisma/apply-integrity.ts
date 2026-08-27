import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";

async function main() {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DIRECT_URL or DATABASE_URL is required");
  const sql = readFileSync(path.join(process.cwd(), "prisma/sql/postgres_integrity.sql"), "utf8");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query(sql);
  await client.end();
  console.log("Applied postgres integrity constraints");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
