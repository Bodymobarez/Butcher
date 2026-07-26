/**
 * Set DATABASE_URL on the linked Netlify site from local .env (never prints the secret).
 */
import "dotenv/config";
import { spawnSync } from "child_process";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing in local .env — cannot set Netlify env");
  process.exit(1);
}

const result = spawnSync(
  "npx",
  [
    "-y",
    "-p",
    "node@22.14.0",
    "node",
    "./node_modules/netlify-cli/bin/run.js",
    "env:set",
    "DATABASE_URL",
    url,
  ],
  { stdio: ["ignore", "pipe", "pipe"], shell: true, encoding: "utf8" }
);

const out = `${result.stdout || ""}\n${result.stderr || ""}`
  .replace(url, "[REDACTED]")
  .trim();
console.log(out || `exit ${result.status}`);
process.exit(result.status ?? 1);
