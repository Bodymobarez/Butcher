/**
 * Create carcass_lots / carcass_allocations tables and enums if missing.
 * Run: npx tsx scripts/ensure-carcass-tables.ts
 */
import "dotenv/config";
import { neon } from "@neondatabase/serverless";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing");
  const sql = neon(url);

  await sql`DO $$ BEGIN
    CREATE TYPE carcass_form AS ENUM ('whole', 'half', 'quarter');
  EXCEPTION WHEN duplicate_object THEN null; END $$`;

  await sql`DO $$ BEGIN
    CREATE TYPE carcass_lot_status AS ENUM ('active', 'closed');
  EXCEPTION WHEN duplicate_object THEN null; END $$`;

  await sql`DO $$ BEGIN
    CREATE TYPE carcass_allocation_type AS ENUM ('form', 'cut', 'waste');
  EXCEPTION WHEN duplicate_object THEN null; END $$`;

  await sql`DO $$ BEGIN
    CREATE TYPE carcass_waste_reason AS ENUM ('offal', 'shrinkage', 'spoilage', 'other');
  EXCEPTION WHEN duplicate_object THEN null; END $$`;

  await sql`
    CREATE TABLE IF NOT EXISTS carcass_lots (
      id VARCHAR(100) PRIMARY KEY,
      species VARCHAR(50) NOT NULL,
      received_form carcass_form NOT NULL DEFAULT 'whole',
      hanging_weight_g DECIMAL(12, 2) NOT NULL,
      unallocated_weight_g DECIMAL(12, 2) NOT NULL,
      purchase_cost DECIMAL(12, 2) NOT NULL DEFAULT 0,
      supplier_id VARCHAR(100),
      status carcass_lot_status NOT NULL DEFAULT 'active',
      notes TEXT,
      performed_by VARCHAR(100) NOT NULL DEFAULT 'admin',
      received_at TIMESTAMP NOT NULL DEFAULT NOW(),
      closed_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS carcass_allocations (
      id VARCHAR(100) PRIMARY KEY,
      carcass_lot_id VARCHAR(100) NOT NULL,
      allocation_type carcass_allocation_type NOT NULL,
      product_id VARCHAR(100),
      waste_reason carcass_waste_reason,
      quantity_g DECIMAL(12, 2) NOT NULL,
      quantity_pieces DECIMAL(10, 2),
      cost_allocated DECIMAL(12, 2) NOT NULL DEFAULT 0,
      notes TEXT,
      performed_by VARCHAR(100) NOT NULL DEFAULT 'admin',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;

  console.log("carcass_lots / carcass_allocations ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
