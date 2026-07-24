/**
 * Carcass lot management — receive whole/half/quarter animals,
 * allocate into pooled cut/form stock, record waste (offal/shrinkage).
 */

import { Router, RequestHandler } from "express";
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import type {
  ApiResponse,
  CarcassLot,
  CarcassAllocation,
  CreateCarcassLotRequest,
  AllocateCarcassRequest,
} from "../../shared/api";
import {
  db,
  carcassLots,
  carcassAllocations,
  products,
  generateId,
} from "../db/connection";
import { ensureStockRow, updateStockItem } from "./stock";
import { CARCASS_SPECIES } from "../../shared/carcassSpecies";

const router = Router();

const ALLOWED_SPECIES = new Set(CARCASS_SPECIES.map((s) => s.id));
const BLOCKED_SPECIES = new Set(["pork", "pig", "swine", "ham", "bacon"]);

function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  return parseFloat(value) || 0;
}

const createLotSchema = z.object({
  species: z.string().min(1),
  receivedForm: z.enum(["whole", "half", "quarter"]),
  hangingWeightG: z.number().positive(),
  purchaseCost: z.number().nonnegative(),
  supplierId: z.string().optional(),
  notes: z.string().optional(),
  performedBy: z.string().optional(),
  receivedAt: z.string().optional(),
});

const allocateLineSchema = z.object({
  allocationType: z.enum(["form", "cut", "waste"]),
  productId: z.string().optional(),
  wasteReason: z.enum(["offal", "shrinkage", "spoilage", "other"]).optional(),
  quantityG: z.number().positive(),
  quantityPieces: z.number().positive().optional(),
  notes: z.string().optional(),
});

const allocateSchema = z.object({
  lines: z.array(allocateLineSchema).min(1),
  performedBy: z.string().optional(),
  closeAfter: z.boolean().optional(),
});

function toApiAllocation(
  row: typeof carcassAllocations.$inferSelect,
  productName?: string
): CarcassAllocation {
  return {
    id: row.id,
    carcassLotId: row.carcassLotId,
    allocationType: row.allocationType,
    productId: row.productId || undefined,
    productName,
    wasteReason: row.wasteReason || undefined,
    quantityG: toNumber(row.quantityG),
    quantityPieces: row.quantityPieces != null ? toNumber(row.quantityPieces) : undefined,
    costAllocated: toNumber(row.costAllocated),
    notes: row.notes || undefined,
    performedBy: row.performedBy,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadAllocations(lotId: string): Promise<CarcassAllocation[]> {
  const rows = await db
    .select()
    .from(carcassAllocations)
    .where(eq(carcassAllocations.carcassLotId, lotId));
  const allProducts = await db.select().from(products);
  const nameMap = new Map(allProducts.map((p) => [p.id, p.name]));
  return rows.map((r) => toApiAllocation(r, r.productId ? nameMap.get(r.productId) : undefined));
}

function toApiLot(
  row: typeof carcassLots.$inferSelect,
  allocations?: CarcassAllocation[]
): CarcassLot {
  const hanging = toNumber(row.hangingWeightG);
  const allocs = allocations || [];
  const sellableG = allocs
    .filter((a) => a.allocationType === "form" || a.allocationType === "cut")
    .reduce((sum, a) => sum + a.quantityG, 0);
  const wasteG = allocs
    .filter((a) => a.allocationType === "waste")
    .reduce((sum, a) => sum + a.quantityG, 0);

  return {
    id: row.id,
    species: row.species,
    receivedForm: row.receivedForm,
    hangingWeightG: hanging,
    unallocatedWeightG: toNumber(row.unallocatedWeightG),
    purchaseCost: toNumber(row.purchaseCost),
    supplierId: row.supplierId || undefined,
    status: row.status,
    notes: row.notes || undefined,
    performedBy: row.performedBy,
    receivedAt: row.receivedAt.toISOString(),
    closedAt: row.closedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    allocations,
    yieldPercent: hanging > 0 ? Math.round((sellableG / hanging) * 10000) / 100 : 0,
    wastePercent: hanging > 0 ? Math.round((wasteG / hanging) * 10000) / 100 : 0,
  };
}

async function closeLotInternal(
  lot: typeof carcassLots.$inferSelect,
  performedBy: string
): Promise<{ success: boolean; error?: string }> {
  const remaining = toNumber(lot.unallocatedWeightG);
  if (remaining > 0.001) {
    const hanging = toNumber(lot.hangingWeightG);
    const costShare =
      hanging > 0 ? (remaining / hanging) * toNumber(lot.purchaseCost) : 0;

    await db.insert(carcassAllocations).values({
      id: generateId("calloc"),
      carcassLotId: lot.id,
      allocationType: "waste",
      productId: null,
      wasteReason: "shrinkage",
      quantityG: String(remaining),
      quantityPieces: null,
      costAllocated: String(Math.round(costShare * 100) / 100),
      notes: "Auto shrinkage on lot close",
      performedBy,
      createdAt: new Date(),
    });
  }

  await db
    .update(carcassLots)
    .set({
      unallocatedWeightG: "0",
      status: "closed",
      closedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(carcassLots.id, lot.id));

  return { success: true };
}

// GET /api/carcasses
const listLots: RequestHandler = async (req, res) => {
  try {
    const { status, species } = req.query;
    let rows = await db.select().from(carcassLots).orderBy(desc(carcassLots.receivedAt));

    if (status) {
      rows = rows.filter((r) => r.status === status);
    }
    if (species) {
      const s = String(species).toLowerCase();
      rows = rows.filter((r) => r.species.toLowerCase() === s);
    }

    const data: CarcassLot[] = [];
    for (const row of rows) {
      const allocations = await loadAllocations(row.id);
      data.push(toApiLot(row, allocations));
    }

    const response: ApiResponse<CarcassLot[]> = { success: true, data };
    res.json(response);
  } catch (error) {
    console.error("listLots error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Failed to list carcass lots",
    });
  }
};

// GET /api/carcasses/:id
const getLot: RequestHandler = async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(carcassLots)
      .where(eq(carcassLots.id, String(req.params.id)));
    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: "Carcass lot not found" });
    }
    const allocations = await loadAllocations(rows[0].id);
    res.json({ success: true, data: toApiLot(rows[0], allocations) });
  } catch (error) {
    console.error("getLot error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Failed to get carcass lot",
    });
  }
};

