import fs from "fs";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import type {
  AutoDispatchConfig,
  Branch,
  Courier,
  CourierRequest,
  CourierStatus,
  DatabaseState,
  DispatchMode,
  EmergencyCategory,
  IntegrationConfig,
  InvoiceRecord,
  Order,
  OrderStatus,
  PaymentMethod,
  PlatformType,
  RequestType,
  ShiftSlot,
} from "./types";

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "fitifiti-data")
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

const FS_COLLECTION = "fitifiti_app";
const FS_DOC = "main_state";

export function calcDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function createSeedData(): DatabaseState {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
  const today = new Date();
  const addDays = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return formatYMD(d);
  };

  const branches: Branch[] = [
    {
      id: "hk_2314",
      name: "Komagene",
      brand: "Komagene",
      region: "ÜNYE 1",
      address: "Liseler Mah. Akkuş Niksar Cad. 5B, Ünye",
      phone: "05348230581",
      lat: 41.1238,
      lng: 37.2772,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_3277",
      name: "Dükkân Food Beverage",
      brand: "Dükkân Food Beverage",
      region: "ÜNYE 1",
      address: "Kaledere Mah. Orta Çarşı Cad. Orta Cami Yanı No:36, Ünye",
      phone: "05433941292",
      lat: 41.1289,
      lng: 37.2844,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_3272",
      name: "GURME ÜNYE",
      brand: "GURME ÜNYE",
      region: "ÜNYE 1",
      address: "Kaledere Mah. Yenice Sok. No:1, Ünye",
      phone: "05432353410",
      lat: 41.1296,
      lng: 37.2828,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_3900",
      name: "Kaledere Komagene",
      brand: "Komagene",
      region: "ÜNYE 1",
      address: "Akkuş Niksar Cad. No:92, Ünye",
      phone: "05418779930",
      lat: 41.1219,
      lng: 37.2748,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_4580",
      name: "SAF-İ ET",
      brand: "SAF-İ ET",
      region: "ÜNYE 1",
      address: "Kaledere Mah. Hükümet Cad. No:8/B, Ünye",
      phone: "05350538473",
      lat: 41.1281,
      lng: 37.2852,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_1434",
      name: "DİDİ",
      brand: "DİDİ",
      region: "ÜNYE 1",
      address: "Kaledere Mah. Hükümet Cad. No:101/B, Ünye",
      phone: "04523334242",
      lat: 41.1274,
      lng: 37.2861,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_2883",
      name: "Cadde Kokoreç",
      brand: "Cadde Kokoreç",
      region: "ÜNYE 1",
      address: "Kaledere Devlet Sahil Yolu, Ünye",
      phone: "05469602650",
      lat: 41.1322,
      lng: 37.2836,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_3329",
      name: "Köfteci Akif",
      brand: "Köfteci Akif",
      region: "ÜNYE 1",
      address: "Akkuş Niksar Cad. No:35, Ünye",
      phone: "05436758685",
      lat: 41.1246,
      lng: 37.2784,
      feePerDelivery: 45,
      active: true,
    },
    {
      id: "hk_4379",
      name: "Bi Makarna",
      brand: "Bi Makarna",
      region: "ÜNYE 2",
      address: "Çınarlık Mah. Hacıgazi Sok., Ünye",
      phone: "05453500452",
      lat: 41.1192,
      lng: 37.2719,
      feePerDelivery: 50,
      active: true,
    },
    {
      id: "hk_4633",
      name: "PATRON",
      brand: "PATRON",
      region: "ÜNYE 2",
      address: "Gölevi Mah. Devlet Sahilyolu No:889/A, Ünye",
      phone: "04523332233",
      lat: 41.1381,
      lng: 37.2654,
      feePerDelivery: 50,
      active: true,
    },
  ];

  const couriers: Courier[] = [
    {
      id: "cur_isa",
      name: "İsa Kurye",
      username: "isakurye",
      password: "123456",
      phone: "05469147445",
      pin: "1234",
      region: "ÜNYE 1",
      plate: "52 FK 001",
      status: "ONLINE",
      lat: 41.1268,
      lng: 37.2856,
      lastSeenAt: minsAgo(1),
      activeOrderCount: 0,
      deliveredToday: 4,
      earningsPerOrder: 45,
    },
    {
      id: "cur_efe",
      name: "Efe Candemir",
      username: "efe",
      password: "123456",
      phone: "0532 111 22 33",
      pin: "1234",
      region: "ÜNYE 1",
      plate: "52 FK 002",
      status: "ONLINE",
      lat: 41.1294,
      lng: 37.2798,
      lastSeenAt: minsAgo(2),
      activeOrderCount: 0,
      deliveredToday: 11,
      earningsPerOrder: 45,
    },
    {
      id: "cur_abdullah",
      name: "Abdullah Akçay",
      username: "abdullah",
      password: "123456",
      phone: "0533 222 33 44",
      pin: "1234",
      region: "ÜNYE 2",
      plate: "52 FK 003",
      status: "ON_DELIVERY",
      lat: 41.1195,
      lng: 37.2912,
      lastSeenAt: minsAgo(1),
      activeOrderCount: 1,
      deliveredToday: 9,
      earningsPerOrder: 45,
    },
    {
      id: "cur_kerem",
      name: "Kerem Demir",
      username: "kerem",
      password: "123456",
      phone: "0535 444 55 66",
      pin: "1234",
      region: "ÜNYE 1",
      plate: "52 FK 004",
      status: "ON_BREAK",
      lat: 41.1322,
      lng: 37.2841,
      lastSeenAt: minsAgo(8),
      activeOrderCount: 0,
      deliveredToday: 6,
      earningsPerOrder: 45,
    },
  ];

  const orders: Order[] = [];

  const requests: CourierRequest[] = [];

  const shifts: ShiftSlot[] = [
    {
      id: "sh_1",
      date: addDays(0),
      startTime: "11:00",
      endTime: "19:00",
      region: "ÜNYE 1",
      capacity: 4,
      bookedCourierIds: ["cur_efe"],
    },
    {
      id: "sh_2",
      date: addDays(0),
      startTime: "19:00",
      endTime: "02:00",
      region: "ÜNYE 1",
      capacity: 3,
      bookedCourierIds: [],
    },
    {
      id: "sh_3",
      date: addDays(1),
      startTime: "11:00",
      endTime: "19:00",
      region: "ÜNYE 1",
      capacity: 4,
      bookedCourierIds: [],
    },
  ];

  const invoices: InvoiceRecord[] = [];

  const integrations: IntegrationConfig[] = [
    {
      id: "CUSTOM_API",
      name: "HesapKurye / Birleşik POS (Yemek Pos • Dış Kaynak)",
      enabled: true,
      mode: "POLLING",
      apiUrl: "https://api.hesapkurye.com",
      apiKey: "",
      apiSecret: "",
      vendorId: "",
      pollIntervalSec: 15,
      lastSyncAt: null,
    },
    {
      id: "TRENDYOL",
      name: "Trendyol Yemek / Go",
      enabled: true,
      mode: "POLLING",
      apiUrl: "https://api.trendyol.com/integrator/order/meal/suppliers",
      apiKey: "",
      apiSecret: "",
      vendorId: "",
      pollIntervalSec: 15,
      lastSyncAt: null,
    },
    {
      id: "YEMEKSEPETI",
      name: "Yemeksepeti (Delivery Hero)",
      enabled: true,
      mode: "WEBHOOK",
      apiUrl: "",
      apiKey: "",
      apiSecret: "",
      vendorId: "",
      pollIntervalSec: 15,
      lastSyncAt: null,
    },
    {
      id: "GETIR",
      name: "Getir Yemek",
      enabled: false,
      mode: "WEBHOOK",
      apiUrl: "",
      apiKey: "",
      apiSecret: "",
      vendorId: "",
      pollIntervalSec: 15,
      lastSyncAt: null,
    },
    {
      id: "MIGROS",
      name: "Migros Yemek",
      enabled: false,
      mode: "WEBHOOK",
      apiUrl: "",
      apiKey: "",
      apiSecret: "",
      vendorId: "",
      pollIntervalSec: 15,
      lastSyncAt: null,
    },
  ];

  return {
    companyName: "Geliyaa Kurye",
    jetonBalance: 450,
    dispatchMode: "ADMIN_ONLY",
    autoDispatchConfig: {
      maxActivePerCourier: 3,
      preferSameRegion: true,
      maxDistanceKm: 10,
    },
    branches,
    couriers,
    orders,
    requests,
    shifts,
    invoices,
    integrations,
  };
}

