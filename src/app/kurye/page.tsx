"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Box,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  FileBarChart,
  FileText,
  Gauge,
  Info,
  Layers,
  LogOut,
  MapPin,
  Menu,
  MoreVertical,
  Navigation,
  Package,
  Palette,
  Phone,
  PieChart,
  Sliders,
  Sparkles,
  Store,
  Zap,
  X,
} from "lucide-react";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import {
  COURIER_THEMES,
  getCourierTheme,
  type CourierThemeId,
} from "@/lib/courierThemes";
import type { CourierStatus, DatabaseState, Order } from "@/lib/types";
import { PAYMENT_LABELS, PLATFORM_META, formatTime, formatTRY } from "@/lib/format";
import {
  EarningsReportView,
  EmergencyRequestsView,
  InvoicesView,
  PaymentOrPastReportView,
  PermissionsView,
  RestaurantSummaryReportView,
  ShiftsView,
} from "@/components/CourierSubViews";

const CourierMap = dynamic(() => import("@/components/CourierMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs font-semibold text-slate-500">
      Harita Yükleniyor (OpenStreetMap)...
    </div>
  ),
});

type ScreenId =
  | "active"
  | "pool"
  | "past"
  | "report_payment"
  | "report_earnings"
  | "report_summary"
  | "report_restaurant"
  | "invoices"
  | "shifts_plan"
  | "shifts_slots"
  | "emergency"
  | "permissions";

type MainTab = "AKTIF" | "TAMAMLANAN" | "HARITA";

const SCREEN_TITLES: Record<ScreenId, string> = {
  active: "Aktif Paketlerim",
  pool: "Paket Havuzu",
  past: "Geçmiş Paketlerim",
  report_payment: "Ödeme Raporu",
  report_earnings: "Kazanç Raporu",
  report_summary: "Hesap Özeti Raporu",
  report_restaurant: "Restoran Teslimat Raporu",
  invoices: "Faturalarım",
  shifts_plan: "Vardiya Planım",
  shifts_slots: "Vardiya Slot Seçimi",
  emergency: "Acil Taleplerim",
  permissions: "Uygulama İzinleri",
};

function playPoolAlertSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // autoplay ignored
  }
}

