/**
 * Ensure every product has a stock row (qty 0 if missing).
 * Run: npx tsx scripts/ensure-stock-rows.ts
 */
import "dotenv/config";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../server/db/schema-neon";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing");
  const sql = neon(url);
  const db = drizzle(sql, { schema });

  const products = await db.select().from(schema.products);
  const stockRows = await db.select().from(schema.stock);
  const existing = new Set(stockRows.map((s) => s.productId));

  let created = 0;
  for (const p of products) {
    if (existing.has(p.id)) continue;
    await db.insert(schema.stock).values({
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      productId: p.id,
      quantity: "0",
      reservedQuantity: "0",
      availableQuantity: "0",
      lowStockThreshold: 500,
      reorderPoint: 1000,
      reorderQuantity: 5000,
      updatedAt: new Date(),
    });
    created += 1;
  }

  console.log(`ensure-stock-rows: created ${created}, products ${products.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