function mergeWithSeed(parsed: Partial<DatabaseState>): DatabaseState {
  const seed = createSeedData();
  const hasOnlyOldFakeBranches =
    parsed.branches?.length === 3 &&
    parsed.branches.every((b) => b.id.startsWith("br_komagene_"));
  return {
    companyName: "Geliyaa Kurye",
    jetonBalance: parsed.jetonBalance ?? seed.jetonBalance,
    dispatchMode: parsed.dispatchMode ?? "ADMIN_ONLY",
    autoDispatchConfig: parsed.autoDispatchConfig ?? seed.autoDispatchConfig,
    branches:
      parsed.branches?.length && !hasOnlyOldFakeBranches
        ? parsed.branches
        : seed.branches,
    couriers: parsed.couriers?.length ? parsed.couriers : seed.couriers,
    orders: parsed.orders ?? seed.orders,
    requests: parsed.requests ?? [],
    shifts: parsed.shifts ?? seed.shifts,
    invoices: parsed.invoices ?? [],
    integrations: parsed.integrations?.length
      ? parsed.integrations
      : seed.integrations,
  };
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

async function ensureStore(): Promise<DatabaseState> {
  // 1. Try Firebase Firestore first (so ALL Vercel instances & phones share 1 live DB!)
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, FS_COLLECTION, FS_DOC));
      if (snap.exists()) {
        return mergeWithSeed(snap.data() as Partial<DatabaseState>);
      }
      const seed = createSeedData();
      await setDoc(doc(db, FS_COLLECTION, FS_DOC), stripUndefined(seed));
      return seed;
    } catch {
      // Fallback to local file if Firestore rules aren't open yet
    }
  }

  // 2. Local JSON file fallback
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), "utf-8");
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return mergeWithSeed(JSON.parse(raw) as Partial<DatabaseState>);
  } catch {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), "utf-8");
    return seed;
  }
}

