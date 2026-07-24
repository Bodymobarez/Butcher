/**
 * Supplier Management Routes
 * Comprehensive supplier and purchase order management API (Neon/Drizzle)
 */

import { Router, RequestHandler } from "express";
import { eq, and, ne, desc, asc, like } from "drizzle-orm";
import type {
  Supplier,
  SupplierProduct,
  PurchaseOrder,
  PurchaseOrderItem,
  SupplierStats,
  CreateSupplierRequest,
  UpdateSupplierRequest,
  CreatePurchaseOrderRequest,
  SupplierStatus,
  PurchaseOrderStatus,
  SupplierContact,
  SupplierAddress,
} from "../../shared/api";
import {
  db,
  suppliers,
  supplierProducts,
  purchaseOrders,
  purchaseOrderItems,
  generateId,
} from "../db/connection";
import { ensureStockRow, updateStockItem } from "./stock";

const router = Router();

type DbSupplier = typeof suppliers.$inferSelect;
type DbSupplierProduct = typeof supplierProducts.$inferSelect;
type DbPurchaseOrder = typeof purchaseOrders.$inferSelect;
type DbPurchaseOrderItem = typeof purchaseOrderItems.$inferSelect;

function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function toIso(value: Date | string | null | undefined): string | undefined {
  if (value == null) return undefined;
  if (value instanceof Date) return value.toISOString();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString();
}

function toIsoRequired(value: Date | string | null | undefined): string {
  return toIso(value) ?? new Date().toISOString();
}

/** Normalize tax rate: DB may store fraction (0.05) or percentage (5). API uses percentage. */
function toApiTaxRate(value: string | number | null | undefined): number {
  const n = toNumber(value);
  if (n > 0 && n <= 1) return n * 100;
  return n;
}

function toApiSupplier(row: DbSupplier): Supplier {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    nameAr: row.nameAr ?? undefined,
    email: row.email,
    phone: row.phone,
    website: row.website ?? undefined,
    taxNumber: row.taxNumber ?? undefined,
    address: (row.address ?? {
      street: "",
      city: "",
      emirate: "",
      country: "UAE",
      postalCode: "",
    }) as SupplierAddress,
    contacts: (row.contacts ?? []) as SupplierContact[],
    paymentTerms: row.paymentTerms,
    currency: row.currency,
    creditLimit: toNumber(row.creditLimit),
    currentBalance: toNumber(row.currentBalance),
    categories: row.categories ?? [],
    rating: toNumber(row.rating),
    onTimeDeliveryRate: toNumber(row.onTimeDeliveryRate),
    qualityScore: toNumber(row.qualityScore),
    totalOrders: row.totalOrders ?? 0,
    totalSpent: toNumber(row.totalSpent),
    status: row.status,
    notes: row.notes ?? undefined,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
    lastOrderAt: toIso(row.lastOrderAt),
  };
}

function toApiSupplierProduct(row: DbSupplierProduct): SupplierProduct {
  return {
    id: row.id,
    supplierId: row.supplierId,
    productId: row.productId,
    productName: row.productName,
    supplierSku: row.supplierSku ?? "",
    unitCost: toNumber(row.unitCost),
    minimumOrderQuantity: row.minimumOrderQuantity ?? 1,
    leadTimeDays: row.leadTimeDays ?? 7,
    isPreferred: row.isPreferred ?? false,
    lastPurchasePrice: toNumber(row.lastPurchasePrice ?? row.unitCost),
    lastPurchaseDate: toIso(row.lastPurchaseDate),
    notes: row.notes ?? undefined,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  };
}

function toApiPurchaseOrderItem(row: DbPurchaseOrderItem): PurchaseOrderItem {
  return {
    id: row.id,
    productId: row.productId,
    productName: row.productName,
    supplierSku: row.supplierSku ?? undefined,
    quantity: toNumber(row.quantity),
    unitCost: toNumber(row.unitCost),
    totalCost: toNumber(row.totalCost),
    receivedQuantity: toNumber(row.receivedQuantity),
    notes: row.notes ?? undefined,
  };
}

