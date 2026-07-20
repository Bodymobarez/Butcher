import React from "react";
import type { DeliveryDate } from "./useCheckoutOrder";

export interface DeliverySlotStepProps {
  language: string;
  isRTL: boolean;
  t: (key: string) => string;
  deliveryDates: DeliveryDate[];
  selectedDateIndex: number;
  setSelectedDateIndex: React.Dispatch<React.SetStateAction<number>>;
  selectedTimeSlotId: string | null;
  setSelectedTimeSlotId: React.Dispatch<React.SetStateAction<string | null>>;
  isExpressDelivery: boolean;
  setIsExpressDelivery: React.Dispatch<React.SetStateAction<boolean>>;
  expressEnabled: boolean;
  expressHours: number;
  expressDeliveryFee: number;
  getSelectedDeliverySlotInfo: () => string;
  driverTip: number;
  setDriverTip: React.Dispatch<React.SetStateAction<number>>;
  tipOptions: number[];
}

export function DeliverySlotStep({
  language,
  t,
  deliveryDates,
  selectedDateIndex,
  setSelectedDateIndex,
  selectedTimeSlotId,
  setSelectedTimeSlotId,
  isExpressDelivery,
  setIsExpressDelivery,
  expressEnabled,
  expressHours,
  expressDeliveryFee,
  getSelectedDeliverySlotInfo,
  driverTip,
  setDriverTip,
  tipOptions,
}: DeliverySlotStepProps) {
  return (
    <>
                  {/* Preferred Delivery Time Slot Section */}
                  <div className="card-premium p-4 sm:p-6">
                    <h2 className="text-lg sm:text-2xl font-bold text-foreground mb-1 sm:mb-2">
                      {t("checkout.preferredDeliveryTime")}
                    </h2>
                    <p className="text-xs sm:text-sm text-muted-foreground mb-4 sm:mb-6">
                      {language === "ar"
                        ? "اختر اليوم والوقت الأنسب لاستلام طلبك"
                        : "Choose your preferred date and time for delivery"}
                    </p>
      
                    {/* Date and Time Selection - Hidden when Express Delivery is selected */}
                    {!isExpressDelivery && (
                      <>
                        {/* Date Selection */}
                        <div className="mb-4 sm:mb-6">
                          <label className="block text-xs sm:text-sm font-semibold text-foreground mb-2 sm:mb-3">
                            {language === "ar" ? "📅 اختر اليوم" : "📅 Select Date"}
                          </label>
                          <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-2 -mx-3 px-3 sm:-mx-2 sm:px-2">
                            {deliveryDates.map((dateInfo, index) => (
                              <button
                                key={index}
                                type="button"
                                onClick={() => {
                                  setSelectedDateIndex(index);
                                  setSelectedTimeSlotId(null); // Reset time slot when date changes
                                }}
                                className={`flex-shrink-0 min-w-[80px] sm:min-w-[100px] p-2 sm:p-3 rounded-xl border-2 transition-all text-center ${selectedDateIndex === index
                                  ? "border-primary bg-primary/10 text-primary"
                                  : "border-border bg-background hover:border-primary/50 text-foreground"
                                  }`}
                              >
                                <div className="font-semibold text-xs sm:text-sm">
                                  {language === "ar" ? dateInfo.dayLabelAr : dateInfo.dayLabel}
                                </div>
                                <div className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-1">
                                  {language === "ar" ? dateInfo.dateLabelAr : dateInfo.dateLabel}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
      
                        {/* Time Slot Selection */}
                        <div>
                          <label className="block text-xs sm:text-sm font-semibold text-foreground mb-2 sm:mb-3">
                            {language === "ar" ? "🕐 اختر الوقت" : "🕐 Select Time Slot"}
                          </label>
                          <div className="grid grid-cols-2 gap-2 sm:gap-3">
                            {deliveryDates[selectedDateIndex]?.slots.map((slot) => (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={() => setSelectedTimeSlotId(slot.id)}
                                className={`p-2.5 sm:p-4 rounded-xl border-2 transition-all text-start ${selectedTimeSlotId === slot.id
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-background hover:border-primary/50"
                                  }`}
                              >
                                <div className="flex items-center gap-2 sm:gap-3">
                                  <div
                                    className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${selectedTimeSlotId === slot.id
                                      ? "border-primary bg-primary"
                                      : "border-border"
                                      }`}
                                  >
                                    {selectedTimeSlotId === slot.id && (
                                      <svg className="w-2 h-2 sm:w-3 sm:h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                      </svg>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className={`font-medium text-xs sm:text-sm ${selectedTimeSlotId === slot.id ? "text-primary" : "text-foreground"}`}>
                                      {language === "ar" ? slot.labelAr : slot.label}
                                    </div>
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
      
                        {/* Selected Time Summary */}
                        {selectedTimeSlotId && (
                          <div className="mt-3 sm:mt-4 p-2.5 sm:p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                            <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
                              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              <span className="text-xs sm:text-sm font-medium">
                                {language === "ar" ? "موعد التوصيل المحدد:" : "Scheduled Delivery:"}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-green-600 dark:text-green-500 mt-1 ms-6 sm:ms-7">
                              {getSelectedDeliverySlotInfo()}
                            </p>
                          </div>
                        )}
                      </>
                    )}
      
                    {/* Express Delivery Option - only show if zone has express enabled */}
                    {expressEnabled && (
                      <div className="mt-4 sm:mt-6 pt-4 border-t border-border">
                        <div
                          onClick={() => setIsExpressDelivery(!isExpressDelivery)}
                          className={`p-3 sm:p-4 border-2 rounded-xl cursor-pointer transition-all ${isExpressDelivery
                            ? "border-orange-500 bg-orange-50 dark:bg-orange-900/20"
                            : "border-border hover:border-orange-300"
                            }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${isExpressDelivery
                                ? "border-orange-500 bg-orange-500"
                                : "border-border"
                                }`}
                            >
                              {isExpressDelivery && (
                                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xl">⚡</span>
                                <h3 className="font-semibold text-foreground text-sm sm:text-base">
                                  {t("checkout.expressDelivery")}
                                </h3>
                                <span className="px-2 py-0.5 bg-orange-500 text-white text-xs font-bold rounded-full">
                                  {t("checkout.fast")}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                                {language === "ar"
                                  ? `احصل على طلبك خلال ${expressHours} ساعات! رسوم إضافية ${expressDeliveryFee} درهم`
                                  : `Get your order within ${expressHours} hours! Additional AED ${expressDeliveryFee} fee`}
                              </p>
                            </div>
                            <div className="text-end">
                              <p className="font-bold text-orange-600 dark:text-orange-400">+AED {expressDeliveryFee}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
      
                  {/* Driver Tip Section */}
                  <div className="card-premium p-4 sm:p-6">
                    <h2 className="text-lg sm:text-2xl font-bold text-foreground mb-2">
                      {t("checkout.tipDriver")}
                    </h2>
                    <p className="text-xs sm:text-sm text-muted-foreground mb-4">
                      {language === "ar"
                        ? "100% من الإكرامية تذهب للسائق 💚"
                        : "100% of your tip goes to the driver 💚"}
                    </p>
      
                    <div className="flex gap-2 flex-wrap">
                      {tipOptions.map((tip) => (
                        <button
                          key={tip}
                          type="button"
                          onClick={() => setDriverTip(tip)}
                          className={`px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold text-sm sm:text-base transition-all ${driverTip === tip
                            ? "bg-primary text-white"
                            : "bg-muted text-foreground hover:bg-muted/80"
                            }`}
                        >
                          {tip === 0
                            ? (language === "ar" ? "لا شكراً" : "No tip")
                            : `AED ${tip}`
                          }
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const customTip = prompt(language === "ar" ? "أدخل مبلغ الإكرامية:" : "Enter tip amount:");
                          if (customTip) {
                            const amount = parseFloat(customTip);
                            if (!isNaN(amount) && amount >= 0) {
                              setDriverTip(amount);
                            }
                          }
                        }}
                        className={`px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold text-sm sm:text-base transition-all ${!tipOptions.includes(driverTip) && driverTip > 0
                          ? "bg-primary text-white"
                          : "bg-muted text-foreground hover:bg-muted/80"
                          }`}
                      >
                        {!tipOptions.includes(driverTip) && driverTip > 0
                          ? `AED ${driverTip}`
                          : (language === "ar" ? "مبلغ آخر" : "Other")}
                      </button>
                    </div>
      
                    {driverTip > 0 && (
                      <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg flex items-center gap-2">
                        <span className="text-xl">🙏</span>
                        <p className="text-sm text-green-700 dark:text-green-400">
                          {language === "ar"
                            ? `شكراً لك! سيحصل السائق على ${driverTip} درهم إكرامية`
                            : `Thank you! Your driver will receive AED ${driverTip} tip`}
                        </p>
                      </div>
                    )}
                  </div>
    </>
  );
}
