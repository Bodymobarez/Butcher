/**
 * One-time helper: create password_reset_tokens if missing.
 * Run: npx tsx scripts/ensure-password-reset-table.ts
 */
import "dotenv/config";
import { neon } from "@neondatabase/serverless";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing");
  const sql = neon(url);
  await sql`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id VARCHAR(100) PRIMARY KEY,
      user_id VARCHAR(100) NOT NULL,
      token TEXT NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      used BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;
  console.log("password_reset_tokens ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
