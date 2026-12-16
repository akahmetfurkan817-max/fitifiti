import type { IntegrationConfig, PaymentMethod, PlatformType } from "./types";

export interface HesapKuryeConfig {
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
  restaurantId: string;
  modposRestaurantId: number;
  modposProjectId: number;
  modposToken: string;
  printUsername: string;
  printPassword: string;
}

function cleanVal(v: string | undefined | null): string {
  if (!v) return "";
  return v.trim().replace(/^["']+|["']+$/g, "").trim();
}

export function resolveHesapKuryeConfig(
  integrations?: IntegrationConfig[]
): HesapKuryeConfig {
  const custom = integrations?.find((i) => i.id === "CUSTOM_API");
  return {
    apiUrl: (
      cleanVal(process.env.HESAPKURYE_API_URL) ||
      cleanVal(custom?.apiUrl) ||
      "https://api.hesapkurye.com"
    ).replace(/\/+$/, ""),
    apiKey: cleanVal(process.env.HESAPKURYE_API_KEY) || cleanVal(custom?.apiKey),
    apiSecret: cleanVal(process.env.HESAPKURYE_API_SECRET) || cleanVal(custom?.apiSecret),
    restaurantId:
      cleanVal(process.env.HESAPKURYE_RESTAURANT_ID) || cleanVal(custom?.vendorId),
    modposRestaurantId: Number(cleanVal(process.env.HESAPKURYE_MODPOS_RESTAURANT_ID) || 2314),
    modposProjectId: Number(cleanVal(process.env.HESAPKURYE_MODPOS_PROJECT_ID) || 3),
    modposToken: cleanVal(process.env.HESAPKURYE_MODPOS_TOKEN),
    printUsername: cleanVal(process.env.HESAPKURYE_PRINT_USERNAME),
    printPassword: cleanVal(process.env.HESAPKURYE_PRINT_PASSWORD),
  };
}

export function mapHesapKuryePayment(
  methodIdOrName: number | string | undefined | null
): PaymentMethod {
  if (typeof methodIdOrName === "number") {
    if (methodIdOrName === 7) return "CASH";
    if (methodIdOrName === 8) return "CARD";
    if ([9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 30, 31, 32, 33, 34, 35, 36, 54, 55, 56].includes(methodIdOrName)) {
      return "ONLINE";
    }
    if ([20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 45, 46, 47, 48, 49, 50, 51, 52, 53].includes(methodIdOrName)) {
      return "MEAL_CARD";
    }
    if ([37, 38, 39, 41, 42, 43].includes(methodIdOrName)) {
      return "ONLINE_MEAL";
    }
    return "OTHER";
  }

  const raw = String(methodIdOrName || "").toUpperCase();
  if (raw.includes("NAKIT") || raw.includes("NAKİT") || raw.includes("CASH")) return "CASH";
  if (raw.includes("KARTI") && raw.includes("ONLINE")) return "ONLINE_MEAL";
  if (
    raw.includes("MULTINET") ||
    raw.includes("SODEXO") ||
    raw.includes("TICKET") ||
    raw.includes("EDENRED") ||
    raw.includes("SETCARD") ||
    raw.includes("METROPOL") ||
    raw.includes("PLUXEE") ||
    raw.includes("YEMEK")
  ) {
    return raw.includes("ONLINE") ? "ONLINE_MEAL" : "MEAL_CARD";
  }
  if (raw.includes("KREDI") || raw.includes("KREDİ") || raw.includes("CARD") || raw.includes("POS")) {
    return "CARD";
  }
  if (raw.includes("ONLINE") || raw.includes("ODEME") || raw.includes("ÖDEME")) {
    return "ONLINE";
  }
  return "ONLINE";
}

export function mapHesapKuryePlatform(
  rawSource: string | undefined | null,
  paymentName?: string | null
): PlatformType {
  const combined = `${rawSource || ""} ${paymentName || ""}`.toUpperCase();
  if (combined.includes("TRENDYOL")) return "TRENDYOL";
  if (combined.includes("YEMEKSEPET") || combined.includes("YS")) return "YEMEKSEPETI";
  if (combined.includes("GETIR") || combined.includes("GETİR")) return "GETIR";
  if (combined.includes("MIGROS") || combined.includes("MİGROS")) return "MIGROS";
  return "CUSTOM_API";
}

export async function checkHesapKuryeCredentials(cfg: HesapKuryeConfig) {
  const apiKey = cleanVal(cfg.apiKey);
  const apiSecret = cleanVal(cfg.apiSecret);
  const restaurantId = cleanVal(cfg.restaurantId);

  if (!apiKey || !apiSecret || !restaurantId) {
    const missing: string[] = [];
    if (!apiKey) missing.push("HESAPKURYE_API_KEY");
    if (!apiSecret) missing.push("HESAPKURYE_API_SECRET");
    if (!restaurantId) missing.push("HESAPKURYE_RESTAURANT_ID");
    return {
      ok: false,
      error: `Eksik anahtar: ${missing.join(", ")} (Vercel'e eklediyseniz Redeploy yapmanız gerekir).`,
      restaurantLabel: null as string | null,
    };
  }

  const res = await fetch(`${cfg.apiUrl}/OutSource/check-credential`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      ApiKey: apiKey,
      ApiSecret: apiSecret,
      RestaurantID: restaurantId,
    }),
    cache: "no-store",
  });

  const text = await res.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // plain text
  }

  if (!res.ok) {
    const detail = typeof parsed === "string" ? parsed : JSON.stringify(parsed);
    return {
      ok: false,
      status: res.status,
      error: `HesapKurye (${res.status}): ${detail} [KeyLen=${apiKey.length}, SecretLen=${apiSecret.length}, RestIdLen=${restaurantId.length}]`,
      restaurantLabel: null as string | null,
    };
  }

  return {
    ok: true,
    status: res.status,
    restaurantLabel: typeof parsed === "string" ? parsed : JSON.stringify(parsed),
  };
}