async function toApiPurchaseOrder(row: DbPurchaseOrder): Promise<PurchaseOrder> {
  const items = await db
    .select()
    .from(purchaseOrderItems)
    .where(eq(purchaseOrderItems.purchaseOrderId, row.id));

  const statusHistory = (row.statusHistory ?? []).map((entry: any) => ({
    status: entry.status as PurchaseOrderStatus,
    changedBy: entry.changedBy as string,
    changedAt:
      typeof entry.changedAt === "string"
        ? entry.changedAt
        : toIsoRequired(entry.changedAt),
    notes: entry.notes as string | undefined,
  }));

  return {
    id: row.id,
    orderNumber: row.orderNumber,
    supplierId: row.supplierId,
    supplierName: row.supplierName,
    items: items.map(toApiPurchaseOrderItem),
    subtotal: toNumber(row.subtotal),
    taxAmount: toNumber(row.taxAmount),
    taxRate: toApiTaxRate(row.taxRate),
    shippingCost: toNumber(row.shippingCost),
    discount: toNumber(row.discount),
    total: toNumber(row.total),
    status: row.status,
    paymentStatus: (row.paymentStatus as PurchaseOrder["paymentStatus"]) || "pending",
    orderDate: toIsoRequired(row.orderDate),
    expectedDeliveryDate: toIsoRequired(row.expectedDeliveryDate),
    actualDeliveryDate: toIso(row.actualDeliveryDate),
    deliveryAddress: row.deliveryAddress,
    deliveryNotes: row.deliveryNotes ?? undefined,
    trackingNumber: row.trackingNumber ?? undefined,
    createdBy: row.createdBy,
    approvedBy: row.approvedBy ?? undefined,
    approvedAt: toIso(row.approvedAt),
    internalNotes: row.internalNotes ?? undefined,
    supplierNotes: row.supplierNotes ?? undefined,
    statusHistory,
    createdAt: toIsoRequired(row.createdAt),
    updatedAt: toIsoRequired(row.updatedAt),
  };
}

async function generateSupplierCode(): Promise<string> {
  const rows = await db
    .select({ code: suppliers.code })
    .from(suppliers)
    .orderBy(desc(suppliers.code));

  let maxNum = 0;
  for (const row of rows) {
    const match = row.code?.match(/SUP-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `SUP-${String(maxNum + 1).padStart(3, "0")}`;
}

async function generatePurchaseOrderNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `PO-${year}-`;
  const rows = await db
    .select({ orderNumber: purchaseOrders.orderNumber })
    .from(purchaseOrders)
    .where(like(purchaseOrders.orderNumber, `${prefix}%`));

  let maxNum = 0;
  for (const row of rows) {
    const parts = row.orderNumber.split("-");
    const n = parseInt(parts[2] ?? "0", 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }
  return `${prefix}${String(maxNum + 1).padStart(4, "0")}`;
}

// =====================================================
// SUPPLIER ROUTES
// =====================================================

const getAllSuppliers: RequestHandler = async (req, res) => {
  try {
    const { status, category, search } = req.query;

    let rows = await db.select().from(suppliers).orderBy(asc(suppliers.name));

    if (status && status !== "all") {
      rows = rows.filter((s) => s.status === status);
    }

    if (category && category !== "all") {
      const cat = category as string;
      rows = rows.filter((s) => (s.categories ?? []).includes(cat));
    }

    if (search) {
      const query = (search as string).toLowerCase();
      rows = rows.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.code.toLowerCase().includes(query) ||
          s.email.toLowerCase().includes(query) ||
          s.phone.includes(query)
      );
    }

    res.json({ success: true, data: rows.map(toApiSupplier) });
  } catch (error) {
    console.error("getAllSuppliers error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch suppliers" });
  }
};

