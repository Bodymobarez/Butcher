import type { Address, DeliveryZone } from "@shared/api";

export type PaymentMethod = "card" | "cod" | "apple_pay" | "google_pay" | null;

export interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  label: string;
  labelAr: string;
}

export interface DeliveryDate {
  date: Date;
  dayLabel: string;
  dayLabelAr: string;
  dateLabel: string;
  dateLabelAr: string;
  slots: TimeSlot[];
}

export interface AddressFormData {
  label: string;
  fullName: string;
  mobile: string;
  emirate: string;
  area: string;
  street: string;
  building: string;
  floor: string;
  apartment: string;
  isDefault: boolean;
  latitude?: number;
  longitude?: number;
}

export interface PromoApplied {
  code: string;
  discount: number;
  type: "percent" | "fixed";
  maxDiscount?: number;
}

export const EMPTY_ADDRESS_FORM: AddressFormData = {
  label: "Home",
  fullName: "",
  mobile: "",
  emirate: "",
  area: "",
  street: "",
  building: "",
  floor: "",
  apartment: "",
  isDefault: false,
  latitude: undefined,
  longitude: undefined,
};

// Generate time slots for delivery
export const generateTimeSlots = (): TimeSlot[] => [
  { id: "morning", startTime: "09:00", endTime: "12:00", label: "Morning (9 AM - 12 PM)", labelAr: "صباحاً (9 ص - 12 م)" },
  { id: "afternoon", startTime: "12:00", endTime: "15:00", label: "Afternoon (12 PM - 3 PM)", labelAr: "ظهراً (12 م - 3 م)" },
  { id: "evening", startTime: "15:00", endTime: "18:00", label: "Evening (3 PM - 6 PM)", labelAr: "مساءً (3 م - 6 م)" },
  { id: "night", startTime: "18:00", endTime: "21:00", label: "Night (6 PM - 9 PM)", labelAr: "ليلاً (6 م - 9 م)" },
];

// Generate delivery dates (today + next 6 days)
export const generateDeliveryDates = (): DeliveryDate[] => {
  const dates: DeliveryDate[] = [];
  const today = new Date();
  const currentHour = today.getHours();

  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const dayNamesAr = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthNamesAr = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);

    const isToday = i === 0;
    const isTomorrow = i === 1;

    // Filter available slots for today based on current time
    let availableSlots = generateTimeSlots();
    if (isToday) {
      availableSlots = availableSlots.filter(slot => {
        const slotStartHour = parseInt(slot.startTime.split(":")[0]);
        // Only show slots that start at least 2 hours from now
        return slotStartHour > currentHour + 2;
      });
    }

    // Skip days with no available slots
    if (availableSlots.length === 0) continue;

    dates.push({
      date,
      dayLabel: isToday ? "Today" : isTomorrow ? "Tomorrow" : dayNames[date.getDay()],
      dayLabelAr: isToday ? "اليوم" : isTomorrow ? "غداً" : dayNamesAr[date.getDay()],
      dateLabel: `${monthNames[date.getMonth()]} ${date.getDate()}`,
      dateLabelAr: `${date.getDate()} ${monthNamesAr[date.getMonth()]}`,
      slots: availableSlots,
    });
  }

  return dates;
};

/** Calculate discount amount (matching server logic with maxDiscount cap) */
export function calculateDiscountAmount(
  promoApplied: PromoApplied | null,
  subtotal: number
): number {
  if (!promoApplied) return 0;
  return promoApplied.type === "percent"
    ? Math.round(Math.min(
      subtotal * (promoApplied.discount / 100),
      promoApplied.maxDiscount ?? Infinity
    ) * 100) / 100
    : Math.round(promoApplied.discount * 100) / 100;
}

export interface ZoneMatchResult {
  zoneDeliveryFee: number;
  matchedZone: DeliveryZone | null;
}