// POST /api/carcasses
const createLot: RequestHandler = async (req, res) => {
  try {
    const validation = createLotSchema.safeParse(req.body as CreateCarcassLotRequest);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        error: validation.error.errors.map((e) => e.message).join(", "),
      });
    }

    const data = validation.data;
    const speciesKey = data.species.toLowerCase().trim();
    if (BLOCKED_SPECIES.has(speciesKey) || speciesKey.includes("pork")) {
      return res.status(400).json({
        success: false,
        error: "Pork and related species are not allowed",
      });
    }
    if (!ALLOWED_SPECIES.has(speciesKey)) {
      return res.status(400).json({
        success: false,
        error: `Unsupported species. Allowed: ${[...ALLOWED_SPECIES].join(", ")}`,
      });
    }

    const id = generateId("carcass");
    const now = data.receivedAt ? new Date(data.receivedAt) : new Date();

    await db.insert(carcassLots).values({
      id,
      species: speciesKey,
      receivedForm: data.receivedForm,
      hangingWeightG: String(data.hangingWeightG),
      unallocatedWeightG: String(data.hangingWeightG),
      purchaseCost: String(data.purchaseCost),
      supplierId: data.supplierId || null,
      status: "active",
      notes: data.notes || null,
      performedBy: data.performedBy || "admin",
      receivedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    const rows = await db.select().from(carcassLots).where(eq(carcassLots.id, id));
    res.status(201).json({
      success: true,
      data: toApiLot(rows[0], []),
      message: "Carcass lot received",
    });
  } catch (error) {
    console.error("createLot error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Failed to receive carcass",
    });
  }
};