const getSupplierStats: RequestHandler = async (_req, res) => {
  try {
    const allSuppliers = await db.select().from(suppliers);
    const allOrders = await db.select().from(purchaseOrders);
    const allProducts = await db.select().from(supplierProducts);

    const stats: SupplierStats = {
      totalSuppliers: allSuppliers.length,
      activeSuppliers: allSuppliers.filter((s) => s.status === "active").length,
      pendingSuppliers: allSuppliers.filter((s) => s.status === "pending").length,
      totalPurchaseOrders: allOrders.length,
      pendingOrders: allOrders.filter(
        (po) => po.status === "pending" || po.status === "ordered"
      ).length,
      totalSpent: allSuppliers.reduce((sum, s) => sum + toNumber(s.totalSpent), 0),
      averageLeadTime:
        allProducts.length > 0
          ? allProducts.reduce((sum, sp) => sum + (sp.leadTimeDays ?? 0), 0) /
            allProducts.length
          : 0,
      topCategories: ["beef", "lamb", "chicken", "sheep"]
        .map((cat) => ({
          category: cat,
          count: allSuppliers.filter((s) => (s.categories ?? []).includes(cat)).length,
        }))
        .filter((c) => c.count > 0)
        .sort((a, b) => b.count - a.count),
    };

    res.json({ success: true, data: stats });
  } catch (error) {
    console.error("getSupplierStats error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch supplier stats" });
  }
};

const getSupplierById: RequestHandler = async (req, res) => {
  try {
    const result = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, String(req.params.id)))
      .limit(1);

    if (result.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    res.json({ success: true, data: toApiSupplier(result[0]) });
  } catch (error) {
    console.error("getSupplierById error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch supplier" });
  }
};

const createSupplier: RequestHandler = async (req, res) => {
  try {
    const data: CreateSupplierRequest & { code?: string } = req.body;
    const now = new Date();
    const id = generateId("sup");
    const code = data.code?.trim() || (await generateSupplierCode());

    const contacts: SupplierContact[] = (data.contacts ?? []).map((c) => ({
      id: generateId("contact"),
      name: c.name,
      position: c.position,
      email: c.email,
      phone: c.phone,
      isPrimary: !!c.isPrimary,
    }));

    const [inserted] = await db
      .insert(suppliers)
      .values({
        id,
        code,
        name: data.name,
        nameAr: data.nameAr ?? null,
        email: data.email,
        phone: data.phone,
        website: data.website ?? null,
        taxNumber: data.taxNumber ?? null,
        address: data.address,
        contacts,
        paymentTerms: data.paymentTerms ?? "net_30",
        currency: data.currency ?? "AED",
        creditLimit: String(data.creditLimit ?? 0),
        currentBalance: "0",
        categories: data.categories ?? [],
        rating: "0",
        onTimeDeliveryRate: "0",
        qualityScore: "0",
        totalOrders: 0,
        totalSpent: "0",
        status: "pending",
        notes: data.notes ?? null,
        createdAt: now,
        updatedAt: now,
        lastOrderAt: null,
      })
      .returning();

    res.status(201).json({ success: true, data: toApiSupplier(inserted) });
  } catch (error) {
    console.error("createSupplier error:", error);
    res.status(500).json({ success: false, error: "Failed to create supplier" });
  }
};

const updateSupplier: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    const data: UpdateSupplierRequest = req.body;
    const current = existing[0];
    const now = new Date();

    const address = data.address
      ? { ...(current.address as SupplierAddress), ...data.address }
      : current.address;

    const [updated] = await db
      .update(suppliers)
      .set({
        name: data.name ?? current.name,
        nameAr: data.nameAr !== undefined ? data.nameAr ?? null : current.nameAr,
        email: data.email ?? current.email,
        phone: data.phone ?? current.phone,
        website: data.website !== undefined ? data.website ?? null : current.website,
        taxNumber:
          data.taxNumber !== undefined ? data.taxNumber ?? null : current.taxNumber,
        address,
        paymentTerms: data.paymentTerms ?? current.paymentTerms,
        currency: data.currency ?? current.currency,
        creditLimit:
          data.creditLimit !== undefined
            ? String(data.creditLimit)
            : current.creditLimit,
        categories: data.categories ?? current.categories,
        status: data.status ?? current.status,
        notes: data.notes !== undefined ? data.notes ?? null : current.notes,
        updatedAt: now,
      })
      .where(eq(suppliers.id, String(req.params.id)))
      .returning();

    res.json({ success: true, data: toApiSupplier(updated) });
  } catch (error) {
    console.error("updateSupplier error:", error);
    res.status(500).json({ success: false, error: "Failed to update supplier" });
  }
};

