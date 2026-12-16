export type PlatformType =
  | "YEMEKSEPETI"
  | "GETIR"
  | "TRENDYOL"
  | "MIGROS"
  | "CUSTOM_API"
  | "MANUAL";

export type OrderStatus =
  | "PENDING"      // Paket Havuzu / Teslimat Bekleyen
  | "ASSIGNED"     // Kuryeye Atandı / Kabul Edildi (Aktif - 40 dk sayaç)
  | "PICKED_UP"    // Yola Çıktı (Aktif)
  | "DELAYED"      // 40 dk aşıldı - Gecikti
  | "DELIVERED"    // Tamamlanan / Teslim Edildi
  | "CANCELLED"    // İptal
  | "SCHEDULED";   // İleri Tarihli

export type PaymentMethod =
  | "CASH"         // Nakit
  | "CARD"         // Kapıda Kart
  | "ONLINE"       // Online
  | "MEAL_CARD"    // Yemek Kartı
  | "ONLINE_MEAL"  // Online Y.K.
  | "OTHER";       // Diğer

export type CourierStatus = "ONLINE" | "ON_DELIVERY" | "ON_BREAK" | "OFFLINE";

export type DispatchMode = "ADMIN_ONLY" | "POOL" | "AUTO";

export interface AutoDispatchConfig {
  maxActivePerCourier: number;
  preferSameRegion: boolean;
  maxDistanceKm: number;
}

export type RequestType = "BREAK" | "EMERGENCY" | "CANCEL";
export type EmergencyCategory = "ACCIDENT" | "BREAKDOWN" | "RESTAURANT" | "CUSTOMER" | "OTHER";
export type RequestStatus = "OPEN" | "APPROVED" | "REJECTED";

export interface Branch {
  id: string;
  name: string;
  brand: string;
  username?: string;
  password?: string;
  region: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  feePerDelivery: number;
  active: boolean;
}

export interface Courier {
  id: string;
  name: string;
  username?: string;
  password?: string;
  phone: string;
  pin: string;
  region: string;
  plate: string;
  status: CourierStatus;
  lat: number;
  lng: number;
  lastSeenAt: string;
  activeOrderCount: number;
  deliveredToday: number;
  earningsPerOrder: number;
}

export interface Order {
  id: string;
  externalId: string;
  platform: PlatformType;
  branchId: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  address: string;
  note?: string;
  lat: number;
  lng: number;
  distanceKm: number;
  amount: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  courierId?: string | null;
  courierName?: string | null;
  createdAt: string;
  scheduledFor?: string | null;
  assignedAt?: string | null;
  acceptedAt?: string | null;
  deadlineAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  deliveredLat?: number | null;
  deliveredLng?: number | null;
  dispatchReason?: string | null;
}

export interface CourierRequest {
  id: string;
  type: RequestType;
  category?: EmergencyCategory;
  courierId: string;
  courierName: string;
  orderId?: string | null;
  message: string;
  status: RequestStatus;
  createdAt: string;
}

export interface ShiftSlot {
  id: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // "11:00"
  endTime: string;    // "19:00"
  region: string;
  capacity: number;
  bookedCourierIds: string[];
}

export interface InvoiceRecord {
  id: string;
  courierId: string;
  period: string;
  amount: number;
  status: "PAID" | "PENDING";
  issuedAt: string;
}

export interface IntegrationConfig {
  id: PlatformType;
  name: string;
  enabled: boolean;
  mode: "WEBHOOK" | "POLLING";
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
  vendorId: string;
  pollIntervalSec: number;
  lastSyncAt?: string | null;
}

export interface DatabaseState {
  companyName: string;
  jetonBalance: number;
  dispatchMode: DispatchMode;
  autoDispatchConfig: AutoDispatchConfig;
  branches: Branch[];
  couriers: Courier[];
  orders: Order[];
  requests: CourierRequest[];
  shifts: ShiftSlot[];
  invoices: InvoiceRecord[];
  integrations: IntegrationConfig[];
}
