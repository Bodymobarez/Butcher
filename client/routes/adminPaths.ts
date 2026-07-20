import type { AdminTab } from "@/components/admin/AdminLayout";

/** Map admin tab ids to URL path segments under /admin */
export const ADMIN_TAB_PATHS: Record<AdminTab, string> = {
  dashboard: "dashboard",
  orders: "orders",
  products: "products",
  categories: "categories",
  stock: "stock",
  suppliers: "suppliers",
  users: "users",
  customers: "customers",
  delivery: "delivery",
  finance: "finance",
  payments: "payments",
  reports: "reports",
  promoCodes: "promo-codes",
  banners: "banners",
  settings: "settings",
};

export function adminTabToPath(tab: AdminTab): string {
  return `/admin/${ADMIN_TAB_PATHS[tab]}`;
}

export function pathSegmentToAdminTab(segment: string | undefined): AdminTab {
  if (!segment) return "dashboard";
  const entry = Object.entries(ADMIN_TAB_PATHS).find(([, path]) => path === segment);
  return (entry?.[0] as AdminTab) || "dashboard";
}