async function saveStore(state: DatabaseState): Promise<void> {
  const clean = stripUndefined(state);
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, FS_COLLECTION, FS_DOC), clean);
    } catch {
      // ignore if Firestore rules reject
    }
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(clean, null, 2), "utf-8");
  } catch {
    // ignore read-only fs errors
  }
}

function recomputeDerivedState(state: DatabaseState): void {
  const nowMs = Date.now();
  for (const o of state.orders) {
    if (
      (o.status === "ASSIGNED" || o.status === "PICKED_UP") &&
      o.deadlineAt &&
      new Date(o.deadlineAt).getTime() <= nowMs
    ) {
      o.status = "DELAYED";
    }
  }

  for (const courier of state.couriers) {
    const activeOrders = state.orders.filter(
      (o) =>
        o.courierId === courier.id &&
        (o.status === "ASSIGNED" ||
          o.status === "PICKED_UP" ||
          o.status === "DELAYED")
    );
    courier.activeOrderCount = activeOrders.length;
    if (activeOrders.length > 0 && courier.status === "ONLINE") {
      courier.status = "ON_DELIVERY";
    } else if (activeOrders.length === 0 && courier.status === "ON_DELIVERY") {
      courier.status = "ONLINE";
    }
  }
}

function autoAssignOrderInState(state: DatabaseState, order: Order): boolean {
  const cfg = state.autoDispatchConfig || {
    maxActivePerCourier: 3,
    preferSameRegion: true,
    maxDistanceKm: 10,
  };
  const branch =
    state.branches.find((b) => b.id === order.branchId) || state.branches[0];

  const eligible = state.couriers.filter(
    (c) =>
      (c.status === "ONLINE" || c.status === "ON_DELIVERY") &&
      c.activeOrderCount < cfg.maxActivePerCourier
  );
  if (eligible.length === 0) return false;

  let bestCourier: Courier | null = null;
  let bestScore = -Infinity;
  let bestDist = 0;

  for (const c of eligible) {
    const distToShop = calcDistanceKm(c.lat, c.lng, branch.lat, branch.lng);
    if (distToShop > cfg.maxDistanceKm) continue;

    const distanceScore = Math.max(0, 45 - distToShop * 6);
    const loadScore =
      c.status === "ONLINE" && c.activeOrderCount === 0
        ? 30
        : Math.max(0, 22 - c.activeOrderCount * 10);
    const regionScore =
      cfg.preferSameRegion && c.region === branch.region ? 15 : 0;
    const fairnessScore = Math.max(0, 10 - c.deliveredToday * 0.4);

    const total = distanceScore + loadScore + regionScore + fairnessScore;
    if (total > bestScore) {
      bestScore = total;
      bestCourier = c;
      bestDist = distToShop;
    }
  }

  if (!bestCourier) return false;

  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  order.courierId = bestCourier.id;
  order.courierName = bestCourier.name;
  order.status = "ASSIGNED";
  order.assignedAt = now;
  order.acceptedAt = now;
  order.deadlineAt = new Date(nowMs + 40 * 60_000).toISOString();
  order.dispatchReason = `Otomatik Atandı • Dükkana ${bestDist} km • ${
    bestCourier.activeOrderCount === 0
      ? "Müsait"
      : `${bestCourier.activeOrderCount} paket`
  } • Skor ${Math.round(bestScore)}/100`;

  bestCourier.activeOrderCount += 1;
  if (bestCourier.status === "ONLINE") bestCourier.status = "ON_DELIVERY";
  return true;
}

