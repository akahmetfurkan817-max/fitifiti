import type { EmergencyCategory, PaymentMethod, PlatformType } from "./types";

export const PLATFORM_META: Record<
  PlatformType,
  { label: string; short: string; bg: string; text: string; hex: string }
> = {
  YEMEKSEPETI: {
    label: "Yemeksepeti",
    short: "Y",
    bg: "bg-pink-600",
    text: "text-white",
    hex: "#db2777",
  },
  GETIR: {
    label: "Getir Yemek",
    short: "G",
    bg: "bg-purple-700",
    text: "text-white",
    hex: "#7e22ce",
  },
  TRENDYOL: {
    label: "Trendyol Yemek",
    short: "T",
    bg: "bg-orange-500",
    text: "text-white",
    hex: "#f97316",
  },
  MIGROS: {
    label: "Migros Yemek",
    short: "M",
    bg: "bg-amber-500",
    text: "text-white",
    hex: "#f59e0b",
  },
  CUSTOM_API: {
    label: "Birleşik API",
    short: "A",
    bg: "bg-sky-600",
    text: "text-white",
    hex: "#0284c7",
  },
  MANUAL: {
    label: "Manuel",
    short: "F",
    bg: "bg-slate-700",
    text: "text-white",
    hex: "#334155",
  },
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Nakit",
  CARD: "Kapıda Kart",
  ONLINE: "Online",
  MEAL_CARD: "Yemek Kartı",
  ONLINE_MEAL: "Online Y.K.",
  OTHER: "Diğer",
};

export const EMERGENCY_CATEGORY_LABELS: Record<EmergencyCategory, string> = {
  ACCIDENT: "Kaza",
  BREAKDOWN: "Motor / Araç Arızası",
  RESTAURANT: "Restoran Sorunu",
  CUSTOMER: "Müşteri Sorunu",
  OTHER: "Diğer",
};

export function formatTRY(amount: number): string {
  return (
    new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount) + " TL"
  );
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