const deleteSupplier: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    const pendingOrders = await db
      .select({ id: purchaseOrders.id })
      .from(purchaseOrders)
      .where(
        and(
          eq(purchaseOrders.supplierId, String(req.params.id)),
          ne(purchaseOrders.status, "received"),
          ne(purchaseOrders.status, "cancelled")
        )
      )
      .limit(1);

    if (pendingOrders.length > 0) {
      return res.status(400).json({
        success: false,
        error: "Cannot delete supplier with pending purchase orders",
      });
    }

    await db
      .delete(supplierProducts)
      .where(eq(supplierProducts.supplierId, String(req.params.id)));
    await db.delete(suppliers).where(eq(suppliers.id, String(req.params.id)));

    res.json({ success: true, data: null });
  } catch (error) {
    console.error("deleteSupplier error:", error);
    res.status(500).json({ success: false, error: "Failed to delete supplier" });
  }
};

const updateSupplierStatus: RequestHandler = async (req, res) => {
  try {
    const { status } = req.body as { status: SupplierStatus };
    const existing = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    const [updated] = await db
      .update(suppliers)
      .set({ status, updatedAt: new Date() })
      .where(eq(suppliers.id, String(req.params.id)))
      .returning();

    res.json({ success: true, data: toApiSupplier(updated) });
  } catch (error) {
    console.error("updateSupplierStatus error:", error);
    res.status(500).json({ success: false, error: "Failed to update supplier status" });
  }
};

// =====================================================
// CONTACT ROUTES
// =====================================================

const addSupplierContact: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    const contact: SupplierContact = {
      id: generateId("contact"),
      name: req.body.name,
      position: req.body.position,
      email: req.body.email,
      phone: req.body.phone,
      isPrimary: !!req.body.isPrimary,
    };

    const contacts = [...((existing[0].contacts ?? []) as SupplierContact[]), contact];

    await db
      .update(suppliers)
      .set({ contacts, updatedAt: new Date() })
      .where(eq(suppliers.id, String(req.params.id)));

    res.status(201).json({ success: true, data: contact });
  } catch (error) {
    console.error("addSupplierContact error:", error);
    res.status(500).json({ success: false, error: "Failed to add contact" });
  }
};

const removeSupplierContact: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    const contacts = (existing[0].contacts ?? []) as SupplierContact[];
    const contactIndex = contacts.findIndex((c) => c.id === String(req.params.contactId));

    if (contactIndex === -1) {
      return res.status(404).json({ success: false, error: "Contact not found" });
    }

    contacts.splice(contactIndex, 1);

    await db
      .update(suppliers)
      .set({ contacts, updatedAt: new Date() })
      .where(eq(suppliers.id, String(req.params.id)));

    res.json({ success: true, data: null });
  } catch (error) {
    console.error("removeSupplierContact error:", error);
    res.status(500).json({ success: false, error: "Failed to remove contact" });
  }
};

// =====================================================
// SUPPLIER PRODUCTS ROUTES
// =====================================================

const getSupplierProducts: RequestHandler = async (req, res) => {
  try {
    const products = await db
      .select()
      .from(supplierProducts)
      .where(eq(supplierProducts.supplierId, String(req.params.id)));

    res.json({ success: true, data: products.map(toApiSupplierProduct) });
  } catch (error) {
    console.error("getSupplierProducts error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch supplier products" });
  }
};

