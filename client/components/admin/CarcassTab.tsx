/**
 * Carcass inventory — receive whole/half/quarter animals and allocate into pooled stock
 */

import React, { useEffect, useMemo, useState } from "react";
import { Beef, Plus, RefreshCw, Scissors, X } from "lucide-react";
import { carcassesApi, productsApi, suppliersApi } from "@/lib/api";
import type {
  CarcassAllocateLine,
  CarcassForm,
  CarcassLot,
  CarcassWasteReason,
  Product,
  Supplier,
} from "@shared/api";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import {
  CARCASS_SPECIES,
  getCarcassSpeciesLabel,
  productMatchesSpecies,
} from "@shared/carcassSpecies";

const FORMS: CarcassForm[] = ["whole", "half", "quarter"];
const WASTE_REASONS: CarcassWasteReason[] = ["offal", "shrinkage", "spoilage", "other"];

function gToKg(g: number): string {
  return (g / 1000).toFixed(3);
}

type AllocDraft = {
  allocationType: "form" | "cut" | "waste";
  productId: string;
  wasteReason: CarcassWasteReason;
  quantityKg: string;
  quantityPieces: string;
  notes: string;
};

const emptyLine = (): AllocDraft => ({
  allocationType: "cut",
  productId: "",
  wasteReason: "offal",
  quantityKg: "",
  quantityPieces: "1",
  notes: "",
});