/** Find matching delivery zone for an address and return fee */
export function matchDeliveryZone(
  currentAddress: Address | undefined,
  zones: DeliveryZone[],
  defaultDeliveryFee: number
): ZoneMatchResult {
  if (!currentAddress) {
    return { zoneDeliveryFee: defaultDeliveryFee, matchedZone: null };
  }

  if (zones.length === 0) {
    return { zoneDeliveryFee: defaultDeliveryFee, matchedZone: null };
  }

  const zone = zones.find((z) => {
    try {
      const emirateMatch = z.emirate?.toLowerCase() === currentAddress.emirate?.toLowerCase();
      // Handle both array and string (JSON) formats for areas
      let areasArray: string[] = [];
      if (Array.isArray(z.areas)) {
        areasArray = z.areas;
      } else if (typeof z.areas === "string") {
        try {
          areasArray = JSON.parse(z.areas);
        } catch {
          areasArray = [];
        }
      }
      const areaMatch = areasArray.some((a: string) =>
        a?.toLowerCase()?.includes(currentAddress.area?.toLowerCase() || "") ||
        (currentAddress.area?.toLowerCase() || "").includes(a?.toLowerCase() || "")
      );
      return emirateMatch && areaMatch;
    } catch {
      return false;
    }
  });

  if (zone) {
    return {
      zoneDeliveryFee: Number(zone.deliveryFee) || defaultDeliveryFee,
      matchedZone: zone,
    };
  }

  // Fallback: try to match just by emirate
  const emirateZone = zones.find((z) =>
    z.emirate?.toLowerCase() === currentAddress.emirate?.toLowerCase()
  );
  if (emirateZone) {
    return {
      zoneDeliveryFee: Number(emirateZone.deliveryFee) || defaultDeliveryFee,
      matchedZone: emirateZone,
    };
  }

  return { zoneDeliveryFee: defaultDeliveryFee, matchedZone: null };
}

/** Build human-readable delivery slot info string for an order */
export function getSelectedDeliverySlotInfo(
  deliveryDates: DeliveryDate[],
  selectedDateIndex: number | null,
  selectedTimeSlotId: string | null
): string {
  if (selectedDateIndex === null || !selectedTimeSlotId) return "";
  const selectedDate = deliveryDates[selectedDateIndex];
  const selectedSlot = selectedDate?.slots.find(s => s.id === selectedTimeSlotId);
  if (!selectedDate || !selectedSlot) return "";

  const dateStr = selectedDate.date.toLocaleDateString("en-AE", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return `${dateStr}, ${selectedSlot.label}`;
}

export function getLocalizedDeliveryDate(
  isExpressDelivery: boolean,
  language: string,
  deliveryDates: DeliveryDate[],
  selectedDateIndex: number | null
): string {
  if (isExpressDelivery) {
    return language === "ar" ? "اليوم" : "Today";
  }
  if (selectedDateIndex === null) return "";
  return deliveryDates[selectedDateIndex].date.toLocaleDateString(
    language === "ar" ? "ar-AE" : "en-AE",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" }
  );
}

export function getLocalizedDeliveryTime(
  isExpressDelivery: boolean,
  language: string,
  deliveryDates: DeliveryDate[],
  selectedDateIndex: number | null,
  selectedTimeSlotId: string | null
): string {
  if (isExpressDelivery) {
    return language === "ar" ? "توصيل سريع (خلال 3 ساعات)" : "Express (Within 3 hours)";
  }
  if (!selectedTimeSlotId || selectedDateIndex === null) return "";
  const slot = deliveryDates[selectedDateIndex]?.slots.find(s => s.id === selectedTimeSlotId);
  return language === "ar" ? (slot?.labelAr || "") : (slot?.label || "");
}

export function getExpressDeliverySlotInfo(language: string): string {
  return language === "ar" ? "توصيل سريع - خلال 3 ساعات" : "Express Delivery - Within 3 hours";
}

/** Extract original product ID from a basket item (strips timestamp suffix if needed) */
export function resolveProductId(item: { id: string; productId?: string }): string {
  let productId = item.productId;
  if (!productId) {
    // Check if ID ends with a timestamp (13+ digit number after last underscore)
    const timestampMatch = item.id.match(/^(.+)_(\d{13,})$/);
    if (timestampMatch) {
      productId = timestampMatch[1]; // Everything before the timestamp
    } else {
      productId = item.id; // Use as-is
    }
  }
  return productId;
}