export async function fetchHesapKuryePaymentMethods(cfg: HesapKuryeConfig) {
  const res = await fetch(`${cfg.apiUrl}/OutSource/GetPaymentMethods`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ApiKey: cfg.apiKey,
      ApiSecret: cfg.apiSecret,
      RestaurantID: cfg.restaurantId,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    return { ok: false, methods: [] as Array<{ PaymentMethod: number; PaymentName: string }> };
  }

  const data = (await res.json()) as Array<{ PaymentMethod: number; PaymentName: string }>;
  return { ok: true, methods: Array.isArray(data) ? data : [] };
}

export async function fetchModposPackages(cfg: HesapKuryeConfig, days = 1) {
  const url = `${cfg.apiUrl}/Modpos/GetPackages?day=${encodeURIComponent(days)}&projectID=${encodeURIComponent(cfg.modposProjectId)}`;
  const headers: Record<string, string> = {};
  if (cfg.modposToken) {
    headers["Authorization"] = `Bearer ${cfg.modposToken}`;
    headers["Token"] = cfg.modposToken;
  }

  const res = await fetch(url, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    return { ok: false, status: res.status, packages: [] as Record<string, unknown>[] };
  }

  const data = await res.json();
  const list: Record<string, unknown>[] = Array.isArray(data) ? data : [];
  // Filter to our restaurant if items carry RestoranID / RestaurantID
  const filtered = list.filter((pkg) => {
    const rid = pkg.RestoranID ?? pkg.RestaurantID ?? pkg.restoranID ?? pkg.restaurantId;
    if (rid === undefined || rid === null) return true;
    return Number(rid) === cfg.modposRestaurantId || String(rid) === cfg.restaurantId;
  });

  return { ok: true, status: res.status, packages: filtered };
}

export interface HesapKuryeRestaurant {
  ID: number;
  FullName: string;
  Email?: string;
  Phone?: string;
  Address?: string;
}

const UNYE_REGEX =
  /Ünye|Unye|ÜNYE|UNYE|Kaledere|Kaladere|Liseler|Akkuş|Niksar|Çınarlık|Gölevi|Burunucu|52300/i;

export async function fetchUnyeRestaurants(cfg: HesapKuryeConfig) {
  const url = `${cfg.apiUrl}/Modpos/GetRestaurants?projectID=${encodeURIComponent(cfg.modposProjectId)}`;
  const headers: Record<string, string> = {};
  if (cfg.modposToken) {
    headers["Authorization"] = `Bearer ${cfg.modposToken}`;
    headers["Token"] = cfg.modposToken;
  }

  const res = await fetch(url, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    return { ok: false, status: res.status, restaurants: [] as HesapKuryeRestaurant[] };
  }

  const data = (await res.json()) as HesapKuryeRestaurant[];
  const list = Array.isArray(data) ? data : [];

  const unye = list.filter((r) => {
    const addr = r.Address || "";
    const name = r.FullName || "";
    const phone = r.Phone || "";
    if (/Akdeniz|Erzincan|Bursa|Malatya|Edirne|Trabzon|Gemlik/i.test(addr)) return false;
    return UNYE_REGEX.test(addr) || UNYE_REGEX.test(name) || /^0?452/.test(phone);
  });

  return { ok: true, status: res.status, restaurants: unye };
}

export async function fetchOutSourcePackage(
  cfg: HesapKuryeConfig,
  remoteOrderNumber: string
) {
  const res = await fetch(`${cfg.apiUrl}/OutSource/GetPackage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ApiKey: cfg.apiKey,
      ApiSecret: cfg.apiSecret,
      RestaurantID: cfg.restaurantId,
      remoteOrderNumber,
    }),
    cache: "no-store",
  });

  const text = await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // ignore
  }
  return { ok: res.ok, status: res.status, data };
}

export async function updateHesapKuryeStatus(
  cfg: HesapKuryeConfig,
  input: {
    remoteOrderNumber: string;
    status: string;
    integrationType?: number;
    userName?: string;
  }
) {
  const res = await fetch(`${cfg.apiUrl}/Outsource/UpdateStatus`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      IntegrationType: input.integrationType ?? 1,
      RemoteOrderNumber: input.remoteOrderNumber,
      Status: input.status,
      user_name: input.userName || cfg.printUsername || "geliyaa-kurye",
    }),
    cache: "no-store",
  });

  const text = await res.text();
  return { ok: res.ok, status: res.status, response: text };
}
