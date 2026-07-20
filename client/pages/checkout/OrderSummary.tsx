import React from "react";
import { PriceDisplay } from "@/components/CurrencySymbol";
import type { Address, DeliveryZone } from "@shared/api";
import type { PromoApplied } from "./useCheckoutOrder";

export interface OrderSummaryProps {
  language: string;
  isRTL: boolean;
  t: (key: string) => string;
  navigate: (path: string) => void;
  selectedAddress: Address | undefined;
  items: Array<{
    id: string;
    name: string;
    nameAr?: string;
    quantity: number;
    price: number;
  }>;
  getItemName: (item: OrderSummaryProps["items"][0]) => string;
  formatWeightDisplay: (weight: number) => string;
  promoCode: string;
  setPromoCode: React.Dispatch<React.SetStateAction<string>>;
  promoApplied: PromoApplied | null;
  promoError: string | null;
  isApplyingPromo: boolean;
  handleApplyPromo: () => void;
  handleRemovePromo: () => void;
  subtotal: number;
  discountAmount: number;
  adjustedVat: number;
  isExpressDelivery: boolean;
  expressDeliveryFee: number;
  zoneDeliveryFee: number;
  matchedZone: DeliveryZone | null;
  driverTip: number;
  adjustedTotal: number;
}

export function OrderSummary({
  language,
  isRTL,
  t,
  navigate,
  selectedAddress,
  items,
  getItemName,
  formatWeightDisplay,
  promoCode,
  setPromoCode,
  promoApplied,
  promoError,
  isApplyingPromo,
  handleApplyPromo,
  handleRemovePromo,
  subtotal,
  discountAmount,
  adjustedVat,
  isExpressDelivery,
  expressDeliveryFee,
  zoneDeliveryFee,
  matchedZone,
  driverTip,
  adjustedTotal,
}: OrderSummaryProps) {
  return (
              <div className="lg:col-span-1">
                <div className="card-premium p-4 sm:p-6 sticky top-24 space-y-3 sm:space-y-4">
                  <h2 className="text-lg sm:text-xl font-bold text-foreground">
                    {t("checkout.orderSummary")}
                  </h2>
    
                  {/* Selected Address Preview */}
                  {selectedAddress && (
                    <div className="bg-muted/50 rounded-lg p-2.5 sm:p-3 text-xs sm:text-sm">
                      <p className="font-medium text-foreground mb-1">{isRTL ? 'التوصيل إلى:' : 'Delivering to:'}</p>
                      <p className="text-muted-foreground">{selectedAddress.fullName}</p>
                      <p className="text-muted-foreground">{selectedAddress.area}, {selectedAddress.emirate}</p>
                    </div>
                  )}
    
                  {/* Items */}
                  <div className="space-y-2 max-h-48 sm:max-h-64 overflow-y-auto border-b border-border pb-3 sm:pb-4">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center text-xs sm:text-sm"
                      >
                        <span className="text-muted-foreground line-clamp-1 flex-1 me-2">
                          {getItemName(item)} x {formatWeightDisplay(item.quantity)}
                        </span>
                        <span className="font-semibold whitespace-nowrap">
                          <PriceDisplay price={item.price * item.quantity} size="sm" />
                        </span>
                      </div>
                    ))}
                  </div>
    
                  {/* Promo Code Section */}
                  <div className="border-b border-border pb-3 sm:pb-4">
                    <label className="block text-xs sm:text-sm font-medium text-foreground mb-2">
                      {t("basket.promoCode")}
                    </label>
                    {promoApplied ? (
                      <div className="flex items-center justify-between bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-2.5 sm:p-3">
                        <div className="flex items-center gap-2">
                          <span className="text-green-600 dark:text-green-400">🎉</span>
                          <div>
                            <p className="text-xs sm:text-sm font-semibold text-green-700 dark:text-green-400">
                              {promoApplied.code}
                            </p>
                            <p className="text-[10px] sm:text-xs text-green-600 dark:text-green-500">
                              {promoApplied.type === "percent"
                                ? `${promoApplied.discount}% ${isRTL ? 'خصم' : 'off'}`
                                : `${isRTL ? 'خصم' : 'AED'} ${promoApplied.discount} ${isRTL ? 'درهم' : 'off'}`
                              }
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={handleRemovePromo}
                          className="text-xs sm:text-sm text-red-600 hover:text-red-700 font-medium"
                        >
                          {t("basket.remove")}
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={promoCode}
                          onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                          placeholder={isRTL ? 'أدخل كود الخصم' : 'Enter promo code'}
                          className="flex-1 px-3 py-2 text-xs sm:text-sm border border-border rounded-lg focus:border-primary outline-none"
                        />
                        <button
                          onClick={handleApplyPromo}
                          disabled={!promoCode.trim() || isApplyingPromo}
                          className="px-3 sm:px-4 py-2 bg-primary text-primary-foreground text-xs sm:text-sm font-medium rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
                        >
                          {isApplyingPromo ? (isRTL ? 'جاري التطبيق...' : 'Applying...') : t("basket.apply")}
                        </button>
                      </div>
                    )}
                    {promoError && (
                      <p className="text-[10px] sm:text-xs text-red-600 mt-1.5">{promoError}</p>
                    )}
                  </div>
    
                  {/* Totals */}
                  <div className="space-y-2 sm:space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">{t("checkout.subtotal")}</span>
                      <span className="font-semibold"><PriceDisplay price={subtotal} size="md" /></span>
                    </div>
                    {promoApplied && discountAmount > 0 && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-green-600 dark:text-green-400">{t("checkout.discount")}</span>
                        <span className="font-semibold text-green-600 dark:text-green-400">
                          -<PriceDisplay price={discountAmount} size="md" />
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center bg-secondary/10 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2 text-sm">
                      <span className="text-muted-foreground">{t("checkout.vat")}</span>
                      <span className="font-semibold text-secondary">
                        <PriceDisplay price={adjustedVat} size="md" />
                      </span>
                    </div>
                    {/* Show either zone delivery fee OR express delivery fee, not both */}
                    {isExpressDelivery ? (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-orange-600 dark:text-orange-400 flex items-center gap-1">
                          ⚡ {t("checkout.expressDelivery")}
                        </span>
                        <span className="font-semibold text-orange-600 dark:text-orange-400">
                          +<PriceDisplay price={expressDeliveryFee} size="md" />
                        </span>
                      </div>
                    ) : (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          🚚 {t("checkout.deliveryFee")}
                          {matchedZone && (
                            <span className="text-xs text-muted-foreground/70">
                              ({language === "ar" ? matchedZone.nameAr : matchedZone.name})
                            </span>
                          )}
                        </span>
                        <span className="font-semibold">
                          {zoneDeliveryFee === 0 ? (
                            <span className="text-green-600 dark:text-green-400">{t("checkout.free")}</span>
                          ) : (
                            <>+<PriceDisplay price={zoneDeliveryFee} size="md" /></>
                          )}
                        </span>
                      </div>
                    )}
                    {driverTip > 0 && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-green-600 dark:text-green-400 flex items-center gap-1">
                          💚 {t("checkout.driverTip")}
                        </span>
                        <span className="font-semibold text-green-600 dark:text-green-400">
                          +<PriceDisplay price={driverTip} size="md" />
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-border">
                      <span className="text-base sm:text-lg font-bold text-foreground">
                        {t("checkout.total")}
                      </span>
                      <span className="text-xl sm:text-2xl font-bold text-primary">
                        <PriceDisplay price={adjustedTotal} size="lg" />
                      </span>
                    </div>
                  </div>
    
                  {/* Back to Basket */}
                  <button
                    onClick={() => navigate("/basket")}
                    className="btn-outline w-full py-2 text-xs sm:text-sm rounded-lg"
                  >
                    {isRTL ? 'العودة للسلة' : 'Back to Basket'}
                  </button>
                </div>
              </div>
  );
}