// POST /api/carcasses/:id/allocate
const allocateLot: RequestHandler = async (req, res) => {
  try {
    const lotRows = await db
      .select()
      .from(carcassLots)
      .where(eq(carcassLots.id, String(req.params.id)));
    if (lotRows.length === 0) {
      return res.status(404).json({ success: false, error: "Carcass lot not found" });
    }

    const lot = lotRows[0];
    if (lot.status === "closed") {
      return res.status(400).json({ success: false, error: "Carcass lot is already closed" });
    }

    const validation = allocateSchema.safeParse(req.body as AllocateCarcassRequest);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        error: validation.error.errors.map((e) => e.message).join(", "),
      });
    }

    const { lines, performedBy = "admin", closeAfter } = validation.data;
    const totalG = lines.reduce((sum, l) => sum + l.quantityG, 0);
    const unallocated = toNumber(lot.unallocatedWeightG);

    if (totalG > unallocated + 0.001) {
      return res.status(400).json({
        success: false,
        error: `Allocation ${totalG}g exceeds unallocated ${unallocated}g`,
      });
    }

    const hanging = toNumber(lot.hangingWeightG);
    const purchaseCost = toNumber(lot.purchaseCost);
    const allProducts = await db.select().from(products);
    const productMap = new Map(allProducts.map((p) => [p.id, p]));

    for (const line of lines) {
      if (line.allocationType === "waste") {
        if (!line.wasteReason) {
          return res.status(400).json({
            success: false,
            error: "wasteReason is required for waste allocations",
          });
        }
      } else if (!line.productId) {
        return res.status(400).json({
          success: false,
          error: "productId is required for form/cut allocations",
        });
      } else if (!productMap.has(line.productId)) {
        return res.status(400).json({
          success: false,
          error: `Product not found: ${line.productId}`,
        });
      }
    }

    for (const line of lines) {
      const costShare =
        hanging > 0
          ? Math.round((line.quantityG / hanging) * purchaseCost * 100) / 100
          : 0;

      await db.insert(carcassAllocations).values({
        id: generateId("calloc"),
        carcassLotId: lot.id,
        allocationType: line.allocationType,
        productId: line.productId || null,
        wasteReason: line.wasteReason || null,
        quantityG: String(line.quantityG),
        quantityPieces:
          line.quantityPieces != null ? String(line.quantityPieces) : null,
        costAllocated: String(costShare),
        notes: line.notes || null,
        performedBy,
        createdAt: new Date(),
      });

      if (line.allocationType === "form" && line.productId) {
        const pieces = line.quantityPieces ?? 1;
        await ensureStockRow(line.productId);
        const stockResult = await updateStockItem(
          line.productId,
          pieces,
          "in",
          `Allocated from carcass ${lot.id} (${line.quantityG}g)`,
          performedBy,
          "carcass",
          lot.id
        );
        if (!stockResult.success) {
          return res.status(400).json({
            success: false,
            error: stockResult.error || "Failed to update form stock",
          });
        }

        const unitCostPerPiece = pieces > 0 ? costShare / pieces : costShare;
        await db
          .update(products)
          .set({
            costPrice: String(Math.round(unitCostPerPiece * 100) / 100),
            updatedAt: new Date(),
          })
          .where(eq(products.id, line.productId));
      }

      if (line.allocationType === "cut" && line.productId) {
        await ensureStockRow(line.productId);
        const stockResult = await updateStockItem(
          line.productId,
          line.quantityG,
          "in",
          `Allocated from carcass ${lot.id}`,
          performedBy,
          "carcass",
          lot.id
        );
        if (!stockResult.success) {
          return res.status(400).json({
            success: false,
            error: stockResult.error || "Failed to update cut stock",
          });
        }

        // Cost per kg = (costShare / quantityG) * 1000
        const costPerKg =
          line.quantityG > 0
            ? Math.round((costShare / line.quantityG) * 1000 * 100) / 100
            : 0;
        await db
          .update(products)
          .set({
            costPrice: String(costPerKg),
            updatedAt: new Date(),
          })
          .where(eq(products.id, line.productId));
      }
    }

    const newUnallocated = Math.max(0, Math.round((unallocated - totalG) * 100) / 100);
    await db
      .update(carcassLots)
      .set({
        unallocatedWeightG: String(newUnallocated),
        updatedAt: new Date(),
      })
      .where(eq(carcassLots.id, lot.id));

    let updated = (
      await db.select().from(carcassLots).where(eq(carcassLots.id, lot.id))
    )[0];

    if (closeAfter || newUnallocated <= 0.001) {
      await closeLotInternal(updated, performedBy);
      updated = (
        await db.select().from(carcassLots).where(eq(carcassLots.id, lot.id))
      )[0];
    }

    const allocations = await loadAllocations(lot.id);
    res.json({
      success: true,
      data: toApiLot(updated, allocations),
      message: "Allocation applied",
    });
  } catch (error) {
    console.error("allocateLot error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Failed to allocate carcass",
    });
  }
};

// POST /api/carcasses/:id/close
const closeLot: RequestHandler = async (req, res) => {
  try {
    const lotRows = await db
      .select()
      .from(carcassLots)
      .where(eq(carcassLots.id, String(req.params.id)));
    if (lotRows.length === 0) {
      return res.status(404).json({ success: false, error: "Carcass lot not found" });
    }

    const lot = lotRows[0];
    if (lot.status === "closed") {
      return res.status(400).json({ success: false, error: "Carcass lot is already closed" });
    }

    const performedBy =
      (req.body as { performedBy?: string })?.performedBy ||
      (req.headers["x-user-id"] as string) ||
      "admin";

    await closeLotInternal(lot, performedBy);
    const updated = (
      await db.select().from(carcassLots).where(eq(carcassLots.id, lot.id))
    )[0];
    const allocations = await loadAllocations(lot.id);

    res.json({
      success: true,
      data: toApiLot(updated, allocations),
      message: "Carcass lot closed",
    });
  } catch (error) {
    console.error("closeLot error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Failed to close carcass lot",
    });
  }
};

router.get("/", listLots);
router.get("/:id", getLot);
router.post("/", createLot);
router.post("/:id/allocate", allocateLot);
router.post("/:id/close", closeLot);

export default router;
