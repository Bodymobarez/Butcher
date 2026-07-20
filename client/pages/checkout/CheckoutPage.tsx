import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useBasket } from "@/context/BasketContext";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import { useNotifications, createDetailedInvoiceNotification, generateInvoiceNumber, type InvoiceData } from "@/context/NotificationContext";
import { ordersApi, deliveryApi, addressesApi } from "@/lib/api";
import type { Address, DeliveryZone } from "@shared/api";

import { AddressStep } from "./AddressStep";
import { DeliverySlotStep } from "./DeliverySlotStep";
import { PaymentStep } from "./PaymentStep";
import { OrderSummary } from "./OrderSummary";
import {
  type PaymentMethod,
  type DeliveryDate,
  type AddressFormData,
  type PromoApplied,
  EMPTY_ADDRESS_FORM,
  generateDeliveryDates,
  calculateDiscountAmount,
  matchDeliveryZone,
  getSelectedDeliverySlotInfo,
  getLocalizedDeliveryDate,
  getLocalizedDeliveryTime,
  getExpressDeliverySlotInfo,
  resolveProductId,
} from "./useCheckoutOrder";

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { items, subtotal, vat, total, clearBasket } = useBasket();
  const { user, isAuthLoading, isLoggedIn } = useAuth();
  const { language, t } = useLanguage();
  const isRTL = language === 'ar';
  const { addNotification, addAdminNotification } = useNotifications();
  const { validatePromoCode, settings, timeSlots: adminTimeSlots } = useSettings();

  // Redirect if not logged in and not loading
  useEffect(() => {
    if (!isAuthLoading && !isLoggedIn) {
      navigate("/login?redirect=/checkout");
    }
  }, [isAuthLoading, isLoggedIn, navigate]);

  // Loading state
  const [isInitializing, setIsInitializing] = useState(true);

  // Promo code state
  const [promoCode, setPromoCode] = useState("");
  const [promoApplied, setPromoApplied] = useState<PromoApplied | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  const handleApplyPromo = async () => {
    setPromoError(null);
    setIsApplyingPromo(true);

    try {
      // Validate promo code using SettingsContext
      const result = await validatePromoCode(promoCode, subtotal);

      if (result.valid && result.promo) {
        setPromoApplied({
          code: result.promo.code,
          discount: result.promo.discount,
          type: result.promo.type,
          maxDiscount: result.promo.maxDiscount
        });
        setPromoError(null);
      } else {
        setPromoError(
          isRTL
            ? (result.error === "Invalid promo code" ? "كود غير صالح" : result.error || "كود غير صالح")
            : (result.error || "Invalid promo code")
        );
      }
    } catch (error) {
      setPromoError(isRTL ? "حدث خطأ" : "An error occurred");
    } finally {
      setIsApplyingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setPromoApplied(null);
    setPromoCode("");
    setPromoError(null);
  };

  // Calculate discount amount (matching server logic with maxDiscount cap)
  const discountAmount = calculateDiscountAmount(promoApplied, subtotal);

  // Payment state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Address state
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(true);

  // Modal state
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [addressForm, setAddressForm] = useState<AddressFormData>(EMPTY_ADDRESS_FORM);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  // View location modal
  const [viewingAddress, setViewingAddress] = useState<Address | null>(null);

  // Delivery time slot state
  const [deliveryDates] = useState<DeliveryDate[]>(generateDeliveryDates);
  const [selectedDateIndex, setSelectedDateIndex] = useState<number>(0);
  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<string | null>(null);

  // Express delivery state
  const [isExpressDelivery, setIsExpressDelivery] = useState(false);

  // Driver tip state
  const [driverTip, setDriverTip] = useState<number>(0);
  const tipOptions = [0, 5, 10, 15, 20];

  // Delivery zones state
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [zoneDeliveryFee, setZoneDeliveryFee] = useState<number>(0);
  const [matchedZone, setMatchedZone] = useState<DeliveryZone | null>(null);

  // Adjusted totals with delivery fee and tip (rounded to match server calculations)
  // Express delivery replaces zone delivery fee (not added to it)
  // Use zone's expressFee if available, fallback to 25 AED
  const expressDeliveryFee = matchedZone?.expressFee ? Number(matchedZone.expressFee) : 25;
  const expressEnabled = matchedZone?.expressEnabled ?? true;
  const expressHours = matchedZone?.expressHours ?? 3;
  const adjustedSubtotal = Math.round((Number(subtotal) - Number(discountAmount)) * 100) / 100;
  const adjustedVat = Math.round(adjustedSubtotal * 0.05 * 100) / 100;
  const deliveryFeeTotal = isExpressDelivery ? Number(expressDeliveryFee) : Number(zoneDeliveryFee);
  const adjustedTotal = Math.round((adjustedSubtotal + adjustedVat + deliveryFeeTotal + Number(driverTip)) * 100) / 100;

  // Helper function to get localized item name
  const getItemName = (item: typeof items[0]) => {
    return language === "ar" && item.nameAr ? item.nameAr : item.name;
  };

  // Smart weight display - converts to Kg when >= 1 Kg
  const formatWeightDisplay = (weight: number) => {
    if (weight >= 1) {
      // Display as Kg
      const kgValue = weight.toFixed(3);
      const kgUnit = language === "ar" ? "كجم" : "Kg";
      return `${kgValue} ${kgUnit}`;
    } else {
      // Display as grams (multiply by 1000 for display)
      const gramsValue = Math.round(weight * 1000);
      const grUnit = language === "ar" ? "جرام" : "gr";
      return `${gramsValue} ${grUnit}`;
    }
  };

  // Fetch user addresses on mount
  useEffect(() => {
    const fetchAddresses = async () => {
      if (!user?.id) {
        setIsLoadingAddresses(false);
        return;
      }

      try {
        // Get addresses from the shared addresses API (same as My Account > Saved Addresses)
        const response = await addressesApi.getAll(user.id);
        if (response.success && response.data) {
          setAddresses(response.data);

          // Select default address or first address
          const defaultAddress = response.data.find(a => a.isDefault) || response.data[0];
          if (defaultAddress) {
            setSelectedAddressId(defaultAddress.id);
          }
        }
      } catch (err) {
        console.error("Failed to fetch addresses:", err);
      }
      setIsLoadingAddresses(false);
    };

    fetchAddresses();
  }, [user?.id]);

  // Fetch delivery zones on mount
  useEffect(() => {
    const fetchZones = async () => {
      try {
        const response = await deliveryApi.getZones();
        if (response.success && response.data) {
          setZones(response.data.filter(z => z.isActive));
        }
      } catch (err) {
        console.error("Failed to fetch delivery zones:", err);
      }
    };
    fetchZones();
  }, []);

  // Calculate zone-based delivery fee when address changes
  useEffect(() => {
    try {
      const currentAddress = addresses.find(a => a.id === selectedAddressId);
      const defaultFee = settings?.defaultDeliveryFee || 15;
      const result = matchDeliveryZone(currentAddress, zones, defaultFee);
      setZoneDeliveryFee(result.zoneDeliveryFee);
      setMatchedZone(result.matchedZone);
    } catch (err) {
      console.error('Error calculating delivery zone:', err);
      setZoneDeliveryFee(settings?.defaultDeliveryFee || 15);
      setMatchedZone(null);
    }
  }, [selectedAddressId, addresses, zones, settings]);

  if (items.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center px-4" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            {t("basket.empty")}
          </h1>
          <button
            onClick={() => navigate("/products")}
            className="btn-primary mt-4"
          >
            {t("basket.continueShopping")}
          </button>
        </div>
      </div>
    );
  }

  const selectedAddress = addresses.find(a => a.id === selectedAddressId);

  const handlePaymentMethodSelect = (method: PaymentMethod) => {
    setPaymentMethod(method);
  };

  // Get selected delivery time slot info for order
  const getSelectedDeliverySlotInfoLocal = (): string => {
    return getSelectedDeliverySlotInfo(deliveryDates, selectedDateIndex, selectedTimeSlotId);
  };

  const handleCardPayment = () => {
    if (!selectedAddressId) {
      setError(language === "ar" ? "يرجى اختيار عنوان التوصيل" : "Please select or add a delivery address");
      return;
    }
    // Skip time slot validation for express delivery
    if (!isExpressDelivery && !selectedTimeSlotId) {
      setError(language === "ar" ? "يرجى اختيار موعد التوصيل المفضل" : "Please select a preferred delivery time slot");
      return;
    }
    setIsProcessing(true);
    const deliverySlotInfo = isExpressDelivery
      ? getExpressDeliverySlotInfo(language)
      : getSelectedDeliverySlotInfoLocal();
    const deliveryDate = getLocalizedDeliveryDate(isExpressDelivery, language, deliveryDates, selectedDateIndex);
    const deliveryTime = getLocalizedDeliveryTime(isExpressDelivery, language, deliveryDates, selectedDateIndex, selectedTimeSlotId);

    navigate("/payment/card", {
      state: {
        addressId: selectedAddressId,
        deliveryTimeSlot: deliverySlotInfo,
        deliveryDate: deliveryDate,
        deliveryTime: deliveryTime,
        promoCode: promoApplied?.code,
        discountAmount: discountAmount,
        isExpressDelivery: isExpressDelivery,
        expressDeliveryFee: isExpressDelivery ? expressDeliveryFee : 0,
        zoneDeliveryFee: zoneDeliveryFee,
        driverTip: driverTip,
      }
    });
  };

  const handleOpenAddModal = () => {
    setEditingAddress(null);
    setAddressForm({
      ...EMPTY_ADDRESS_FORM,
      fullName: `${user?.firstName || ""} ${user?.familyName || ""}`.trim(),
      mobile: user?.mobile || "",
      emirate: user?.emirate || "",
    });
    setShowAddressModal(true);
  };

  const handleOpenEditModal = (address: Address) => {
    setEditingAddress(address);
    setAddressForm({
      label: address.label,
      fullName: address.fullName,
      mobile: address.mobile,
      emirate: address.emirate,
      area: address.area,
      street: address.street,
      building: address.building,
      floor: address.floor || "",
      apartment: address.apartment || "",
      isDefault: address.isDefault,
      latitude: address.latitude,
      longitude: address.longitude,
    });
    setShowAddressModal(true);
  };

  const handleCloseModal = () => {
    setShowAddressModal(false);
    setEditingAddress(null);
    setAddressForm(EMPTY_ADDRESS_FORM);
  };

  const handleLocationSelect = (lat: number, lng: number, formattedAddress?: string) => {
    setAddressForm(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng,
    }));

    // Optionally auto-fill address fields from geocoded address
    if (formattedAddress) {
      // You could parse the address here to auto-fill fields
      console.log("Selected location:", formattedAddress);
    }
  };

  const handleSaveAddress = async () => {
    if (!user?.id) return;

    // Validation
    if (!addressForm.fullName || !addressForm.mobile || !addressForm.emirate ||
      !addressForm.area || !addressForm.street || !addressForm.building) {
      setError("Please fill in all required fields");
      return;
    }

    // Validate location
    if (!addressForm.latitude || !addressForm.longitude) {
      setError("Please select your location on the map");
      return;
    }

    setIsSavingAddress(true);
    setError(null);

    try {
      if (editingAddress) {
        // Update existing address using shared addresses API
        const response = await addressesApi.update(user.id, editingAddress.id, {
          label: addressForm.label,
          fullName: addressForm.fullName,
          mobile: addressForm.mobile,
          emirate: addressForm.emirate,
          area: addressForm.area,
          street: addressForm.street,
          building: addressForm.building,
          floor: addressForm.floor || undefined,
          apartment: addressForm.apartment || undefined,
          isDefault: addressForm.isDefault,
          latitude: addressForm.latitude,
          longitude: addressForm.longitude,
        });

        if (response.success && response.data) {
          // Update local state
          const updatedAddresses = addresses.map(a => a.id === editingAddress.id ? response.data! : a);
          setAddresses(updatedAddresses);
          handleCloseModal();
        } else {
          setError(response.error || "Failed to update address");
        }
      } else {
        // Create new address using shared addresses API
        const response = await addressesApi.create(user.id, {
          label: addressForm.label,
          fullName: addressForm.fullName,
          mobile: addressForm.mobile,
          emirate: addressForm.emirate,
          area: addressForm.area,
          street: addressForm.street,
          building: addressForm.building,
          floor: addressForm.floor || undefined,
          apartment: addressForm.apartment || undefined,
          isDefault: addressForm.isDefault || addresses.length === 0,
          latitude: addressForm.latitude,
          longitude: addressForm.longitude,
        });

        if (response.success && response.data) {
          // Add to local state and select it
          const updatedAddresses = [...addresses, response.data!];
          setAddresses(updatedAddresses);
          setSelectedAddressId(response.data.id);
          handleCloseModal();
        } else {
          setError(response.error || "Failed to create address");
        }
      }
    } catch (err: any) {
      console.error("Address save error:", err);
      setError(err?.message || "Network error. Please try again.");
    }

    setIsSavingAddress(false);
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!confirm("Are you sure you want to delete this address?")) return;
    if (!user?.id) return;

    try {
      // Delete using shared addresses API
      const response = await addressesApi.delete(user.id, addressId);
      if (response.success) {
        const updatedAddresses = addresses.filter(a => a.id !== addressId);
        setAddresses(updatedAddresses);
        if (selectedAddressId === addressId) {
          setSelectedAddressId(updatedAddresses[0]?.id || null);
        }
      } else {
        setError(response.error || "Failed to delete address");
      }
    } catch (err: any) {
      console.error("Address delete error:", err);
      setError(err?.message || "Network error. Please try again.");
    }
  };

  const handleCODPayment = async () => {
    if (!selectedAddressId) {
      setError(language === "ar" ? "يرجى اختيار عنوان التوصيل" : "Please select or add a delivery address");
      return;
    }

    // Skip time slot validation for express delivery
    if (!isExpressDelivery && !selectedTimeSlotId) {
      setError(language === "ar" ? "يرجى اختيار موعد التوصيل المفضل" : "Please select a preferred delivery time slot");
      return;
    }

    setIsProcessing(true);
    setError(null);

    // Build delivery notes with time slot or express delivery
    const deliverySlotInfo = isExpressDelivery
      ? getExpressDeliverySlotInfo(language)
      : getSelectedDeliverySlotInfoLocal();
    const deliveryNotes = `Preferred Delivery Time: ${deliverySlotInfo}`;

    try {
      // Create order in backend
      const response = await ordersApi.create({
        userId: user?.id || "",
        items: items.map((item) => {
          const productId = resolveProductId(item);
          return {
            productId,
            quantity: item.quantity,
            unitPrice: item.price, // Send the price from basket (already has discounts applied)
            notes: item.notes,
          };
        }),
        addressId: selectedAddressId,
        // Also send full address data as fallback for cases where addressId is not on server
        deliveryAddress: selectedAddress ? {
          fullName: selectedAddress.fullName,
          mobile: selectedAddress.mobile,
          emirate: selectedAddress.emirate,
          area: selectedAddress.area,
          street: selectedAddress.street,
          building: selectedAddress.building || undefined,
          floor: selectedAddress.floor || undefined,
          apartment: selectedAddress.apartment || undefined,
          latitude: selectedAddress.latitude ?? undefined,
          longitude: selectedAddress.longitude ?? undefined,
        } : undefined,
        paymentMethod: "cod",
        deliveryNotes: deliveryNotes,
        discountCode: promoApplied?.code,
        discountAmount: discountAmount,
        deliveryFee: deliveryFeeTotal,
        isExpressDelivery: isExpressDelivery,
        driverTip: driverTip,
        // Send calculated totals from checkout
        subtotal: adjustedSubtotal,
        vatAmount: adjustedVat,
        total: adjustedTotal,
      });

      if (response.success && response.data) {
        // Notifications are now created server-side for reliability across all devices

        // Generate TAX invoice using server-calculated values for accuracy
        const invoiceNumber = generateInvoiceNumber(response.data.orderNumber);
        const orderData = response.data;

        const invoiceData: InvoiceData = {
          invoiceNumber,
          orderNumber: orderData.orderNumber,
          date: new Date().toLocaleDateString("en-AE", {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          customerName: orderData.customerName || selectedAddress?.fullName || "Customer",
          customerMobile: orderData.customerMobile || selectedAddress?.mobile || user?.mobile || "",
          customerAddress: orderData.deliveryAddress
            ? `${orderData.deliveryAddress.building}, ${orderData.deliveryAddress.street}, ${orderData.deliveryAddress.area}, ${orderData.deliveryAddress.emirate}`
            : (selectedAddress
              ? `${selectedAddress.building}, ${selectedAddress.street}, ${selectedAddress.area}, ${selectedAddress.emirate}`
              : ""),
          // Use local basket items since API response doesn't include full item details
          items: items.map((item) => ({
            name: item.name,
            nameAr: item.nameAr,
            quantity: item.quantity,
            unitPrice: item.price,
            totalPrice: item.price * item.quantity,
          })),
          subtotal: orderData.subtotal || adjustedSubtotal,
          discount: (orderData.discount || discountAmount) > 0 ? (orderData.discount || discountAmount) : undefined,
          discountCode: orderData.discountCode || promoApplied?.code,
          vatRate: 5,
          vatAmount: orderData.vatAmount || adjustedVat,
          deliveryFee: (orderData.deliveryFee || deliveryFeeTotal) > 0 ? (orderData.deliveryFee || deliveryFeeTotal) : undefined,
          isExpressDelivery: isExpressDelivery,
          deliveryDate: getLocalizedDeliveryDate(isExpressDelivery, language, deliveryDates, selectedDateIndex) || undefined,
          deliveryTime: getLocalizedDeliveryTime(isExpressDelivery, language, deliveryDates, selectedDateIndex, selectedTimeSlotId) || undefined,
          driverTip: driverTip > 0 ? driverTip : undefined,
          total: orderData.total || adjustedTotal,
          paymentMethod: "cod",
        };

        // Send TAX invoice notification to the user
        addNotification(createDetailedInvoiceNotification(invoiceData));

        // Clear basket after successful order
        clearBasket();
        alert(
          `Order ${response.data.orderNumber} placed successfully! Our team will contact you within 2 hours to confirm delivery.\n\nYour TAX invoice (${invoiceNumber}) has been sent to your notifications.`
        );
        navigate("/products");
      } else {
        setError(response.error || "Failed to create order. Please try again.");
      }
    } catch (err: any) {
      console.error("Order creation error:", err);
      setError(err?.message || "Network error. Please try again.");
    }

    setIsProcessing(false);
  };

  // Apple Pay / Google Pay handler using Payment Request API
  const handleDigitalWalletPayment = async (method: "apple_pay" | "google_pay") => {
    if (!selectedAddressId) {
      setError(language === "ar" ? "يرجى اختيار عنوان التوصيل" : "Please select or add a delivery address");
      return;
    }

    if (!isExpressDelivery && !selectedTimeSlotId) {
      setError(language === "ar" ? "يرجى اختيار موعد التوصيل المفضل" : "Please select a preferred delivery time slot");
      return;
    }

    // For now, redirect to card payment page with digital wallet info
    // Full Payment Request API integration requires merchant account setup
    const methodName = method === "apple_pay" ? "Apple Pay" : "Google Pay";
    alert(
      language === "ar"
        ? `${methodName} قيد الإعداد. سيتم توجيهك إلى صفحة الدفع.`
        : `${methodName} is being set up. You'll be redirected to the payment page.`
    );

    // Redirect to card payment with the digital wallet method stored
    const deliverySlotInfo = isExpressDelivery
      ? getExpressDeliverySlotInfo(language)
      : getSelectedDeliverySlotInfoLocal();
    const deliveryDate = getLocalizedDeliveryDate(isExpressDelivery, language, deliveryDates, selectedDateIndex);
    const deliveryTime = getLocalizedDeliveryTime(isExpressDelivery, language, deliveryDates, selectedDateIndex, selectedTimeSlotId);

    navigate("/payment/card", {
      state: {
        addressId: selectedAddressId,
        deliveryTimeSlot: deliverySlotInfo,
        deliveryDate: deliveryDate,
        deliveryTime: deliveryTime,
        promoCode: promoApplied?.code,
        discountAmount: discountAmount,
        isExpressDelivery: isExpressDelivery,
        expressDeliveryFee: isExpressDelivery ? expressDeliveryFee : 0,
        zoneDeliveryFee: zoneDeliveryFee,
        driverTip: driverTip,
        paymentMethod: method, // Pass the digital wallet method
      }
    });
  };

  const handleApplePayment = () => handleDigitalWalletPayment("apple_pay");
  const handleGooglePayment = () => handleDigitalWalletPayment("google_pay");

  return (
    <div className="py-6 sm:py-12 px-3 sm:px-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto">
        {/* Progress Indicator */}
        <div className="mb-6 sm:mb-8 flex justify-center">
          <div className="flex items-center gap-3 sm:gap-8">
            <div className="text-center">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-muted text-foreground font-bold text-sm sm:text-base flex items-center justify-center mb-1 sm:mb-2">
                ✓
              </div>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{t("payment.progressBasket")}</p>
            </div>
            <div className="w-6 sm:w-12 h-1 bg-muted" />
            <div className="text-center">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary text-primary-foreground font-bold text-sm sm:text-base flex items-center justify-center mb-1 sm:mb-2">
                2
              </div>
              <p className="text-[10px] sm:text-xs text-foreground font-semibold">{t("checkout.title")}</p>
            </div>
            <div className="w-6 sm:w-12 h-1 bg-muted" />
            <div className="text-center">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-muted text-muted-foreground font-bold text-sm sm:text-base flex items-center justify-center mb-1 sm:mb-2">
                3
              </div>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{isRTL ? 'التأكيد' : 'Confirmation'}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-8">
          {/* Checkout Content */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-8">
            {/* Error Display */}
            {error && (
              <div className="bg-destructive/10 border border-destructive text-destructive px-3 sm:px-4 py-2 sm:py-3 rounded-lg text-xs sm:text-sm">
                {error}
              </div>
            )}

            <AddressStep
              isRTL={isRTL}
              t={t}
              addresses={addresses}
              selectedAddressId={selectedAddressId}
              setSelectedAddressId={setSelectedAddressId}
              isLoadingAddresses={isLoadingAddresses}
              handleOpenAddModal={handleOpenAddModal}
              handleOpenEditModal={handleOpenEditModal}
              handleDeleteAddress={handleDeleteAddress}
              setViewingAddress={setViewingAddress}
              showAddressModal={showAddressModal}
              viewingAddress={viewingAddress}
              editingAddress={editingAddress}
              addressForm={addressForm}
              setAddressForm={setAddressForm}
              handleCloseModal={handleCloseModal}
              handleSaveAddress={handleSaveAddress}
              handleLocationSelect={handleLocationSelect}
              isSavingAddress={isSavingAddress}
            />

            <DeliverySlotStep
              language={language}
              isRTL={isRTL}
              t={t}
              deliveryDates={deliveryDates}
              selectedDateIndex={selectedDateIndex}
              setSelectedDateIndex={setSelectedDateIndex}
              selectedTimeSlotId={selectedTimeSlotId}
              setSelectedTimeSlotId={setSelectedTimeSlotId}
              isExpressDelivery={isExpressDelivery}
              setIsExpressDelivery={setIsExpressDelivery}
              expressEnabled={expressEnabled}
              expressHours={expressHours}
              expressDeliveryFee={expressDeliveryFee}
              getSelectedDeliverySlotInfo={getSelectedDeliverySlotInfoLocal}
              driverTip={driverTip}
              setDriverTip={setDriverTip}
              tipOptions={tipOptions}
            />

            <PaymentStep
              language={language}
              isRTL={isRTL}
              t={t}
              paymentMethod={paymentMethod}
              handlePaymentMethodSelect={handlePaymentMethodSelect}
              isProcessing={isProcessing}
              selectedAddressId={selectedAddressId}
              isExpressDelivery={isExpressDelivery}
              selectedTimeSlotId={selectedTimeSlotId}
              handleCardPayment={handleCardPayment}
              handleApplePayment={handleApplePayment}
              handleGooglePayment={handleGooglePayment}
              handleCODPayment={handleCODPayment}
            />
          </div>

          <OrderSummary
            language={language}
            isRTL={isRTL}
            t={t}
            navigate={navigate}
            selectedAddress={selectedAddress}
            items={items}
            getItemName={getItemName}
            formatWeightDisplay={formatWeightDisplay}
            promoCode={promoCode}
            setPromoCode={setPromoCode}
            promoApplied={promoApplied}
            promoError={promoError}
            isApplyingPromo={isApplyingPromo}
            handleApplyPromo={handleApplyPromo}
            handleRemovePromo={handleRemovePromo}
            subtotal={subtotal}
            discountAmount={discountAmount}
            adjustedVat={adjustedVat}
            isExpressDelivery={isExpressDelivery}
            expressDeliveryFee={expressDeliveryFee}
            zoneDeliveryFee={zoneDeliveryFee}
            matchedZone={matchedZone}
            driverTip={driverTip}
            adjustedTotal={adjustedTotal}
          />
        </div>
      </div>
    </div>
  );
}
