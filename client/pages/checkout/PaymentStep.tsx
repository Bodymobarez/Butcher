import React from "react";
import type { PaymentMethod } from "./useCheckoutOrder";

export interface PaymentStepProps {
  language: string;
  isRTL: boolean;
  t: (key: string) => string;
  paymentMethod: PaymentMethod;
  handlePaymentMethodSelect: (method: PaymentMethod) => void;
  isProcessing: boolean;
  selectedAddressId: string | null;
  isExpressDelivery: boolean;
  selectedTimeSlotId: string | null;
  handleCardPayment: () => void;
  handleApplePayment: () => void;
  handleGooglePayment: () => void;
  handleCODPayment: () => void;
}

export function PaymentStep({
  language,
  isRTL,
  t,
  paymentMethod,
  handlePaymentMethodSelect,
  isProcessing,
  selectedAddressId,
  isExpressDelivery,
  selectedTimeSlotId,
  handleCardPayment,
  handleApplePayment,
  handleGooglePayment,
  handleCODPayment,
}: PaymentStepProps) {
  return (
    <>
                  {/* Payment Method Selection */}
                  <div className="card-premium p-4 sm:p-6">
                    <h2 className="text-lg sm:text-2xl font-bold text-foreground mb-4 sm:mb-6">
                      {t("checkout.paymentMethod")}
                    </h2>
      
                    <div className="space-y-3 sm:space-y-4">
                      {/* Credit Card Option */}
                      <div
                        onClick={() => handlePaymentMethodSelect("card")}
                        className={`p-3 sm:p-4 border-2 rounded-lg cursor-pointer transition-all ${paymentMethod === "card"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                          }`}
                      >
                        <div className="flex items-start gap-3 sm:gap-4">
                          <div
                            className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1 ${paymentMethod === "card"
                              ? "border-primary bg-primary"
                              : "border-border"
                              }`}
                          >
                            {paymentMethod === "card" && (
                              <svg
                                className="w-2 h-2 sm:w-3 sm:h-3 text-white"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-sm sm:text-base">
                              {t("checkout.creditCard")}
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                              {isRTL ? 'ادفع بأمان باستخدام فيزا، ماستركارد، أو أمريكان إكسبريس' : 'Pay securely with Visa, Mastercard, or American Express'}
                            </p>
                          </div>
                          <div className="text-xl sm:text-2xl">💳</div>
                        </div>
                      </div>
      
                      {/* Cash on Delivery Option */}
                      <div
                        onClick={() => handlePaymentMethodSelect("cod")}
                        className={`p-3 sm:p-4 border-2 rounded-lg cursor-pointer transition-all ${paymentMethod === "cod"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                          }`}
                      >
                        <div className="flex items-start gap-3 sm:gap-4">
                          <div
                            className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1 ${paymentMethod === "cod"
                              ? "border-primary bg-primary"
                              : "border-border"
                              }`}
                          >
                            {paymentMethod === "cod" && (
                              <svg
                                className="w-2 h-2 sm:w-3 sm:h-3 text-white"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-sm sm:text-base">
                              {t("checkout.cashOnDelivery")}
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                              {isRTL ? 'ادفع عند استلام طلبك' : 'Pay when you receive your order'}
                            </p>
                          </div>
                          <div className="text-xl sm:text-2xl">💵</div>
                        </div>
                      </div>
      
                      {/* Apple Pay Option */}
                      <div
                        onClick={() => handlePaymentMethodSelect("apple_pay")}
                        className={`p-3 sm:p-4 border-2 rounded-lg cursor-pointer transition-all ${paymentMethod === "apple_pay"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                          }`}
                      >
                        <div className="flex items-start gap-3 sm:gap-4">
                          <div
                            className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1 ${paymentMethod === "apple_pay"
                              ? "border-primary bg-primary"
                              : "border-border"
                              }`}
                          >
                            {paymentMethod === "apple_pay" && (
                              <svg
                                className="w-2 h-2 sm:w-3 sm:h-3 text-white"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-sm sm:text-base">
                              Apple Pay
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                              {isRTL ? 'ادفع بسرعة وأمان باستخدام Apple Pay' : 'Pay quickly and securely with Apple Pay'}
                            </p>
                          </div>
                          <div className="text-xl sm:text-2xl"></div>
                        </div>
                      </div>
      
                      {/* Google Pay Option */}
                      <div
                        onClick={() => handlePaymentMethodSelect("google_pay")}
                        className={`p-3 sm:p-4 border-2 rounded-lg cursor-pointer transition-all ${paymentMethod === "google_pay"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                          }`}
                      >
                        <div className="flex items-start gap-3 sm:gap-4">
                          <div
                            className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1 ${paymentMethod === "google_pay"
                              ? "border-primary bg-primary"
                              : "border-border"
                              }`}
                          >
                            {paymentMethod === "google_pay" && (
                              <svg
                                className="w-2 h-2 sm:w-3 sm:h-3 text-white"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-sm sm:text-base">
                              Google Pay
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                              {isRTL ? 'ادفع بسرعة وأمان باستخدام Google Pay' : 'Pay quickly and securely with Google Pay'}
                            </p>
                          </div>
                          <div className="text-xl sm:text-2xl">🔵</div>
                        </div>
                      </div>
                    </div>
      
                    {/* Payment Button */}
                    {paymentMethod && (
                      <button
                        onClick={
                          paymentMethod === "card"
                            ? handleCardPayment
                            : paymentMethod === "apple_pay"
                            ? handleApplePayment
                            : paymentMethod === "google_pay"
                            ? handleGooglePayment
                            : handleCODPayment
                        }
                        disabled={isProcessing || !selectedAddressId || (!isExpressDelivery && !selectedTimeSlotId)}
                        className="w-full btn-primary py-2.5 sm:py-3 rounded-lg font-semibold text-sm sm:text-base mt-4 sm:mt-6 disabled:opacity-50 transition-all"
                      >
                        {isProcessing
                          ? (language === "ar" ? "جاري المعالجة..." : "Processing...")
                          : !selectedAddressId
                            ? t("checkout.selectAddress")
                            : (!isExpressDelivery && !selectedTimeSlotId)
                              ? (language === "ar" ? "اختر موعد التوصيل" : "Select a Delivery Time")
                              : paymentMethod === "card"
                                ? (language === "ar" ? "المتابعة للدفع" : "Continue to Payment")
                                : paymentMethod === "apple_pay"
                                ? (language === "ar" ? "الدفع باستخدام Apple Pay" : "Pay with Apple Pay")
                                : paymentMethod === "google_pay"
                                ? (language === "ar" ? "الدفع باستخدام Google Pay" : "Pay with Google Pay")
                                : (language === "ar" ? "تأكيد الطلب" : "Confirm Order")}
                      </button>
                    )}
                  </div>
      
                  {/* Order Info */}
                  <div className="card-premium p-3 sm:p-6 bg-secondary/10">
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      ℹ️ Your order will be processed securely. No card details are
                      stored on our servers.
                    </p>
                  </div>
    </>
  );
}