const addSupplierProduct: RequestHandler = async (req, res) => {
  try {
    const supplierId = String(req.params.id);
    const supplier = await db
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(eq(suppliers.id, supplierId))
      .limit(1);

    if (supplier.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    const data = req.body;
    const now = new Date();
    const id = generateId("sp");

    const [inserted] = await db
      .insert(supplierProducts)
      .values({
        id,
        supplierId,
        productId: data.productId,
        productName: data.productName,
        supplierSku: data.supplierSku || "",
        unitCost: String(data.unitCost),
        minimumOrderQuantity: data.minimumOrderQuantity ?? 1000,
        leadTimeDays: data.leadTimeDays ?? 3,
        isPreferred: data.isPreferred ?? false,
        lastPurchasePrice: String(data.unitCost),
        lastPurchaseDate: null,
        notes: data.notes ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    res.status(201).json({ success: true, data: toApiSupplierProduct(inserted) });
  } catch (error) {
    console.error("addSupplierProduct error:", error);
    res.status(500).json({ success: false, error: "Failed to add supplier product" });
  }
};

const removeSupplierProduct: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(supplierProducts)
      .where(eq(supplierProducts.id, String(req.params.productId)))
      .limit(1);

    if (existing.length === 0) {
      return res
        .status(404)
        .json({ success: false, error: "Supplier product not found" });
    }

    await db
      .delete(supplierProducts)
      .where(eq(supplierProducts.id, String(req.params.productId)));

    res.json({ success: true, data: null });
  } catch (error) {
    console.error("removeSupplierProduct error:", error);
    res.status(500).json({ success: false, error: "Failed to remove supplier product" });
  }
};

// =====================================================
// PURCHASE ORDER ROUTES
// =====================================================

const getAllPurchaseOrders: RequestHandler = async (req, res) => {
  try {
    const { status, supplierId, startDate, endDate } = req.query;

    let rows = await db
      .select()
      .from(purchaseOrders)
      .orderBy(desc(purchaseOrders.orderDate));

    if (status && status !== "all") {
      rows = rows.filter((po) => po.status === status);
    }

    if (supplierId) {
      rows = rows.filter((po) => po.supplierId === supplierId);
    }

    if (startDate) {
      const start = new Date(startDate as string);
      rows = rows.filter((po) => new Date(po.orderDate) >= start);
    }

    if (endDate) {
      const end = new Date(endDate as string);
      rows = rows.filter((po) => new Date(po.orderDate) <= end);
    }

    const data = await Promise.all(rows.map((row) => toApiPurchaseOrder(row)));
    res.json({ success: true, data });
  } catch (error) {
    console.error("getAllPurchaseOrders error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch purchase orders" });
  }
};

const getPurchaseOrderById: RequestHandler = async (req, res) => {
  try {
    const result = await db
      .select()
      .from(purchaseOrders)
      .where(eq(purchaseOrders.id, String(req.params.id)))
      .limit(1);

    if (result.length === 0) {
      return res.status(404).json({ success: false, error: "Purchase order not found" });
    }

    res.json({ success: true, data: await toApiPurchaseOrder(result[0]) });
  } catch (error) {
    console.error("getPurchaseOrderById error:", error);
    res.status(500).json({ success: false, error: "Failed to fetch purchase order" });
  }
};

const createPurchaseOrder: RequestHandler = async (req, res) => {
  try {
    const data: CreatePurchaseOrderRequest = req.body;

    const supplierRows = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, data.supplierId))
      .limit(1);

    if (supplierRows.length === 0) {
      return res.status(404).json({ success: false, error: "Supplier not found" });
    }

    const supplier = supplierRows[0];
    const now = new Date();
    const orderId = generateId("po");
    const orderNumber = await generatePurchaseOrderNumber();

    const catalog = await db
      .select()
      .from(supplierProducts)
      .where(eq(supplierProducts.supplierId, data.supplierId));

    const itemRows = data.items.map((item) => {
      const sp = catalog.find((p) => p.productId === item.productId);
      const totalCost = (item.quantity / 1000) * item.unitCost;
      return {
        id: generateId("poi"),
        purchaseOrderId: orderId,
        productId: item.productId,
        productName: sp?.productName || item.productId,
        supplierSku: sp?.supplierSku ?? null,
        quantity: String(item.quantity),
        unitCost: String(item.unitCost),
        totalCost: String(totalCost),
        receivedQuantity: "0",
        notes: item.notes ?? null,
      };
    });

    const subtotal = itemRows.reduce((sum, item) => sum + toNumber(item.totalCost), 0);
    const taxRate = 5;
    const taxAmount = subtotal * (taxRate / 100);
    const shippingCost = data.shippingCost || 0;
    const discount = data.discount || 0;
    const total = subtotal + taxAmount + shippingCost - discount;

    const statusHistory = [
      { status: "draft" as PurchaseOrderStatus, changedBy: "admin", changedAt: now.toISOString() },
    ];

    const [inserted] = await db
      .insert(purchaseOrders)
      .values({
        id: orderId,
        orderNumber,
        supplierId: data.supplierId,
        supplierName: supplier.name,
        subtotal: String(subtotal),
        taxAmount: String(taxAmount),
        taxRate: String(taxRate),
        shippingCost: String(shippingCost),
        discount: String(discount),
        total: String(total),
        status: "draft",
        paymentStatus: "pending",
        orderDate: now,
        expectedDeliveryDate: new Date(data.expectedDeliveryDate),
        actualDeliveryDate: null,
        deliveryAddress: data.deliveryAddress,
        deliveryNotes: data.deliveryNotes ?? null,
        trackingNumber: null,
        createdBy: "admin",
        approvedBy: null,
        approvedAt: null,
        internalNotes: data.internalNotes ?? null,
        supplierNotes: data.supplierNotes ?? null,
        statusHistory,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (itemRows.length > 0) {
      await db.insert(purchaseOrderItems).values(itemRows);
    }

    res.status(201).json({ success: true, data: await toApiPurchaseOrder(inserted) });
  } catch (error) {
    console.error("createPurchaseOrder error:", error);
    res.status(500).json({ success: false, error: "Failed to create purchase order" });
  }
};

