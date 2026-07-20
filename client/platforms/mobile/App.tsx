import "@/global.css";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes } from "react-router-dom";
import ScrollToTop from "@/components/ScrollToTop";
import { AuthProvider } from "@/context/AuthContext";
import { BasketProvider } from "@/context/BasketContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { ProductsProvider } from "@/context/ProductsContext";
import { CategoryProvider } from "@/context/CategoryContext";
import { NotificationProvider } from "@/context/NotificationContext";
import { ChatProvider } from "@/context/ChatContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { ReviewsProvider } from "@/context/ReviewsContext";
import { LoyaltyProvider } from "@/context/LoyaltyContext";
import { OrdersProvider } from "@/context/OrdersContext";
import { WalletProvider } from "@/context/WalletContext";
import { SettingsProvider } from "@/context/SettingsContext";
import { useCapacitorInit } from "@/hooks/useCapacitor";
import { MobileRoutes } from "@/routes/mobileRoutes";

const queryClient = new QueryClient();

function NativeBootstrap() {
  useCapacitorInit();
  return null;
}

/** Capacitor storefront app — no admin/driver shells */
export default function MobileApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <SettingsProvider>
            <NotificationProvider>
              <ChatProvider>
                <CategoryProvider>
                  <ProductsProvider>
                    <WishlistProvider>
                      <ReviewsProvider>
                        <LoyaltyProvider>
                          <OrdersProvider>
                            <WalletProvider>
                              <BasketProvider>
                                <TooltipProvider>
                                  <Toaster />
                                  <Sonner />
                                  <BrowserRouter>
                                    <NativeBootstrap />
                                    <ScrollToTop />
                                    <Routes>{MobileRoutes()}</Routes>
                                  </BrowserRouter>
                                </TooltipProvider>
                              </BasketProvider>
                            </WalletProvider>
                          </OrdersProvider>
                        </LoyaltyProvider>
                      </ReviewsProvider>
                    </WishlistProvider>
                  </ProductsProvider>
                </CategoryProvider>
              </ChatProvider>
            </NotificationProvider>
          </SettingsProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