export async function getState(): Promise<DatabaseState> {
  const state = await ensureStore();
  recomputeDerivedState(state);
  return state;
}

export async function createOrder(input: {
  externalId?: string;
  platform: PlatformType;
  branchId: string;
  customerName: string;
  customerPhone: string;
  address: string;
  note?: string;
  lat?: number;
  lng?: number;
  amount: number;
  paymentMethod: PaymentMethod;
  scheduledFor?: string | null;
}): Promise<Order> {
  const state = await ensureStore();
  const branch =
    state.branches.find((b) => b.id === input.branchId) || state.branches[0];

  const lat =
    typeof input.lat === "number"
      ? input.lat
      : branch.lat + (Math.random() - 0.5) * 0.018;
  const lng =
    typeof input.lng === "number"
      ? input.lng
      : branch.lng + (Math.random() - 0.5) * 0.024;

  const order: Order = {
    id: uid("ord"),
    externalId:
      input.externalId?.trim() ||
      `#FK-${Math.floor(100000 + Math.random() * 900000)}`,
    platform: input.platform,
    branchId: branch.id,
    branchName: branch.name,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    address: input.address.trim(),
    note: input.note?.trim() || undefined,
    lat: Math.round(lat * 10000) / 10000,
    lng: Math.round(lng * 10000) / 10000,
    distanceKm: calcDistanceKm(branch.lat, branch.lng, lat, lng),
    amount: Number(input.amount) || 0,
    paymentMethod: input.paymentMethod,
    status: input.scheduledFor ? "SCHEDULED" : "PENDING",
    scheduledFor: input.scheduledFor || null,
    createdAt: new Date().toISOString(),
  };

  state.orders.unshift(order);
  if (state.jetonBalance > 0) {
    state.jetonBalance -= 1;
  }

  if (state.dispatchMode === "AUTO" && order.status === "PENDING") {
    autoAssignOrderInState(state, order);
  }

  recomputeDerivedState(state);
  await saveStore(state);
  return order;
}

