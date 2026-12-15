export type CourierThemeId =
  | "geliyaa_forest"
  | "royal_purple"
  | "classic_navy"
  | "midnight_dark"
  | "emerald_pro"
  | "sunset_crimson";

export interface CourierTheme {
  id: CourierThemeId;
  name: string;
  subtitle: string;
  badge?: string;
  headerGradient: string;
  primary: string;
  accent: string;
  pageBg: string;
  isDark: boolean;
  swatch: [string, string, string];
}

export const COURIER_THEMES: CourierTheme[] = [
  {
    id: "geliyaa_forest",
    name: "Geliyaa Orman & Fındık",
    subtitle: "Geliyaa Kurye resmi orman yeşili ve fındık kehribarı",
    badge: "Resmi Tema",
    headerGradient: "linear-gradient(135deg, #11261C 0%, #1B3B2B 55%, #26533D 100%)",
    primary: "#1B3B2B",
    accent: "#D97706",
    pageBg: "#F4F7F4",
    isDark: false,
    swatch: ["#11261C", "#1B3B2B", "#D97706"],
  },
  {
    id: "royal_purple",
    name: "Mor Gece Premium",
    subtitle: "Asil mor, derin indigo ve altın vurgu",
    headerGradient: "linear-gradient(135deg, #3B0764 0%, #6D28D9 58%, #4C1D95 100%)",
    primary: "#5B21B6",
    accent: "#F59E0B",
    pageBg: "#F6F3FF",
    isDark: false,
    swatch: ["#3B0764", "#6D28D9", "#F59E0B"],
  },
  {
    id: "classic_navy",
    name: "Klasik Lacivert",
    subtitle: "Klasik lacivert ve turuncu",
    headerGradient: "linear-gradient(135deg, #0D47A1 0%, #1565C0 100%)",
    primary: "#0D47A1",
    accent: "#F57C00",
    pageBg: "#F4F7FB",
    isDark: false,
    swatch: ["#0D47A1", "#1565C0", "#F57C00"],
  },
  {
    id: "midnight_dark",
    name: "Gece Sürüşü (Karbon)",
    subtitle: "Göz yormayan koyu mod & nefis kontrast",
    badge: "Gece Modu",
    headerGradient: "linear-gradient(135deg, #0F172A 0%, #1E293B 100%)",
    primary: "#1E293B",
    accent: "#A855F7",
    pageBg: "#0F172A",
    isDark: true,
    swatch: ["#0F172A", "#334155", "#A855F7"],
  },
  {
    id: "emerald_pro",
    name: "Zümrüt Orman",
    subtitle: "Ferah zümrüt yeşili ve sıcak amber",
    headerGradient: "linear-gradient(135deg, #064E3B 0%, #047857 100%)",
    primary: "#047857",
    accent: "#F97316",
    pageBg: "#F1FBF6",
    isDark: false,
    swatch: ["#064E3B", "#047857", "#F97316"],
  },
  {
    id: "sunset_crimson",
    name: "Gün Batımı Bordo",
    subtitle: "Enerjik bordo, vişne ve altın tonları",
    headerGradient: "linear-gradient(135deg, #701A75 0%, #BE185D 55%, #EA580C 100%)",
    primary: "#9D174D",
    accent: "#F59E0B",
    pageBg: "#FFF5F7",
    isDark: false,
    swatch: ["#701A75", "#BE185D", "#EA580C"],
  },
];

export function getCourierTheme(id: string | null | undefined): CourierTheme {
  return (
    COURIER_THEMES.find((t) => t.id === id) || COURIER_THEMES[0] // Default: Mor Gece Premium!
  );
}
