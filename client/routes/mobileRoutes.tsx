import { Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { MobileShell } from "@/platforms/mobile/MobileShell";

import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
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
import Terms from "@/pages/Terms";
import Privacy from "@/pages/Privacy";
import Returns from "@/pages/Returns";
import NotFound from "@/pages/NotFound";

/** Storefront-only routes for Capacitor mobile (no admin/driver) */
export function MobileRoutes() {
  return (
    <>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<MobileShell />}>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/deals" element={<Deals />} />
        <Route path="/basket" element={<Basket />} />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payment/card"
          element={
            <ProtectedRoute>
              <PaymentCard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <Orders />
            </ProtectedRoute>
          }
        />
        <Route path="/orders/:orderNumber" element={<TrackOrder />} />
        <Route path="/track/:orderNumber" element={<TrackOrder />} />
        <Route
          path="/profile"
          element={
            <ProtectedRoute redirectTo="/login">
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route
          path="/wallet"
          element={
            <ProtectedRoute>
              <Wallet />
            </ProtectedRoute>
          }
        />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/returns" element={<Returns />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </>
  );
}