export async function updateOrder(
  id: string,
  patch: {
    status?: OrderStatus;
    courierId?: string | null;
    accept?: boolean;
    deliveredLat?: number | null;
    deliveredLng?: number | null;
  }
): Promise<Order | null> {
  const state = await ensureStore();
  const order = state.orders.find((o) => o.id === id);
  if (!order) return null;

  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();

  if (patch.courierId !== undefined) {
    if (patch.courierId === null || patch.courierId === "") {
      order.courierId = null;
      order.courierName = null;
      if (order.status === "ASSIGNED" || order.status === "DELAYED") {
        order.status = "PENDING";
        order.acceptedAt = null;
        order.deadlineAt = null;
      }
    } else {
      const courier = state.couriers.find((c) => c.id === patch.courierId);
      if (courier) {
        order.courierId = courier.id;
        order.courierName = courier.name;
        order.assignedAt = now;
        if (order.status === "PENDING" || order.status === "SCHEDULED") {
          order.status = "ASSIGNED";
          order.acceptedAt = now;
          order.deadlineAt = new Date(nowMs + 40 * 60_000).toISOString();
        }
      }
    }
  }

  if (patch.accept && order.courierId) {
    order.acceptedAt = now;
    order.deadlineAt = new Date(nowMs + 40 * 60_000).toISOString();
    order.status = "ASSIGNED";
  }

  if (patch.status) {
    const prev = order.status;
    order.status = patch.status;
    if (patch.status === "PICKED_UP") order.pickedUpAt = now;
    if (patch.status === "DELIVERED" && prev !== "DELIVERED") {
      order.deliveredAt = now;
      if (typeof patch.deliveredLat === "number")
        order.deliveredLat = patch.deliveredLat;
      if (typeof patch.deliveredLng === "number")
        order.deliveredLng = patch.deliveredLng;
      if (order.courierId) {
        const courier = state.couriers.find((c) => c.id === order.courierId);
        if (courier) courier.deliveredToday += 1;
      }
    }
  }

  recomputeDerivedState(state);
  await saveStore(state);
  return order;
}

export async function createCourier(input: {
  name: string;
  username?: string;
  password?: string;
  phone: string;
  region: string;
  plate: string;
  pin?: string;
  earningsPerOrder?: number;
}): Promise<Courier> {
  const state = await ensureStore();
  const autoUser = input.name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9]/g, "");
  const courier: Courier = {
    id: uid("cur"),
    name: input.name.trim(),
    username:
      input.username?.trim() ||
      autoUser ||
      `kurye${Date.now().toString().slice(-3)}`,
    password: input.password?.trim() || "123456",
    phone: input.phone.trim(),
    pin: input.pin?.trim() || input.password?.trim() || "1234",
    region: input.region.trim() || "ÜNYE 1",
    plate: input.plate.trim() || "52 FK 000",
    status: "ONLINE",
    lat: 41.128 + (Math.random() - 0.5) * 0.01,
    lng: 37.284 + (Math.random() - 0.5) * 0.012,
    lastSeenAt: new Date().toISOString(),
    activeOrderCount: 0,
    deliveredToday: 0,
    earningsPerOrder: Number(input.earningsPerOrder) || 45,
  };
  state.couriers.push(courier);
  await saveStore(state);
  return courier;
}

