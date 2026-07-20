import { Route, Navigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { ProtectedRoute } from "@/components/ProtectedRoute";

import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import Visitor from "@/pages/Visitor";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import Basket from "@/pages/Basket";
import Checkout from "@/pages/Checkout";
import PaymentCard from "@/pages/PaymentCard";
import Orders from "@/pages/Orders";
import Profile from "@/pages/Profile";
import Wishlist from "@/pages/Wishlist";
import Wallet from "@/pages/Wallet";
import Home from "@/pages/Home";
import Deals from "@/pages/Deals";
import TrackOrder from "@/pages/TrackOrder";
import DriverDashboard from "@/pages/DriverDashboard";
import Terms from "@/pages/Terms";
import Privacy from "@/pages/Privacy";
import Returns from "@/pages/Returns";
import NotFound from "@/pages/NotFound";
import AdminLogin from "@/pages/AdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";
import { DashboardTab } from "@/components/admin/DashboardTab";
import { OrdersTab } from "@/components/admin/OrdersTab";
import { ProductsTab } from "@/components/admin/ProductsTab";
import { StockTab } from "@/components/admin/StockTab";
import { SuppliersTab } from "@/components/admin/SuppliersTab";
import { UsersTab } from "@/components/admin/UsersTab";
import { CustomersTab } from "@/components/admin/CustomersTab";
import { DeliveryTab } from "@/components/admin/DeliveryTab";
import { FinanceTab } from "@/components/admin/FinanceTab";
import { PaymentsTab } from "@/components/admin/PaymentsTab";
import { ReportsTab } from "@/components/admin/ReportsTab";
import { PromoCodesTab } from "@/components/admin/PromoCodesTab";
import { BannersTab } from "@/components/admin/BannersTab";
import { SettingsTab } from "@/components/admin/SettingsTab";
import { CategoriesTab } from "@/components/admin/CategoriesTab";
import { useOutletContext } from "react-router-dom";

type AdminOutletContext = {
  selectedOrderId: string | null;
  onNavigate: (tab: string, id?: string) => void;
  onClearSelection: () => void;
};

function AdminDashboardRoute() {
  const ctx = useOutletContext<AdminOutletContext>();
  return <DashboardTab onNavigate={ctx?.onNavigate} />;
}

function AdminOrdersRoute() {
  const ctx = useOutletContext<AdminOutletContext>();
  return (
    <OrdersTab
      onNavigate={ctx?.onNavigate}
      selectedOrderId={ctx?.selectedOrderId ?? null}
      onClearSelection={ctx?.onClearSelection}
    />
  );
}

function withOptionalNav(Tab: React.ComponentType<{ onNavigate?: (tab: string, id?: string) => void }>) {
  return function TabRoute() {
    const ctx = useOutletContext<AdminOutletContext>();
    return <Tab onNavigate={ctx?.onNavigate} />;
  };
}

const AdminProductsRoute = withOptionalNav(ProductsTab);
const AdminCategoriesRoute = withOptionalNav(CategoriesTab);
const AdminStockRoute = withOptionalNav(StockTab);
const AdminSuppliersRoute = withOptionalNav(SuppliersTab);
const AdminUsersRoute = withOptionalNav(UsersTab);
const AdminCustomersRoute = withOptionalNav(CustomersTab);
const AdminDeliveryRoute = withOptionalNav(DeliveryTab);
const AdminFinanceRoute = withOptionalNav(FinanceTab);
const AdminPaymentsRoute = withOptionalNav(PaymentsTab);
const AdminReportsRoute = withOptionalNav(ReportsTab);
const AdminPromoCodesRoute = withOptionalNav(PromoCodesTab);
const AdminBannersRoute = withOptionalNav(BannersTab);
const AdminSettingsRoute = withOptionalNav(SettingsTab);

/** Storefront + auth + legal + admin + driver routes for the web app */
export function WebRoutes() {
  return (
    <>
      <Route path="/" element={<Layout><Home /></Layout>} />
      <Route path="/home" element={<Navigate to="/" replace />} />

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/visitor" element={<Layout><Visitor /></Layout>} />
      <Route path="/products" element={<Layout><Products /></Layout>} />
      <Route path="/products/:id" element={<Layout><ProductDetail /></Layout>} />
      <Route path="/deals" element={<Layout><Deals /></Layout>} />
      <Route path="/basket" element={<Layout><Basket /></Layout>} />

      <Route
        path="/checkout"
        element={
          <ProtectedRoute>
            <Layout><Checkout /></Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/payment/card"
        element={
          <ProtectedRoute>
            <Layout><PaymentCard /></Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/orders"
        element={
          <ProtectedRoute>
            <Layout><Orders /></Layout>
          </ProtectedRoute>
        }
      />
      <Route path="/orders/:orderNumber" element={<Layout><TrackOrder /></Layout>} />
      <Route path="/track/:orderNumber" element={<Layout><TrackOrder /></Layout>} />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Layout><Profile /></Layout>
          </ProtectedRoute>
        }
      />
      <Route path="/wishlist" element={<Layout><Wishlist /></Layout>} />
      <Route
        path="/wallet"
        element={
          <ProtectedRoute>
            <Layout><Wallet /></Layout>
          </ProtectedRoute>
        }
      />

      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminDashboard />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardRoute />} />
        <Route path="orders" element={<AdminOrdersRoute />} />
        <Route path="products" element={<AdminProductsRoute />} />
        <Route path="categories" element={<AdminCategoriesRoute />} />
        <Route path="stock" element={<AdminStockRoute />} />
        <Route path="suppliers" element={<AdminSuppliersRoute />} />
        <Route path="users" element={<AdminUsersRoute />} />
        <Route path="customers" element={<AdminCustomersRoute />} />
        <Route path="delivery" element={<AdminDeliveryRoute />} />
        <Route path="finance" element={<AdminFinanceRoute />} />
        <Route path="payments" element={<AdminPaymentsRoute />} />
        <Route path="reports" element={<AdminReportsRoute />} />
        <Route path="promo-codes" element={<AdminPromoCodesRoute />} />
        <Route path="banners" element={<AdminBannersRoute />} />
        <Route path="settings" element={<AdminSettingsRoute />} />
      </Route>

      <Route path="/driver" element={<DriverDashboard />} />

      <Route path="/terms" element={<Layout><Terms /></Layout>} />
      <Route path="/privacy" element={<Layout><Privacy /></Layout>} />
      <Route path="/returns" element={<Layout><Returns /></Layout>} />

      <Route path="*" element={<Layout><NotFound /></Layout>} />
    </>
  );
}
