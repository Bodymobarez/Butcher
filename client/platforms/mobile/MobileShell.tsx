import { NavLink, Outlet } from "react-router-dom";
import { Home, ShoppingBag, ShoppingCart, Package, User } from "lucide-react";
import { useBasket } from "@/context/BasketContext";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/", end: true, icon: Home, labelKey: "nav.home", fallback: "Home" },
  { to: "/products", end: false, icon: ShoppingBag, labelKey: "nav.shop", fallback: "Shop" },
  { to: "/basket", end: false, icon: ShoppingCart, labelKey: "nav.basket", fallback: "Basket" },
  { to: "/orders", end: false, icon: Package, labelKey: "nav.orders", fallback: "Orders" },
  { to: "/profile", end: false, icon: User, labelKey: "nav.account", fallback: "Account" },
] as const;

export function MobileShell() {
  const { itemCount } = useBasket();
  const { t } = useLanguage();

  return (
    <div className="native-app min-h-screen flex flex-col bg-background">
      <main className="flex-1 overflow-y-auto pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <nav
        className="fixed bottom-0 inset-x-0 z-50 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="grid grid-cols-5 h-16">
          {tabs.map(({ to, end, icon: Icon, labelKey, fallback }) => (
            <li key={to} className="contents">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground"
                  )
                }
              >
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {to === "/basket" && itemCount > 0 && (
                    <span className="absolute -top-1.5 -end-2 min-w-[16px] h-4 px-1 rounded-full bg-primary text-[9px] text-primary-foreground flex items-center justify-center">
                      {itemCount > 99 ? "99+" : itemCount}
                    </span>
                  )}
                </span>
                <span>{t(labelKey) !== labelKey ? t(labelKey) : fallback}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