async function bumpSupplierStatsOnReceive(
  supplierId: string,
  orderTotal: number
): Promise<void> {
  const rows = await db
    .select()
    .from(suppliers)
    .where(eq(suppliers.id, supplierId))
    .limit(1);

  if (rows.length === 0) return;

  const s = rows[0];
  await db
    .update(suppliers)
    .set({
      totalOrders: (s.totalOrders ?? 0) + 1,
      totalSpent: String(toNumber(s.totalSpent) + orderTotal),
      lastOrderAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(suppliers.id, supplierId));
}

const updatePurchaseOrderStatus: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(purchaseOrders)
      .where(eq(purchaseOrders.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Purchase order not found" });
    }

    const { status, notes } = req.body as {
      status: PurchaseOrderStatus;
      notes?: string;
    };
    const order = existing[0];
    const now = new Date();

    if (status === "received" && order.status !== "received") {
      await bumpSupplierStatsOnReceive(order.supplierId, toNumber(order.total));
    }

    const statusHistory = [
      ...((order.statusHistory ?? []) as any[]),
      {
        status,
        changedBy: "admin",
        changedAt: now.toISOString(),
        notes,
      },
    ];

    const [updated] = await db
      .update(purchaseOrders)
      .set({
        status,
        actualDeliveryDate:
          status === "received" ? now : order.actualDeliveryDate,
        approvedBy: status === "approved" ? "admin" : order.approvedBy,
        approvedAt: status === "approved" ? now : order.approvedAt,
        statusHistory,
        updatedAt: now,
      })
      .where(eq(purchaseOrders.id, String(req.params.id)))
      .returning();

    res.json({ success: true, data: await toApiPurchaseOrder(updated) });
  } catch (error) {
    console.error("updatePurchaseOrderStatus error:", error);
    res
      .status(500)
      .json({ success: false, error: "Failed to update purchase order status" });
  }
};