function formatCountdown(deadlineIso: string | null | undefined, nowMs: number) {
  if (!deadlineIso) return { text: "40:00", delayed: false, urgent: false };
  const diffSec = Math.floor((new Date(deadlineIso).getTime() - nowMs) / 1000);
  if (diffSec <= 0) {
    const lateMin = Math.floor(Math.abs(diffSec) / 60);
    return {
      text: `Gecikti (+${lateMin} dk)`,
      delayed: true,
      urgent: true,
    };
  }
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return {
    text: `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
    delayed: false,
    urgent: m < 10,
  };
}

export default function GeliyaaCourierApp() {
  const [state, setState] = useState<DatabaseState | null>(null);
  const [selectedCourierId, setSelectedCourierId] = useState<string>("");
  const [loggedOut, setLoggedOut] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [screen, setScreen] = useState<ScreenId>("active");
  const [mainTab, setMainTab] = useState<MainTab>("AKTIF");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [themeId, setThemeId] = useState<CourierThemeId>("geliyaa_forest");

  const theme = useMemo(() => getCourierTheme(themeId), [themeId]);

  const [openMenu, setOpenMenu] = useState({
    paketler: true,
    raporlar: false,
    vardiyalar: false,
  });

  const [locationGranted, setLocationGranted] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lastGpsSentRef = useRef<number>(0);

  const prevPoolCountRef = useRef<number | null>(null);
  const prevMyActiveCountRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;
      const data: DatabaseState = await res.json();
      const poolCount = data.orders.filter((o) => o.status === "PENDING").length;
      if (
        data.dispatchMode === "POOL" &&
        prevPoolCountRef.current !== null &&
        poolCount > prevPoolCountRef.current &&
        soundEnabled
      ) {
        playPoolAlertSound();
        showToast("Paket Havuzuna yeni sipariş düştü!");
      }
      prevPoolCountRef.current = poolCount;

      const activeCourierId = selectedCourierId || data.couriers[0]?.id || "";
      const myActiveNow = data.orders.filter(
        (o) =>
          o.courierId === activeCourierId &&
          (o.status === "ASSIGNED" ||
            o.status === "PICKED_UP" ||
            o.status === "DELAYED")
      ).length;
      if (
        prevMyActiveCountRef.current !== null &&
        myActiveNow > prevMyActiveCountRef.current &&
        soundEnabled
      ) {
        playPoolAlertSound();
        showToast("Size yeni bir paket atandı! 40 dk geri sayım başladı.");
      }
      prevMyActiveCountRef.current = myActiveNow;

      setState(data);
      setSelectedCourierId((prev) => prev || data.couriers[0]?.id || "");
    } catch {
      // ignore
    }
  }, [soundEnabled, showToast, selectedCourierId]);

  // Restore courier session & saved theme from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedId = localStorage.getItem("ff_courier_id");
      if (savedId) {
        setSelectedCourierId(savedId);
        setLoggedOut(false);
      }
      const savedTheme = localStorage.getItem("ff_courier_theme") as CourierThemeId | null;
      if (savedTheme) {
        setThemeId(savedTheme);
      }
    }
    setAuthChecked(true);
  }, []);

  const selectTheme = (id: CourierThemeId) => {
    setThemeId(id);
    if (typeof window !== "undefined") {
      localStorage.setItem("ff_courier_theme", id);
    }
    const chosen = getCourierTheme(id);
    showToast(`Tema güncellendi: ${chosen.name}`);
  };

  // Poll server state every 4s
  useEffect(() => {
    fetchState();
    const t = setInterval(fetchState, 4000);
    return () => clearInterval(t);
  }, [fetchState]);

  // 1-second live tick for 40-minute countdown timers
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Check geolocation permission state
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((res) => {
          setLocationGranted(res.state === "granted");
          setLocationDenied(res.state === "denied");
          res.onchange = () => {
            setLocationGranted(res.state === "granted");
            setLocationDenied(res.state === "denied");
          };
        })
        .catch(() => {});
    }
  }, []);

  const courier = useMemo(
    () => state?.couriers.find((c) => c.id === selectedCourierId) || state?.couriers[0],
    [state, selectedCourierId]
  );

  // Continuous live GPS tracking (watchPosition throttled every 12s) once granted
  useEffect(() => {
    if (loggedOut || !courier || !locationGranted) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastGpsSentRef.current < 12_000) return;
        lastGpsSentRef.current = now;
        await fetch("/api/couriers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: courier.id,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        }).catch(() => {});
        fetchState();
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [loggedOut, courier, locationGranted, fetchState]);

  const requestLocation = useCallback(() => {
    if (!courier || typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("Tarayıcı konum erişimini desteklemiyor.");
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocationLoading(false);
        setLocationGranted(true);
        setLocationDenied(false);
        lastGpsSentRef.current = Date.now();
        await fetch("/api/couriers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: courier.id,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        });
        showToast("Canlı GPS konumun haritada güncellendi!");
        fetchState();
      },
      (err) => {
        setLocationLoading(false);
        setLocationGranted(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationDenied(true);
          showToast("Konum engellenmiş. Adres çubuğundaki kilit simgesinden izin verin.");
        } else {
          showToast("GPS sinyali alınamadı, tekrar deneyin.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, [courier, fetchState, showToast]);

  const updateCourierStatus = async (status: CourierStatus) => {
    if (!courier) return;
    await fetch("/api/couriers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: courier.id, status }),
    });
    fetchState();
  };

  const handleAcceptOrder = async (order: Order) => {
    if (!courier) return;
    await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courierId: courier.id, accept: true }),
    });
    showToast(`${order.externalId} kabul edildi! 40 dk geri sayım başladı.`);
    setScreen("active");
    setMainTab("AKTIF");
    fetchState();
  };

  const handleDeliverOrder = async (order: Order) => {
    if (!courier) return;
    let lat = courier.lat;
    let lng = courier.lng;

    if (locationGranted && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 2500 })
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch {
        // fallback to courier coords
      }
    }

    await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "DELIVERED",
        deliveredLat: lat,
        deliveredLng: lng,
      }),
    });
    showToast(`${order.externalId} teslim edildi ve raporlara işlendi!`);
    setMainTab("TAMAMLANAN");
    fetchState();
  };

  const handleSimulatePoolOrder = async () => {
    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ simulate: true }),
    });
    if (soundEnabled) playPoolAlertSound();
    showToast("Yeni paket havuza düştü!");
    fetchState();
  };

  const handleFirebaseOrDemoLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    if (isFirebaseConfigured && auth && loginIdentifier.includes("@")) {
      try {
        await signInWithEmailAndPassword(auth, loginIdentifier, loginPassword);
        const firstId = state?.couriers[0]?.id || "cur_isa";
        localStorage.setItem("ff_courier_id", firstId);
        setSelectedCourierId(firstId);
        setLoggedOut(false);
        return;
      } catch {
        setLoginError("Firebase e-posta veya şifre hatalı.");
        return;
      }
    }

    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "courier",
        identifier: loginIdentifier,
        password: loginPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok || !data.courier) {
      setLoginError(data.error || "Kullanıcı adı veya şifre hatalı.");
      return;
    }
    localStorage.setItem("ff_courier_id", data.courier.id);
    setSelectedCourierId(data.courier.id);
    setLoggedOut(false);
    setLoginPassword("");
  };

  const handleLogout = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth).catch(() => {});
    }
    localStorage.removeItem("ff_courier_id");
    setDrawerOpen(false);
    setLoggedOut(true);
  };

  if (!authChecked || !state || !courier) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#11261C] via-[#1B3B2B] to-[#26533D] text-white">
        <div className="text-center space-y-3">
          <img
            src="/geliyaa-logo.jpg"
            alt="Geliyaa Kurye"
            className="mx-auto h-16 w-16 rounded-full object-cover shadow-lg ring-4 ring-[#D97706]/40 bg-white animate-pulse"
          />
          <div className="text-sm font-bold">Geliyaa Kurye Yükleniyor...</div>
        </div>
      </div>
    );
  }

  // Login screen after "Çıkış Yap"
  if (loggedOut) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#11261C] via-[#1B3B2B] to-[#26533D] flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden border border-white/10">
          <div
            style={{ background: theme.headerGradient }}
            className="px-6 py-7 text-center text-white"
          >
            <img
              src="/geliyaa-logo.jpg"
              alt="Geliyaa Kurye"
              className="mx-auto h-24 w-24 rounded-full object-cover shadow-lg ring-4 ring-white/25 bg-white mb-3"
            />
            <h1 className="text-xl font-extrabold tracking-tight">Geliyaa Kurye</h1>
            <p className="text-xs text-white/80 mt-1">
              Kurye ve Teslimat Hizmetleri • Mobil Giriş
            </p>
          </div>
          <form onSubmit={handleFirebaseOrDemoLogin} className="p-6 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Kullanıcı Adı, Telefon veya E-posta
              </label>
              <input
                required
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="Örn: isakurye veya 05469147445"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Şifre
              </label>
              <input
                required
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            {loginError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-600">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              style={{ backgroundColor: theme.primary }}
              className="w-full rounded-xl py-3 text-sm font-bold text-white hover:opacity-95 transition shadow-sm"
            >
              Giriş Yap
            </button>
            <div className="text-center pt-1">
              <Link href="/" className="text-xs font-bold text-[#D97706] hover:underline">
                ← Yönetici Paneli Girişi
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const poolOrders = state.orders.filter((o) => o.status === "PENDING");
  const myActiveOrders = state.orders.filter(
    (o) =>
      o.courierId === courier.id &&
      (o.status === "ASSIGNED" ||
        o.status === "PICKED_UP" ||
        o.status === "DELAYED")
  );
  const myCompletedOrders = state.orders.filter(
    (o) => o.courierId === courier.id && o.status === "DELIVERED"
  );

  const isOnline = courier.status === "ONLINE" || courier.status === "ON_DELIVERY";
  const isBreak = courier.status === "ON_BREAK";

  const navigateTo = (id: ScreenId) => {
    setScreen(id);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-[100dvh] bg-slate-200 flex justify-center">
      {/* Mobile-First PWA Frame */}
      <div
        style={{ backgroundColor: theme.pageBg }}
        className="relative flex h-[100dvh] w-full max-w-md flex-col overflow-hidden shadow-2xl transition-colors duration-300"
      >
        {/* TOP THEMED APP BAR */}
        <header
          style={{ background: theme.headerGradient }}
          className="shrink-0 text-white shadow-md z-20 transition-all duration-300"
        >
          <div className="flex h-14 items-center justify-between px-3">
            <div className="flex items-center gap-3">
              {screen === "active" ? (
                <button
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Menü"
                  className="rounded-lg p-1.5 hover:bg-white/10 active:scale-95 transition"
                >
                  <Menu className="h-6 w-6" />
                </button>
              ) : (
                <button
                  onClick={() => setScreen("active")}
                  aria-label="Geri"
                  className="rounded-lg p-1.5 hover:bg-white/10 active:scale-95 transition"
                >
                  <ArrowLeft className="h-6 w-6" />
                </button>
              )}
              <div className="flex items-center gap-2">
                <img
                  src="/geliyaa-logo.jpg"
                  alt="Geliyaa"
                  className="h-8 w-8 rounded-full object-cover ring-2 ring-white/30 bg-white"
                />
                <h1 className="text-base font-bold tracking-tight">
                  {SCREEN_TITLES[screen]}
                </h1>
              </div>
            </div>

            <div className="relative flex items-center gap-1">
              <button
                onClick={() => setThemeModalOpen(true)}
                aria-label="Tema Değiştir"
                title="Tema Değiştir"
                className="rounded-full p-1.5 hover:bg-white/15 transition"
              >
                <Palette className="h-5 w-5" />
              </button>
              <button
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-label="Diğer Seçenekler"
                title="Ayarlar ve Tema"
                className="rounded-full p-1.5 hover:bg-white/15 transition"
              >
                <MoreVertical className="h-5 w-5" />
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 top-11 z-50 w-52 rounded-xl bg-white py-1.5 text-slate-800 shadow-2xl border border-slate-200 text-xs">
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setThemeModalOpen(true);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 font-bold hover:bg-purple-50 text-left"
                  >
                    <span className="flex items-center gap-2">
                      <Palette className="h-4 w-4 text-purple-600" /> Tema Değiştir
                    </span>
                    <span
                      style={{ backgroundColor: theme.primary }}
                      className="h-3 w-3 rounded-full ring-2 ring-slate-200"
                    />
                  </button>
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setScreen("permissions");
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2.5 font-semibold hover:bg-slate-50 text-left"
                  >
                    <Sliders className="h-4 w-4 text-slate-500" /> Uygulama İzinleri
                  </button>
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setInfoOpen((v) => !v);
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2.5 font-semibold hover:bg-slate-50 text-left"
                  >
                    <Info className="h-4 w-4 text-slate-500" /> Uygulama Bilgisi
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3 TABS ONLY ON MAIN SCREEN (Aktif / Tamamlanan / Harita) */}
          {screen === "active" && (
            <div className="grid grid-cols-3 text-center text-sm font-medium bg-black/10">
              {(
                [
                  { id: "AKTIF", label: `Aktif${myActiveOrders.length ? ` (${myActiveOrders.length})` : ""}` },
                  { id: "TAMAMLANAN", label: `Tamamlanan${myCompletedOrders.length ? ` (${myCompletedOrders.length})` : ""}` },
                  { id: "HARITA", label: "Harita" },
                ] as const
              ).map((t) => {
                const active = mainTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setMainTab(t.id)}
                    className={`relative py-3 transition ${
                      active ? "text-white font-bold" : "text-blue-200"
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute bottom-0 left-1/4 right-1/4 h-[3px] rounded-t-full bg-white" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* TOAST BANNER */}
        {toast && (
          <div className="bg-emerald-600 px-4 py-2 text-center text-xs font-bold text-white shadow z-30">
            {toast}
          </div>
        )}

        {/* INFO POPUP */}
        {infoOpen && (
          <div className="bg-blue-50 border-b border-blue-200 px-4 py-3 text-xs text-slate-700 flex items-center justify-between gap-2 z-20">
            <div>
              <div className="font-bold text-[#1B3B2B]">Geliyaa Kurye v3.1.0</div>
              <div className="text-[11px] text-slate-500">
                Veri Kaynağı:{" "}
                {isFirebaseConfigured
                  ? "Firebase Firestore (Aktif)"
                  : "Yerel API (Firebase .env.local ile bağlanabilir)"}
              </div>
            </div>
            <Link
              href="/"
              className="shrink-0 rounded-lg bg-[#0D47A1] px-2.5 py-1.5 text-[11px] font-bold text-white"
            >
              Yönetici Paneli
            </Link>
          </div>
        )}

        {/* SCREEN CONTENT */}
        {screen === "active" && mainTab === "AKTIF" && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {myActiveOrders.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center py-20 space-y-4">
                <p className="text-sm font-medium text-slate-500">
                  Aktif paketiniz bulunmamaktadır.
                </p>
                {poolOrders.length > 0 && (
                  <button
                    onClick={() => setScreen("pool")}
                    className="flex items-center gap-2 rounded-xl bg-[#F57C00] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#E65100]"
                  >
                    <Box className="h-4 w-4" /> Paket Havuzuna Git ({poolOrders.length} Bekleyen)
                  </button>
                )}
              </div>
            ) : (
              myActiveOrders.map((o) => {
                const meta = PLATFORM_META[o.platform];
                const timer = formatCountdown(o.deadlineAt, nowMs);
                const isDelayed = timer.delayed || o.status === "DELAYED";
                const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`;

                return (
                  <div
                    key={o.id}
                    className={`rounded-2xl bg-white p-4 shadow-sm border-2 space-y-3 ${
                      isDelayed ? "border-red-400" : "border-slate-200/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-extrabold text-sm ${meta.bg} ${meta.text}`}
                        >
                          {meta.short}
                        </span>
                        <div>
                          <div className="font-extrabold text-sm text-slate-800">
                            {o.branchName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {o.externalId} • {o.distanceKm} km
                          </div>
                        </div>
                      </div>

                      {/* 40-MINUTE LIVE COUNTDOWN / GECİKTİ BADGE */}
                      <div
                        className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                          isDelayed
                            ? "bg-red-100 text-red-700 animate-pulse"
                            : timer.urgent
                            ? "bg-orange-100 text-[#F57C00]"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        {timer.text}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                      <div className="font-bold text-slate-800">{o.customerName}</div>
                      <div className="text-slate-600 leading-relaxed">{o.address}</div>
                      {o.note && (
                        <div className="pt-1 text-[11px] font-bold text-[#F57C00]">
                          Not: {o.note}
                        </div>
                      )}
                      {o.dispatchReason && (
                        <div className="pt-1 text-[10px] font-bold text-emerald-700">
                          ⚡ {o.dispatchReason}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-blue-50/70 px-3 py-2 text-xs">
                      <span className="font-bold text-[#0D47A1]">
                        {PAYMENT_LABELS[o.paymentMethod]}
                      </span>
                      <span className="text-sm font-extrabold text-[#0D47A1]">
                        {formatTRY(o.amount)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1565C0] py-2.5 text-xs font-bold text-white"
                      >
                        <Navigation className="h-4 w-4" /> Yol Tarifi
                      </a>
                      <a
                        href={`tel:${o.customerPhone}`}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700"
                      >
                        <Phone className="h-4 w-4" /> Müşteriyi Ara
                      </a>
                    </div>

                    <button
                      onClick={() => handleDeliverOrder(o)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] py-3 text-xs font-extrabold text-white shadow-sm hover:bg-green-700 active:scale-[0.99] transition"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Teslim Ettim / Ödemeyi Aldım
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {screen === "active" && mainTab === "TAMAMLANAN" && (
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {myCompletedOrders.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Bugün tamamlanan paketiniz bulunmamaktadır.
              </div>
            ) : (
              myCompletedOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl bg-white p-3.5 border border-slate-200 shadow-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-800">
                      {o.externalId} • {o.branchName}
                    </span>
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700">
                      Teslim Edildi
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {o.customerName} — {o.address}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="font-bold text-[#0D47A1]">
                      {PAYMENT_LABELS[o.paymentMethod]} • {formatTRY(o.amount)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatTime(o.deliveredAt || o.createdAt)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {screen === "active" && mainTab === "HARITA" && (
          <div className="flex-1 min-h-0">
            <CourierMap
              courier={courier}
              orders={[...myActiveOrders, ...poolOrders]}
              branches={state.branches}
              onRequestLocation={requestLocation}
            />
          </div>
        )}

        {/* PAKET HAVUZU */}
        {screen === "pool" && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {state.dispatchMode !== "POOL" ? (
              <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm text-center space-y-3 mt-8">
                <div
                  className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl ${
                    state.dispatchMode === "ADMIN_ONLY"
                      ? "bg-blue-50 text-[#0D47A1]"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {state.dispatchMode === "ADMIN_ONLY" ? "🛡️" : "⚡"}
                </div>
                <div className="font-extrabold text-sm text-slate-800">
                  {state.dispatchMode === "ADMIN_ONLY"
                    ? "Yönetici Atamalı Mod Aktif"
                    : "Akıllı Otomatik Dağıtım Aktif"}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {state.dispatchMode === "ADMIN_ONLY"
                    ? "Paket havuzundan manuel seçim kapalıdır. Gelen siparişler yönetici tarafından kontrol edilip doğrudan Aktif Paketlerinize atanır."
                    : "Sistem; dükkana yakınlığınıza, müsaitliğinize ve bölgenize göre en uygun paketi otomatik olarak Aktif Paketlerinize atar."}
                </p>
                <button
                  onClick={() => {
                    setScreen("active");
                    setMainTab("AKTIF");
                  }}
                  className="rounded-xl bg-[#0D47A1] px-5 py-2.5 text-xs font-bold text-white"
                >
                  Aktif Paketlerime Dön
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase">
                    Bekleyen Paketler ({poolOrders.length})
                  </span>
                  <button
                    onClick={handleSimulatePoolOrder}
                    className="flex items-center gap-1 rounded-lg bg-[#F57C00] px-3 py-1.5 text-xs font-bold text-white shadow-xs"
                  >
                    <Zap className="h-3.5 w-3.5" /> Test Paketi Düşür
                  </button>
                </div>

                {poolOrders.length === 0 ? (
                  <div className="py-24 text-center text-sm text-slate-500">
                    Havuzda bekleyen yeni paket yok.
                  </div>
                ) : (
                  poolOrders.map((o) => {
                    const meta = PLATFORM_META[o.platform];
                    return (
                      <div
                        key={o.id}
                        className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-9 w-9 items-center justify-center rounded-xl font-extrabold text-sm ${meta.bg} ${meta.text}`}
                            >
                              {meta.short}
                            </span>
                            <div>
                              <div className="font-extrabold text-sm text-slate-800">
                                {o.branchName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {o.externalId} • {o.distanceKm} km • {formatTime(o.createdAt)}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-extrabold text-sm text-[#0D47A1]">
                              {formatTRY(o.amount)}
                            </div>
                            <div className="text-[10px] font-bold text-slate-500">
                              {PAYMENT_LABELS[o.paymentMethod]}
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
                          <span className="font-bold text-slate-800">{o.customerName}: </span>
                          {o.address}
                        </div>

                        <button
                          onClick={() => handleAcceptOrder(o)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F57C00] py-3 text-xs font-extrabold text-white shadow-sm hover:bg-[#E65100] active:scale-[0.99] transition"
                        >
                          <Package className="h-4 w-4" /> Paketi Kabul Et (40 dk Başlat)
                        </button>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>
        )}

        {/* SUB-SCREENS */}
        {screen === "past" && (
          <PaymentOrPastReportView state={state} courier={courier} mode="past" />
        )}
        {screen === "report_payment" && (
          <PaymentOrPastReportView state={state} courier={courier} mode="payment" />
        )}
        {screen === "report_earnings" && (
          <EarningsReportView state={state} courier={courier} />
        )}
        {(screen === "report_summary" || screen === "report_restaurant") && (
          <RestaurantSummaryReportView state={state} courier={courier} />
        )}
        {screen === "invoices" && <InvoicesView state={state} courier={courier} />}
        {screen === "shifts_plan" && (
          <ShiftsView
            state={state}
            courier={courier}
            mode="plan"
            onSwitchToSlots={() => setScreen("shifts_slots")}
            onRefresh={fetchState}
          />
        )}
        {screen === "shifts_slots" && (
          <ShiftsView
            state={state}
            courier={courier}
            mode="slots"
            onSwitchToSlots={() => setScreen("shifts_slots")}
            onRefresh={fetchState}
          />
        )}
        {screen === "emergency" && (
          <EmergencyRequestsView
            state={state}
            courier={courier}
            onRefresh={fetchState}
          />
        )}
        {screen === "permissions" && (
          <PermissionsView
            locationGranted={locationGranted}
            soundEnabled={soundEnabled}
            onRequestLocation={requestLocation}
            onToggleSound={() => setSoundEnabled((s) => !s)}
          />
        )}

        {/* LEFT SLIDE-OVER DRAWER (MATCHING SCREENSHOTS 3, 12, 13) */}
        {drawerOpen && (
          <div className="absolute inset-0 z-50 flex">
            <div className="flex h-full w-[82%] max-w-[320px] flex-col bg-white shadow-2xl overflow-hidden">
              {/* THEMED DRAWER HEADER */}
              <div
                style={{ background: theme.headerGradient }}
                className="px-4 pt-5 pb-4 text-white space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-white/15">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/geliyaa-logo.jpg"
                      alt="Geliyaa Kurye"
                      className="h-10 w-10 rounded-full object-cover ring-2 ring-white/35 bg-white shadow"
                    />
                    <div className="leading-tight">
                      <div className="font-extrabold text-sm tracking-tight">GELİYAA KURYE</div>
                      <div className="text-[10px] text-white/75">Kurye ve Teslimat Hizmetleri</div>
                    </div>
                  </div>
                  <button
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-lg p-1 text-white/75 hover:bg-white/10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-0.5 text-sm">
                  <div>
                    <span className="font-bold">İsim: </span>
                    <span className="font-normal">{courier.name}</span>
                  </div>
                  <div>
                    <span className="font-bold">Telefon: </span>
                    <span className="font-normal">{courier.phone}</span>
                  </div>
                </div>

                {/* STATUS BUTTON + Zz BREAK + SPEED/GPS */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() =>
                      updateCourierStatus(isOnline ? "OFFLINE" : "ONLINE")
                    }
                    className={`flex-1 rounded-lg py-2.5 text-sm font-bold text-white shadow-sm transition ${
                      isOnline
                        ? "bg-[#16A34A] hover:bg-green-700"
                        : "bg-[#E53935] hover:bg-red-700"
                    }`}
                  >
                    {isOnline ? "Çevrimiçi" : "Çevrimdışı"}
                  </button>

                  <button
                    onClick={() =>
                      updateCourierStatus(isBreak ? "ONLINE" : "ON_BREAK")
                    }
                    title={isBreak ? "Moladan Dön" : "Molaya Çık (Zz)"}
                    className={`flex h-10 w-10 items-center justify-center rounded-lg font-extrabold text-xs shadow-sm transition ${
                      isBreak
                        ? "bg-[#F57C00] text-white"
                        : "bg-white text-[#E53935]"
                    }`}
                  >
                    Z<span className="text-[9px] mt-1">z</span>
                  </button>

                  <button
                    onClick={requestLocation}
                    title="Canlı Konum Yenile"
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#0D47A1] shadow-sm"
                  >
                    <Gauge className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* RED LOCATION WARNING BANNER WHEN LOCATION PERMISSION IS OFF */}
              {!locationGranted && (
                <button
                  onClick={requestLocation}
                  className="flex w-full items-start gap-3 bg-[#C62828] px-4 py-3.5 text-left text-white hover:bg-red-800 transition"
                >
                  <MapPin className="h-5 w-5 shrink-0 mt-1" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold">Konum Erişimi</div>
                    <div className="text-[11px] leading-snug text-red-100">
                      Canlı konum takibi devre dışı. Kesintisiz bir kurye deneyimi
                      için lütfen konum izinlerinizi kontrol ederek tekrar
                      deneyiniz.
                    </div>
                  </div>
                </button>
              )}

              {/* ACCORDION MENU */}
              <nav className="flex-1 overflow-y-auto divide-y divide-slate-200 text-sm">
                {/* PAKETLER */}
                <div>
                  <button
                    onClick={() =>
                      setOpenMenu((m) => ({ ...m, paketler: !m.paketler }))
                    }
                    className="flex w-full items-center justify-between px-4 py-3.5 font-semibold text-[#0D47A1]"
                  >
                    <span className="flex items-center gap-3">
                      <Package className="h-5 w-5" /> Paketler
                    </span>
                    {openMenu.paketler ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  {openMenu.paketler && (
                    <div className="bg-slate-50/70 pb-2">
                      <button
                        onClick={() => navigateTo("active")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <Layers className="h-4 w-4 text-[#F57C00]" />
                        <span>Aktif Paketlerim</span>
                      </button>
                      <button
                        onClick={() => navigateTo("pool")}
                        className="flex w-full items-center justify-between px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <span className="flex items-center gap-3">
                          <Box className="h-4 w-4 text-[#F57C00]" />
                          Paket Havuzu
                        </span>
                        {poolOrders.length > 0 && (
                          <span className="rounded-full bg-[#F57C00] px-2 py-0.5 text-[10px] font-bold text-white">
                            {poolOrders.length}
                          </span>
                        )}
                      </button>
                      <button
                        onClick={() => navigateTo("past")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <Clock className="h-4 w-4 text-[#F57C00]" />
                        <span>Geçmiş Paketlerim</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* RAPORLAR */}
                <div>
                  <button
                    onClick={() =>
                      setOpenMenu((m) => ({ ...m, raporlar: !m.raporlar }))
                    }
                    className="flex w-full items-center justify-between px-4 py-3.5 font-semibold text-[#0D47A1]"
                  >
                    <span className="flex items-center gap-3">
                      <BarChart3 className="h-5 w-5" /> Raporlar
                    </span>
                    {openMenu.raporlar ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  {openMenu.raporlar && (
                    <div className="bg-slate-50/70 pb-2">
                      <button
                        onClick={() => navigateTo("report_payment")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <DollarSign className="h-4 w-4 text-[#F57C00]" />
                        Ödeme Raporu
                      </button>
                      <button
                        onClick={() => navigateTo("report_earnings")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <PieChart className="h-4 w-4 text-[#F57C00]" />
                        Kazanç Raporu
                      </button>
                      <button
                        onClick={() => navigateTo("report_summary")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <FileBarChart className="h-4 w-4 text-[#F57C00]" />
                        Hesap Özeti Raporu
                      </button>
                      <button
                        onClick={() => navigateTo("report_restaurant")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <Store className="h-4 w-4 text-[#F57C00]" />
                        Restoran Teslimat Raporu
                      </button>
                      <button
                        onClick={() => navigateTo("invoices")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <FileText className="h-4 w-4 text-[#F57C00]" />
                        Faturalarım
                      </button>
                    </div>
                  )}
                </div>

                {/* VARDİYALAR */}
                <div>
                  <button
                    onClick={() =>
                      setOpenMenu((m) => ({ ...m, vardiyalar: !m.vardiyalar }))
                    }
                    className="flex w-full items-center justify-between px-4 py-3.5 font-semibold text-[#0D47A1]"
                  >
                    <span className="flex items-center gap-3">
                      <Calendar className="h-5 w-5" /> Vardiyalar
                    </span>
                    {openMenu.vardiyalar ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  {openMenu.vardiyalar && (
                    <div className="bg-slate-50/70 pb-2">
                      <button
                        onClick={() => navigateTo("shifts_plan")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <CalendarCheck className="h-4 w-4 text-[#F57C00]" />
                        Vardiya Planım
                      </button>
                      <button
                        onClick={() => navigateTo("shifts_slots")}
                        className="flex w-full items-center gap-3 px-7 py-2.5 text-left text-slate-800 hover:bg-blue-50"
                      >
                        <CalendarPlus className="h-4 w-4 text-[#F57C00]" />
                        Slot Seçimi
                      </button>
                    </div>
                  )}
                </div>

                {/* ACİL TALEPLERİM */}
                <button
                  onClick={() => navigateTo("emergency")}
                  className="flex w-full items-center gap-3 px-4 py-3.5 font-semibold text-[#0D47A1] hover:bg-blue-50"
                >
                  <Zap className="h-5 w-5" /> Acil Taleplerim
                </button>

                {/* TEMA & GÖRÜNÜM */}
                <button
                  onClick={() => {
                    setDrawerOpen(false);
                    setThemeModalOpen(true);
                  }}
                  className="flex w-full items-center justify-between px-4 py-3.5 font-semibold text-[#0D47A1] hover:bg-purple-50"
                >
                  <span className="flex items-center gap-3">
                    <Palette className="h-5 w-5 text-purple-600" /> Tema & Görünüm
                  </span>
                  <span className="flex items-center gap-1">
                    {theme.swatch.map((hex) => (
                      <span
                        key={hex}
                        style={{ backgroundColor: hex }}
                        className="h-3 w-3 rounded-full border border-white shadow-xs"
                      />
                    ))}
                  </span>
                </button>

                {/* UYGULAMA İZİNLERİ */}
                <button
                  onClick={() => navigateTo("permissions")}
                  className="flex w-full items-center gap-3 px-4 py-3.5 font-semibold text-[#0D47A1] hover:bg-blue-50"
                >
                  <Sliders className="h-5 w-5" /> Uygulama İzinleri
                </button>
              </nav>

              {/* FOOTER: ÇIKIŞ YAP + VERSION */}
              <div className="border-t border-slate-200 p-4 space-y-2.5 bg-white">
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/60 py-2.5 text-sm font-bold text-[#E53935] hover:bg-red-100"
                >
                  <LogOut className="h-4 w-4" /> Çıkış Yap
                </button>
                <div className="text-center text-xs text-slate-400">
                  Fıtı Fıtı Kurye · Versiyon 3.0.9
                </div>
              </div>
            </div>

            {/* BACKDROP */}
            <div
              onClick={() => setDrawerOpen(false)}
              className="flex-1 bg-slate-900/50 backdrop-blur-[1px]"
            />
          </div>
        )}

        {/* PREMIUM THEME PICKER BOTTOM SHEET */}
        {themeModalOpen && (
          <div className="absolute inset-0 z-50 flex items-end bg-slate-900/55 backdrop-blur-[2px]">
            <div className="w-full rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    style={{ background: theme.headerGradient }}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
                  >
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900">
                      Premium Tema Seçimi
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Gözüne ve sürüş saatine en uygun görünümü seç
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setThemeModalOpen(false)}
                  className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {COURIER_THEMES.map((t) => {
                  const selected = t.id === theme.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => selectTheme(t.id)}
                      className={`flex w-full items-center justify-between rounded-2xl border-2 p-3 text-left transition ${
                        selected
                          ? "border-purple-600 bg-purple-50/60 shadow-sm"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          style={{ background: t.headerGradient }}
                          className="relative h-12 w-12 shrink-0 rounded-xl shadow-md overflow-hidden flex items-end justify-end p-1.5"
                        >
                          <span
                            style={{ backgroundColor: t.accent }}
                            className="h-3.5 w-3.5 rounded-full border-2 border-white shadow"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-xs text-slate-900 truncate">
                              {t.name}
                            </span>
                            {t.badge && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-extrabold text-amber-800">
                                {t.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {t.subtitle}
                          </div>
                          <div className="flex items-center gap-1 mt-1.5">
                            {t.swatch.map((hex) => (
                              <span
                                key={hex}
                                style={{ backgroundColor: hex }}
                                className="h-2.5 w-6 rounded-full"
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                      {selected && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-purple-600 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setThemeModalOpen(false)}
                style={{ background: theme.headerGradient }}
                className="w-full rounded-xl py-3 text-xs font-extrabold text-white shadow-md"
              >
                Seçili Temayla Devam Et
              </button>
            </div>
          </div>
        )}

        {/* MANDATORY GPS LOCATION GATE OVERLAY */}
        {!locationGranted && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-5">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl space-y-4">
              <div
                style={{ background: theme.headerGradient }}
                className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-lg"
              >
                <MapPin className="h-8 w-8" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Canlı Konum İzni Zorunludur
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Haritada gerçek konumunuzun görünmesi ve size en yakın paketlerin
                  atanabilmesi için konum izni vermeniz gerekmektedir.
                </p>
              </div>

              {!locationDenied ? (
                <button
                  onClick={requestLocation}
                  disabled={locationLoading}
                  style={{ background: theme.headerGradient }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg active:scale-[0.98] transition disabled:opacity-60"
                >
                  <MapPin className="h-4 w-4" />
                  {locationLoading
                    ? "Konum İsteniyor..."
                    : "Konuma İzin Ver (GPS Başlat)"}
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-left text-xs text-red-900 space-y-1.5">
                    <div className="font-extrabold text-red-700">
                      Tarayıcıda Konum Daha Önce Engellenmiş:
                    </div>
                    <ol className="list-decimal pl-4 space-y-1 text-[11px] leading-relaxed">
                      <li>
                        Üstteki adres çubuğunun solundaki <b>🔒 Kilit / Ayarlar</b>{" "}
                        simgesine dokun.
                      </li>
                      <li>
                        <b>İzinler → Konum → İzin Ver</b> seçeneğini aç.
                      </li>
                      <li>
                        Aşağıdaki <b>Sayfayı Yenile</b> butonuna bas.
                      </li>
                    </ol>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={requestLocation}
                      className="rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700"
                    >
                      Tekrar Dene
                    </button>
                    <button
                      onClick={() => window.location.reload()}
                      style={{ background: theme.headerGradient }}
                      className="rounded-xl py-2.5 text-xs font-extrabold text-white"
                    >
                      Sayfayı Yenile
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
