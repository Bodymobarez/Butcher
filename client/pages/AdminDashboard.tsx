import React, { useCallback } from "react";
import { Navigate, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { AdminLayout, AdminTab } from "@/components/admin/AdminLayout";
import { adminTabToPath, pathSegmentToAdminTab } from "@/routes/adminPaths";

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { isAdmin, isAuthLoading } = useAuth();

  const segment = location.pathname.replace(/^\/admin\/?/, "").split("/")[0] || "dashboard";
  const activeTab = pathSegmentToAdminTab(segment);

  React.useEffect(() => {
    if (!isAuthLoading && !isAdmin) {
      navigate("/admin/login");
    }
  }, [isAdmin, isAuthLoading, navigate]);

  const handleTabChange = useCallback(
    (tab: AdminTab) => {
      navigate(adminTabToPath(tab));
    },
    [navigate]
  );

  const handleTabNavigate = useCallback(
    (tab: string, id?: string) => {
      const path = adminTabToPath(tab as AdminTab);
      if (id) {
        navigate(`${path}?id=${encodeURIComponent(id)}`);
      } else {
        navigate(path);
      }
    },
    [navigate]
  );

  if (isAuthLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  // Provide outlet context for tabs that need order selection
  const outletContext = {
    selectedOrderId: searchParams.get("id"),
    onNavigate: handleTabNavigate,
    onClearSelection: () => navigate(adminTabToPath(activeTab), { replace: true }),
  };

  return (
    <AdminLayout
      activeTab={activeTab}
      onTabChange={handleTabChange}
      onNavigateWithId={handleTabNavigate}
    >
      <Outlet context={outletContext} />
    </AdminLayout>
  );
}