const receivePurchaseOrderItems: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(purchaseOrders)
      .where(eq(purchaseOrders.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Purchase order not found" });
    }

    const { items } = req.body as {
      items: { itemId: string; receivedQuantity: number }[];
    };
    const order = existing[0];
    const now = new Date();

    const dbItems = await db
      .select()
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, order.id));

    for (const item of dbItems) {
      const received = items.find((i) => i.itemId === item.id);
      if (received && received.receivedQuantity > 0) {
        const newQty =
          toNumber(item.receivedQuantity) + toNumber(received.receivedQuantity);
        await db
          .update(purchaseOrderItems)
          .set({ receivedQuantity: String(newQty) })
          .where(eq(purchaseOrderItems.id, item.id));

        // PO quantities are grams for weight products — update stock server-side
        if (item.productId) {
          await ensureStockRow(item.productId);
          const stockResult = await updateStockItem(
            item.productId,
            toNumber(received.receivedQuantity),
            "in",
            `Received from PO ${order.orderNumber}`,
            "admin",
            "manual",
            order.id
          );
          if (!stockResult.success) {
            console.error(
              `[PO Receive] Stock update failed for ${item.productId}:`,
              stockResult.error
            );
          }
        }
      }
    }

    const updatedItems = await db
      .select()
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, order.id));

    const allReceived = updatedItems.every(
      (item) => toNumber(item.receivedQuantity) >= toNumber(item.quantity)
    );
    const anyReceived = updatedItems.some(
      (item) => toNumber(item.receivedQuantity) > 0
    );
    const newStatus: PurchaseOrderStatus = allReceived
      ? "received"
      : anyReceived
        ? "partially_received"
        : order.status;

    let statusHistory = (order.statusHistory ?? []) as any[];
    if (newStatus !== order.status) {
      statusHistory = [
        ...statusHistory,
        {
          status: newStatus,
          changedBy: "admin",
          changedAt: now.toISOString(),
        },
      ];
    }

    if (allReceived && order.status !== "received") {
      await bumpSupplierStatsOnReceive(order.supplierId, toNumber(order.total));
    }

    const [updated] = await db
      .update(purchaseOrders)
      .set({
        status: newStatus,
        actualDeliveryDate: allReceived ? now : order.actualDeliveryDate,
        statusHistory,
        updatedAt: now,
      })
      .where(eq(purchaseOrders.id, String(req.params.id)))
      .returning();

    res.json({ success: true, data: await toApiPurchaseOrder(updated) });
  } catch (error) {
    console.error("receivePurchaseOrderItems error:", error);
    res
      .status(500)
      .json({ success: false, error: "Failed to receive purchase order items" });
  }
};

const deletePurchaseOrder: RequestHandler = async (req, res) => {
  try {
    const existing = await db
      .select()
      .from(purchaseOrders)
      .where(eq(purchaseOrders.id, String(req.params.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: "Purchase order not found" });
    }

    const order = existing[0];
    if (["received", "partially_received"].includes(order.status)) {
      return res.status(400).json({
        success: false,
        error: "Cannot delete received or partially received orders",
      });
    }

    const now = new Date();
    const statusHistory = [
      ...((order.statusHistory ?? []) as any[]),
      {
        status: "cancelled" as PurchaseOrderStatus,
        changedBy: "admin",
        changedAt: now.toISOString(),
      },
    ];

    const [updated] = await db
      .update(purchaseOrders)
      .set({
        status: "cancelled",
        statusHistory,
        updatedAt: now,
      })
      .where(eq(purchaseOrders.id, String(req.params.id)))
      .returning();

    res.json({ success: true, data: await toApiPurchaseOrder(updated) });
  } catch (error) {
    console.error("deletePurchaseOrder error:", error);
    res.status(500).json({ success: false, error: "Failed to cancel purchase order" });
  }
};

// =====================================================
// REGISTER ROUTES
// Static / multi-segment paths before parameterized :id
// =====================================================

router.get("/", getAllSuppliers);
router.get("/stats", getSupplierStats);

// Purchase Orders (before /:id so "purchase-orders" is not treated as an id)
router.get("/purchase-orders/list", getAllPurchaseOrders);
router.get("/purchase-orders/:id", getPurchaseOrderById);
router.post("/purchase-orders", createPurchaseOrder);
router.patch("/purchase-orders/:id/status", updatePurchaseOrderStatus);
router.put("/purchase-orders/:id/receive", receivePurchaseOrderItems);
router.delete("/purchase-orders/:id", deletePurchaseOrder);

// Supplier Products delete (before /:id)
router.delete("/products/:productId", removeSupplierProduct);

// Suppliers by id
router.get("/:id", getSupplierById);
router.post("/", createSupplier);
router.put("/:id", updateSupplier);
router.delete("/:id", deleteSupplier);
router.patch("/:id/status", updateSupplierStatus);

// Supplier Contacts
router.post("/:id/contacts", addSupplierContact);
router.delete("/:id/contacts/:contactId", removeSupplierContact);

// Supplier Products
router.get("/:id/products", getSupplierProducts);
router.post("/:id/products", addSupplierProduct);

export default router;