export async function updateCourier(
  id: string,
  patch: {
    status?: CourierStatus;
    username?: string;
    password?: string;
    lat?: number;
    lng?: number;
    region?: string;
    phone?: string;
    plate?: string;
    earningsPerOrder?: number;
  }
): Promise<Courier | null> {
  const state = await ensureStore();
  const courier = state.couriers.find((c) => c.id === id);
  if (!courier) return null;

  if (patch.status) courier.status = patch.status;
  if (patch.username !== undefined) courier.username = patch.username.trim();
  if (patch.password !== undefined) {
    courier.password = patch.password.trim();
    courier.pin = patch.password.trim();
  }
  if (typeof patch.lat === "number") courier.lat = patch.lat;
  if (typeof patch.lng === "number") courier.lng = patch.lng;
  if (patch.region !== undefined) courier.region = patch.region;
  if (patch.phone !== undefined) courier.phone = patch.phone;
  if (patch.plate !== undefined) courier.plate = patch.plate;
  if (typeof patch.earningsPerOrder === "number")
    courier.earningsPerOrder = patch.earningsPerOrder;
  courier.lastSeenAt = new Date().toISOString();

  await saveStore(state);
  return courier;
}

export async function deleteCourier(id: string): Promise<boolean> {
  const state = await ensureStore();
  const prevLen = state.couriers.length;
  state.couriers = state.couriers.filter((c) => c.id !== id);
  if (state.couriers.length === prevLen) return false;
  await saveStore(state);
  return true;
}

export async function createBranch(input: {
  name: string;
  brand: string;
  region: string;
  address: string;
  phone: string;
  lat?: number;
  lng?: number;
  feePerDelivery?: number;
}): Promise<Branch> {
  const state = await ensureStore();
  const branch: Branch = {
    id: uid("br"),
    name: input.name.trim(),
    brand: input.brand.trim() || "Restoran",
    region: input.region.trim() || "ÜNYE 1",
    address: input.address.trim(),
    phone: input.phone.trim(),
    lat: typeof input.lat === "number" ? input.lat : 41.1286,
    lng: typeof input.lng === "number" ? input.lng : 37.2839,
    feePerDelivery: Number(input.feePerDelivery) || 45,
    active: true,
  };
  state.branches.push(branch);
  await saveStore(state);
  return branch;
}

export async function deleteBranch(id: string): Promise<boolean> {
  const state = await ensureStore();
  const prevLen = state.branches.length;
  state.branches = state.branches.filter((b) => b.id !== id);
  if (state.branches.length === prevLen) return false;
  await saveStore(state);
  return true;
}

export async function createCourierRequest(input: {
  type: RequestType;
  category?: EmergencyCategory;
  courierId: string;
  orderId?: string | null;
  message: string;
}): Promise<CourierRequest | null> {
  const state = await ensureStore();
  const courier = state.couriers.find((c) => c.id === input.courierId);
  if (!courier) return null;

  const req: CourierRequest = {
    id: uid("req"),
    type: input.type,
    category: input.category,
    courierId: courier.id,
    courierName: courier.name,
    orderId: input.orderId || null,
    message: input.message.trim(),
    status: "OPEN",
    createdAt: new Date().toISOString(),
  };
  state.requests.unshift(req);
  await saveStore(state);
  return req;
}

export async function resolveCourierRequest(
  id: string,
  status: "APPROVED" | "REJECTED"
): Promise<CourierRequest | null> {
  const state = await ensureStore();
  const req = state.requests.find((r) => r.id === id);
  if (!req) return null;

  req.status = status;
  if (status === "APPROVED" && req.type === "BREAK") {
    const courier = state.couriers.find((c) => c.id === req.courierId);
    if (courier) courier.status = "ON_BREAK";
  }
  if (status === "APPROVED" && req.type === "CANCEL" && req.orderId) {
    const order = state.orders.find((o) => o.id === req.orderId);
    if (order) {
      order.status = "CANCELLED";
      recomputeDerivedState(state);
    }
  }
  await saveStore(state);
  return req;
}

export async function toggleShiftBooking(
  shiftId: string,
  courierId: string
): Promise<ShiftSlot | null> {
  const state = await ensureStore();
  const shift = state.shifts.find((s) => s.id === shiftId);
  if (!shift) return null;

  const exists = shift.bookedCourierIds.includes(courierId);
  if (exists) {
    shift.bookedCourierIds = shift.bookedCourierIds.filter(
      (id) => id !== courierId
    );
  } else if (shift.bookedCourierIds.length < shift.capacity) {
    shift.bookedCourierIds.push(courierId);
  }
  await saveStore(state);
  return shift;
}