export function CarcassTab() {
  const { language } = useLanguage();
  const isRTL = language === "ar";

  const t = {
    title: isRTL ? "الذبائح" : "Carcasses",
    subtitle: isRTL
      ? "استلام حيوان كامل/نصف/ربع ثم توزيعه على المخزون"
      : "Receive whole/half/quarter animals, then allocate into pooled stock",
    refresh: isRTL ? "تحديث" : "Refresh",
    receive: isRTL ? "استلام ذبيحة" : "Receive Animal",
    active: isRTL ? "نشطة" : "Active",
    closed: isRTL ? "مغلقة" : "Closed",
    all: isRTL ? "الكل" : "All",
    species: isRTL ? "النوع" : "Species",
    form: isRTL ? "الشكل" : "Form",
    hanging: isRTL ? "الوزن المعلق" : "Hanging wt",
    remaining: isRTL ? "المتبقي" : "Remaining",
    cost: isRTL ? "التكلفة" : "Cost",
    yield: isRTL ? "المردود" : "Yield",
    waste: isRTL ? "الهدر" : "Waste",
    allocate: isRTL ? "توزيع" : "Allocate",
    close: isRTL ? "إغلاق" : "Close",
    noLots: isRTL ? "لا توجد ذبائح" : "No carcass lots yet",
    cancel: isRTL ? "إلغاء" : "Cancel",
    save: isRTL ? "حفظ" : "Save",
    weightKg: isRTL ? "الوزن (كجم)" : "Weight (kg)",
    purchaseCost: isRTL ? "تكلفة الشراء (د.إ)" : "Purchase cost (AED)",
    supplier: isRTL ? "المورد" : "Supplier",
    notes: isRTL ? "ملاحظات" : "Notes",
    addLine: isRTL ? "سطر" : "Add line",
    type: isRTL ? "النوع" : "Type",
    product: isRTL ? "المنتج" : "Product",
    reason: isRTL ? "السبب" : "Reason",
    pieces: isRTL ? "قطع" : "Pieces",
    closeAfter: isRTL ? "إغلاق بعد التوزيع (هدر تلقائي للمتبقي)" : "Close after allocate (auto-shrink remainder)",
    apply: isRTL ? "تطبيق التوزيع" : "Apply allocation",
  };

  const [lots, setLots] = useState<CarcassLot[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "closed">("active");
  const [showReceive, setShowReceive] = useState(false);
  const [allocateLot, setAllocateLot] = useState<CarcassLot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [receiveForm, setReceiveForm] = useState({
    species: "goat",
    receivedForm: "whole" as CarcassForm,
    weightKg: "",
    purchaseCost: "",
    supplierId: "",
    notes: "",
  });

  const [lines, setLines] = useState<AllocDraft[]>([emptyLine()]);
  const [closeAfter, setCloseAfter] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params =
        statusFilter === "all" ? undefined : { status: statusFilter };
      const [lotsRes, productsRes, suppliersRes] = await Promise.all([
        carcassesApi.getAll(params),
        productsApi.getAll(),
        suppliersApi.getAll(),
      ]);
      if (lotsRes.success && lotsRes.data) setLots(lotsRes.data);
      if (productsRes.success && productsRes.data) setProducts(productsRes.data);
      if (suppliersRes.success && suppliersRes.data) setSuppliers(suppliersRes.data);
    } catch (err) {
      console.error(err);
      setError(isRTL ? "فشل تحميل البيانات" : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const formProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.inventoryRole === "form" ||
          p.unit === "piece" ||
          (p.tags || []).includes("inventory:form")
      ),
    [products]
  );

  const cutProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.inventoryRole === "cut" ||
          p.inventoryRole === "byproduct" ||
          ((p.unit === "kg" || p.unit === "gram") &&
            p.inventoryRole !== "form")
      ),
    [products]
  );

  const productsForSpecies = (list: Product[], species: string) =>
    list.filter((p) => productMatchesSpecies(p, species));

  const speciesLabel = (id: string) => getCarcassSpeciesLabel(id, isRTL ? "ar" : "en");

  const handleReceive = async () => {
    const kg = parseFloat(receiveForm.weightKg);
    const cost = parseFloat(receiveForm.purchaseCost);
    if (!Number.isFinite(kg) || kg <= 0) {
      setError(isRTL ? "أدخل وزناً صالحاً" : "Enter a valid weight");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await carcassesApi.receive({
      species: receiveForm.species,
      receivedForm: receiveForm.receivedForm,
      hangingWeightG: Math.round(kg * 1000 * 100) / 100,
      purchaseCost: Number.isFinite(cost) ? cost : 0,
      supplierId: receiveForm.supplierId || undefined,
      notes: receiveForm.notes || undefined,
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || "Failed to receive");
      return;
    }
    setShowReceive(false);
    setReceiveForm({
      species: "goat",
      receivedForm: "whole",
      weightKg: "",
      purchaseCost: "",
      supplierId: "",
      notes: "",
    });
    await fetchData();
  };

  const openAllocate = (lot: CarcassLot) => {
    setAllocateLot(lot);
    setLines([emptyLine()]);
    setCloseAfter(false);
    setError(null);
  };

  const draftTotalG = lines.reduce((sum, l) => {
    const kg = parseFloat(l.quantityKg);
    return sum + (Number.isFinite(kg) ? kg * 1000 : 0);
  }, 0);

  const handleAllocate = async () => {
    if (!allocateLot) return;
    const payloadLines: CarcassAllocateLine[] = [];
    for (const line of lines) {
      const kg = parseFloat(line.quantityKg);
      if (!Number.isFinite(kg) || kg <= 0) {
        setError(isRTL ? "كل سطر يحتاج وزناً صالحاً" : "Each line needs a valid weight");
        return;
      }
      const quantityG = Math.round(kg * 1000 * 100) / 100;
      if (line.allocationType === "waste") {
        payloadLines.push({
          allocationType: "waste",
          wasteReason: line.wasteReason,
          quantityG,
          notes: line.notes || undefined,
        });
      } else {
        if (!line.productId) {
          setError(isRTL ? "اختر منتجاً لكل سطر" : "Select a product for each line");
          return;
        }
        payloadLines.push({
          allocationType: line.allocationType,
          productId: line.productId,
          quantityG,
          quantityPieces:
            line.allocationType === "form"
              ? parseFloat(line.quantityPieces) || 1
              : undefined,
          notes: line.notes || undefined,
        });
      }
    }

    setSaving(true);
    setError(null);
    const res = await carcassesApi.allocate(allocateLot.id, {
      lines: payloadLines,
      closeAfter,
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || "Allocation failed");
      return;
    }
    setAllocateLot(null);
    await fetchData();
  };

  const handleClose = async (lot: CarcassLot) => {
    if (
      !window.confirm(
        isRTL
          ? "إغلاق الذبيحة وتسجيل المتبقي كهدر؟"
          : "Close this lot and record remaining weight as shrinkage waste?"
      )
    ) {
      return;
    }
    const res = await carcassesApi.close(lot.id);
    if (!res.success) {
      setError(res.error || "Close failed");
      return;
    }
    await fetchData();
  };

  return (
    <div className="space-y-4" dir={isRTL ? "rtl" : "ltr"}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h4 className="font-semibold text-slate-900 flex items-center gap-2">
            <Beef className="w-5 h-5 text-red-700" />
            {t.title}
          </h4>
          <p className="text-sm text-slate-500">{t.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-sm"
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            {t.refresh}
          </button>
          <button
            onClick={() => {
              setShowReceive(true);
              setError(null);
            }}
            className="flex items-center gap-2 px-3 py-2 bg-red-700 text-white rounded-lg hover:bg-red-800 text-sm"
          >
            <Plus className="w-4 h-4" />
            {t.receive}
          </button>
        </div>
      </div>

      <div className="flex gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(["active", "closed", "all"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn(
              "px-3 py-1.5 text-sm rounded-md",
              statusFilter === s ? "bg-white shadow-sm font-medium" : "text-slate-600"
            )}
          >
            {s === "active" ? t.active : s === "closed" ? t.closed : t.all}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">...</div>
        ) : lots.length === 0 ? (
          <div className="p-8 text-center text-slate-500">{t.noLots}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="text-start p-3">{t.species}</th>
                  <th className="text-start p-3">{t.form}</th>
                  <th className="text-start p-3">{t.hanging}</th>
                  <th className="text-start p-3">{t.remaining}</th>
                  <th className="text-start p-3">{t.cost}</th>
                  <th className="text-start p-3">{t.yield}</th>
                  <th className="text-start p-3">{t.waste}</th>
                  <th className="text-start p-3" />
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => (
                  <tr key={lot.id} className="border-t border-slate-100">
                    <td className="p-3 font-medium">{speciesLabel(lot.species)}</td>
                    <td className="p-3 capitalize">{lot.receivedForm}</td>
                    <td className="p-3">{gToKg(lot.hangingWeightG)} kg</td>
                    <td className="p-3">{gToKg(lot.unallocatedWeightG)} kg</td>
                    <td className="p-3">{lot.purchaseCost.toFixed(2)}</td>
                    <td className="p-3">{lot.yieldPercent ?? 0}%</td>
                    <td className="p-3">{lot.wastePercent ?? 0}%</td>
                    <td className="p-3">
                      {lot.status === "active" && (
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => openAllocate(lot)}
                            className="flex items-center gap-1 px-2 py-1 text-red-700 border border-red-200 rounded hover:bg-red-50"
                          >
                            <Scissors className="w-3.5 h-3.5" />
                            {t.allocate}
                          </button>
                          <button
                            onClick={() => handleClose(lot)}
                            className="px-2 py-1 text-slate-600 border border-slate-200 rounded hover:bg-slate-50"
                          >
                            {t.close}
                          </button>
                        </div>
                      )}
                      {lot.status === "closed" && (
                        <span className="text-xs text-slate-400 uppercase">{lot.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receive modal */}
      {showReceive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h5 className="font-semibold">{t.receive}</h5>
              <button onClick={() => setShowReceive(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <label className="block text-sm space-y-1">
              <span>{t.species}</span>
              <select
                className="w-full border rounded-lg px-3 py-2"
                value={receiveForm.species}
                onChange={(e) =>
                  setReceiveForm((f) => ({ ...f, species: e.target.value }))
                }
              >
                {CARCASS_SPECIES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {isRTL ? s.nameAr : s.nameEn}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm space-y-1">
              <span>{t.form}</span>
              <select
                className="w-full border rounded-lg px-3 py-2"
                value={receiveForm.receivedForm}
                onChange={(e) =>
                  setReceiveForm((f) => ({
                    ...f,
                    receivedForm: e.target.value as CarcassForm,
                  }))
                }
              >
                {FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm space-y-1">
              <span>{t.weightKg}</span>
              <input
                type="number"
                step="0.001"
                min="0"
                className="w-full border rounded-lg px-3 py-2"
                value={receiveForm.weightKg}
                onChange={(e) =>
                  setReceiveForm((f) => ({ ...f, weightKg: e.target.value }))
                }
              />
            </label>
            <label className="block text-sm space-y-1">
              <span>{t.purchaseCost}</span>
              <input
                type="number"
                step="0.01"
                min="0"
                className="w-full border rounded-lg px-3 py-2"
                value={receiveForm.purchaseCost}
                onChange={(e) =>
                  setReceiveForm((f) => ({ ...f, purchaseCost: e.target.value }))
                }
              />
            </label>
            <label className="block text-sm space-y-1">
              <span>{t.supplier}</span>
              <select
                className="w-full border rounded-lg px-3 py-2"
                value={receiveForm.supplierId}
                onChange={(e) =>
                  setReceiveForm((f) => ({ ...f, supplierId: e.target.value }))
                }
              >
                <option value="">—</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm space-y-1">
              <span>{t.notes}</span>
              <textarea
                className="w-full border rounded-lg px-3 py-2"
                rows={2}
                value={receiveForm.notes}
                onChange={(e) =>
                  setReceiveForm((f) => ({ ...f, notes: e.target.value }))
                }
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowReceive(false)}
                className="px-3 py-2 border rounded-lg"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleReceive}
                disabled={saving}
                className="px-3 py-2 bg-red-700 text-white rounded-lg disabled:opacity-50"
              >
                {t.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Allocate modal */}
      {allocateLot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h5 className="font-semibold">
                  {t.allocate}: {speciesLabel(allocateLot.species)} ({allocateLot.receivedForm})
                </h5>
                <p className="text-sm text-slate-500">
                  {t.remaining}: {gToKg(allocateLot.unallocatedWeightG)} kg ·{" "}
                  {isRTL ? "هذا التوزيع" : "This alloc"}: {gToKg(draftTotalG)} kg
                </p>
              </div>
              <button onClick={() => setAllocateLot(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3">
              {lines.map((line, idx) => {
                const picker =
                  line.allocationType === "form"
                    ? productsForSpecies(formProducts, allocateLot.species)
                    : productsForSpecies(cutProducts, allocateLot.species);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-6 gap-2 p-3 border rounded-lg bg-slate-50"
                  >
                    <select
                      className="border rounded-lg px-2 py-2 text-sm md:col-span-1"
                      value={line.allocationType}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx] = {
                          ...next[idx],
                          allocationType: e.target.value as AllocDraft["allocationType"],
                          productId: "",
                        };
                        setLines(next);
                      }}
                    >
                      <option value="cut">cut / mince / bones</option>
                      <option value="form">whole / half / quarter</option>
                      <option value="waste">waste</option>
                    </select>

                    {line.allocationType === "waste" ? (
                      <select
                        className="border rounded-lg px-2 py-2 text-sm md:col-span-2"
                        value={line.wasteReason}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = {
                            ...next[idx],
                            wasteReason: e.target.value as CarcassWasteReason,
                          };
                          setLines(next);
                        }}
                      >
                        {WASTE_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        className="border rounded-lg px-2 py-2 text-sm md:col-span-2"
                        value={line.productId}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = { ...next[idx], productId: e.target.value };
                          setLines(next);
                        }}
                      >
                        <option value="">{t.product}</option>
                        {(picker.length ? picker : line.allocationType === "form" ? formProducts : cutProducts).map(
                          (p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          )
                        )}
                      </select>
                    )}

                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      placeholder={t.weightKg}
                      className="border rounded-lg px-2 py-2 text-sm"
                      value={line.quantityKg}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], quantityKg: e.target.value };
                        setLines(next);
                      }}
                    />

                    {line.allocationType === "form" ? (
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder={t.pieces}
                        className="border rounded-lg px-2 py-2 text-sm"
                        value={line.quantityPieces}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = { ...next[idx], quantityPieces: e.target.value };
                          setLines(next);
                        }}
                      />
                    ) : (
                      <div />
                    )}

                    <button
                      type="button"
                      className="text-slate-400 hover:text-red-600 text-sm"
                      onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                      disabled={lines.length === 1}
                    >
                      <X className="w-4 h-4 mx-auto" />
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setLines([...lines, emptyLine()])}
              className="text-sm text-red-700 hover:underline"
            >
              + {t.addLine}
            </button>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={closeAfter}
                onChange={(e) => setCloseAfter(e.target.checked)}
              />
              {t.closeAfter}
            </label>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAllocateLot(null)}
                className="px-3 py-2 border rounded-lg"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleAllocate}
                disabled={saving}
                className="px-3 py-2 bg-red-700 text-white rounded-lg disabled:opacity-50"
              >
                {t.apply}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