export async function updateIntegrations(
  integrations: IntegrationConfig[]
): Promise<IntegrationConfig[]> {
  const state = await ensureStore();
  state.integrations = integrations;
  await saveStore(state);
  return state.integrations;
}

export async function addJetons(amount: number): Promise<number> {
  const state = await ensureStore();
  state.jetonBalance = Math.max(0, state.jetonBalance + amount);
  await saveStore(state);
  return state.jetonBalance;
}

export async function updateDispatchSettings(patch: {
  dispatchMode?: DispatchMode;
  autoDispatchConfig?: Partial<AutoDispatchConfig>;
  runAutoNow?: boolean;
}): Promise<{
  dispatchMode: DispatchMode;
  autoDispatchConfig: AutoDispatchConfig;
  assignedCount: number;
}> {
  const state = await ensureStore();
  recomputeDerivedState(state);

  if (patch.dispatchMode) {
    state.dispatchMode = patch.dispatchMode;
  }
  if (patch.autoDispatchConfig) {
    state.autoDispatchConfig = {
      ...state.autoDispatchConfig,
      ...patch.autoDispatchConfig,
    };
  }

  let assignedCount = 0;
  if (patch.runAutoNow || patch.dispatchMode === "AUTO") {
    const pending = state.orders.filter((o) => o.status === "PENDING");
    for (const order of pending) {
      if (autoAssignOrderInState(state, order)) {
        assignedCount += 1;
      }
    }
  }

  recomputeDerivedState(state);
  await saveStore(state);
  return {
    dispatchMode: state.dispatchMode,
    autoDispatchConfig: state.autoDispatchConfig,
    assignedCount,
  };
}

export async function simulateIncomingOrder(): Promise<Order> {
  const state = await ensureStore();
  const platforms: PlatformType[] = [
    "YEMEKSEPETI",
    "GETIR",
    "TRENDYOL",
    "MIGROS",
    "CUSTOM_API",
  ];
  const payments: PaymentMethod[] = [
    "CASH",
    "CARD",
    "ONLINE",
    "MEAL_CARD",
    "ONLINE_MEAL",
  ];
  const customers = [
    { name: "Burak Özkan", phone: "0532 456 78 90", addr: "Kaledere Mah. Sahil Yolu No:22, Ünye" },
    { name: "Ayşe Demirci", phone: "0541 234 56 78", addr: "Atatürk Mah. Park Cad. No:7 Kat:2, Ünye" },
    { name: "Caner Karahan", phone: "0553 876 54 32", addr: "Liseler Mah. Çınar Sok. No:15, Ünye" },
    { name: "Deniz Koç", phone: "0538 345 12 98", addr: "Gölevi Mah. Üniversite Cad. No:31, Ünye" },
    { name: "Hakan Yavuz", phone: "0545 678 90 11", addr: "Fevzi Çakmak Mah. Liman Cad. No:4, Ünye" },
  ];

  const platform = platforms[Math.floor(Math.random() * platforms.length)];
  const payment = payments[Math.floor(Math.random() * payments.length)];
  const branch =
    state.branches[Math.floor(Math.random() * state.branches.length)];
  const cust = customers[Math.floor(Math.random() * customers.length)];

  const prefixMap: Record<PlatformType, string> = {
    YEMEKSEPETI: "#YS",
    GETIR: "#GT",
    TRENDYOL: "#TY",
    MIGROS: "#MG",
    CUSTOM_API: "#API",
    MANUAL: "#MAN",
  };

  return createOrder({
    externalId: `${prefixMap[platform]}-${Math.floor(100000 + Math.random() * 899999)}`,
    platform,
    branchId: branch.id,
    customerName: cust.name,
    customerPhone: cust.phone,
    address: cust.addr,
    note: "Paket Havuzu yeni sipariş bildirimi",
    amount: Math.floor(140 + Math.random() * 280),
    paymentMethod: payment,
  });
}
