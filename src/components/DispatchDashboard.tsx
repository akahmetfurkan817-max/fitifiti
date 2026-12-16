"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Filter,
  Lock,
  LogOut,
  Map as MapIcon,
  PauseCircle,
  Phone,
  Plus,
  Search,
  Settings,
  Smartphone,
  Store,
  Truck,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  Courier,
  CourierRequest,
  DatabaseState,
  DispatchMode,
  Order,
  PlatformType,
  RequestType,
} from "@/lib/types";
import { PAYMENT_LABELS, PLATFORM_META, formatTime, formatTRY } from "@/lib/format";
import ManualOrderModal from "./ManualOrderModal";
import {
  BranchesView,
  CouriersView,
  IntegrationsView,
  ReportsView,
} from "./ManagementViews";

const LiveMap = dynamic(() => import("./LiveMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-500">
      Ücretsiz Harita Yükleniyor (OpenStreetMap / Leaflet)...
    </div>
  ),
});

type NavSection = "dispatch" | "couriers" | "branches" | "reports" | "integrations";
type OrderTab = "PENDING" | "ACTIVE" | "SCHEDULED";

function playNewOrderDing() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore autoplay restrictions
  }
}

export default function DispatchDashboard() {
  const [adminAuthed, setAdminAuthed] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [adminUser, setAdminUser] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [authError, setAuthError] = useState("");
  const [state, setState] = useState<DatabaseState | null>(null);
  const [section, setSection] = useState<NavSection>("dispatch");
  const [mobileDispatchTab, setMobileDispatchTab] = useState<"ORDERS" | "MAP" | "COURIERS">("ORDERS");
  const [orderTab, setOrderTab] = useState<OrderTab>("PENDING");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<PlatformType | "ALL">("ALL");
  const [showFilters, setShowFilters] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [requestModalType, setRequestModalType] = useState<RequestType | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ lat: number; lng: number; id?: string } | null>(null);
  const [dispatchToast, setDispatchToast] = useState("");

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    ONLINE: true,
    ON_DELIVERY: true,
    ON_BREAK: false,
    OFFLINE: false,
  });

  const prevPendingCountRef = useRef<number | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;
      const data: DatabaseState = await res.json();
      const pendingCount = data.orders.filter((o) => o.status === "PENDING").length;
      if (
        prevPendingCountRef.current !== null &&
        pendingCount > prevPendingCountRef.current
      ) {
        const diff = pendingCount - prevPendingCountRef.current;
        if (soundEnabled) playNewOrderDing();
        setDispatchToast(`Yeni ${diff} sipariş Geliyaa Kurye ekranına düştü!`);
        setTimeout(() => setDispatchToast(""), 5000);
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification("Geliyaa Kurye — Yeni Sipariş!", {
              body: `${diff} yeni paket teslimat bekliyor.`,
              icon: "/geliyaa-logo.jpg",
            });
          } catch {
            // ignore notification errors
          }
        }
      }
      prevPendingCountRef.current = pendingCount;
      setState(data);
    } catch {
      // ignore transient network errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setAdminAuthed(localStorage.getItem("ff_admin_auth") === "1");
    }
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (!adminAuthed) return;
    fetchState();
    const interval = setInterval(fetchState, 4000);
    return () => clearInterval(interval);
  }, [fetchState, adminAuthed]);

  // Safe Read-Only Auto-Sync with HesapKurye:
  // - On first open: pulls last 3 days (catches up orders from when PC was off)
  // - While open: polls every 15s for new live orders
  useEffect(() => {
    if (!adminAuthed) return;
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      Notification.requestPermission().catch(() => {});
    }
    let active = true;
    const syncLiveOrders = async (days: number) => {
      try {
        const res = await fetch("/api/integrations/hesapkurye", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "sync", days }),
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data.ok && data.importedCount > 0) {
          if (soundEnabled) playNewOrderDing();
          setDispatchToast(
            `HesapKurye'den ${data.importedCount} yeni gerçek sipariş düştü!`
          );
          setTimeout(() => setDispatchToast(""), 5000);
          fetchState();
        }
      } catch {
        // ignore background sync network errors
      }
    };
    // Immediate 3-day catch-up when panel opens
    syncLiveOrders(3);
    // Live 15-second polling while open
    const syncTimer = setInterval(() => syncLiveOrders(1), 15000);
    return () => {
      active = false;
      clearInterval(syncTimer);
    };
  }, [adminAuthed, soundEnabled, fetchState]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "admin", username: adminUser, password: adminPass }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setAuthError(data.error || "Giriş başarısız.");
      return;
    }
    localStorage.setItem("ff_admin_auth", "1");
    setAdminAuthed(true);
  };

  const handleAdminLogout = () => {
    localStorage.removeItem("ff_admin_auth");
    setAdminAuthed(false);
    setAdminPass("");
  };

  const handleSimulateOrder = async () => {
    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ simulate: true }),
    });
    if (soundEnabled) playNewOrderDing();
    fetchState();
  };

  const handleAssignCourier = async (orderId: string, courierId: string) => {
    await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courierId: courierId || null }),
    });
    fetchState();
  };

  const handleOrderStatus = async (orderId: string, status: Order["status"]) => {
    await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    fetchState();
  };

  const handleResolveRequest = async (id: string, status: "APPROVED" | "REJECTED") => {
    await fetch("/api/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    fetchState();
  };

  const handleAddJetons = async () => {
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addJetons: 100 }),
    });
    fetchState();
  };

  const handleDispatchModeChange = async (mode: DispatchMode) => {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dispatchMode: mode }),
    });
    const data = await res.json();
    const label =
      mode === "ADMIN_ONLY"
        ? "Yönetici Atamalı Mod aktif"
        : mode === "POOL"
        ? "Paket Havuzu Modu aktif (Kuryeler havuzdan seçer)"
        : `Akıllı Otomatik Dağıtım aktif${
            data.assignedCount > 0
              ? ` • ${data.assignedCount} bekleyen sipariş en uygun kuryelere atandı!`
              : ""
          }`;
    setDispatchToast(label);
    setTimeout(() => setDispatchToast(""), 4000);
    fetchState();
  };

  const couriersByGroup = useMemo(() => {
    const groups = {
      ONLINE: [] as Courier[],
      ON_DELIVERY: [] as Courier[],
      ON_BREAK: [] as Courier[],
      OFFLINE: [] as Courier[],
    };
    (state?.couriers || []).forEach((c) => {
      groups[c.status].push(c);
    });
    return groups;
  }, [state]);

  const filteredOrders = useMemo(() => {
    const list = state?.orders || [];
    const byTab = list.filter((o) => {
      if (orderTab === "PENDING") return o.status === "PENDING";
      if (orderTab === "ACTIVE")
        return (
          o.status === "ASSIGNED" ||
          o.status === "PICKED_UP" ||
          o.status === "DELAYED"
        );
      return o.status === "SCHEDULED";
    });
    return byTab.filter((o) => {
      if (platformFilter !== "ALL" && o.platform !== platformFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        o.customerName.toLowerCase().includes(q) ||
        o.externalId.toLowerCase().includes(q) ||
        o.branchName.toLowerCase().includes(q) ||
        o.address.toLowerCase().includes(q)
      );
    });
  }, [state, orderTab, platformFilter, searchQuery]);

  if (!authChecked) {
    return null;
  }

  if (!adminAuthed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#11261C] via-[#1B3B2B] to-[#26533D] p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden border border-white/10">
          <div className="bg-gradient-to-b from-[#11261C] to-[#1B3B2B] px-6 py-7 text-center text-white">
            <img
              src="/geliyaa-logo.jpg"
              alt="Geliyaa Kurye"
              className="mx-auto h-24 w-24 rounded-full object-cover shadow-lg ring-4 ring-[#D97706]/40 bg-white mb-3"
            />
            <h1 className="text-xl font-extrabold tracking-tight">Geliyaa Kurye</h1>
            <p className="text-xs text-emerald-200/90 mt-1">
              Kurye ve Teslimat Hizmetleri • Operasyon Paneli
            </p>
          </div>
          <form onSubmit={handleAdminLogin} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Kullanıcı Adı
              </label>
              <input
                required
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Şifre
              </label>
              <input
                required
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            {authError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                {authError}
              </div>
            )}
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B3B2B] py-3 text-sm font-bold text-white hover:bg-[#26533D] transition shadow-sm"
            >
              <Lock className="h-4 w-4" /> Panele Giriş Yap
            </button>
            <div className="flex items-center justify-center gap-4 pt-1">
              <Link
                href="/kurye"
                className="text-xs font-bold text-[#D97706] hover:underline"
              >
                Kurye Mobil Girişi →
              </Link>
              <span className="text-slate-300">•</span>
              <Link
                href="/dukkan"
                className="text-xs font-bold text-[#1B3B2B] hover:underline"
              >
                Dükkan Paneli →
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f4f7f4]">
        <div className="text-center space-y-3">
          <img
            src="/geliyaa-logo.jpg"
            alt="Geliyaa Kurye"
            className="mx-auto h-16 w-16 rounded-full object-cover shadow-md ring-2 ring-[#1B3B2B]/20 bg-white animate-pulse"
          />
          <p className="text-sm font-bold text-brand-navy">Geliyaa Kurye Yükleniyor...</p>
        </div>
      </div>
    );
  }

  const pendingCount = state.orders.filter((o) => o.status === "PENDING").length;
  const activeCount = state.orders.filter(
    (o) =>
      o.status === "ASSIGNED" ||
      o.status === "PICKED_UP" ||
      o.status === "DELAYED"
  ).length;
  const scheduledCount = state.orders.filter((o) => o.status === "SCHEDULED").length;

  const openBreakReqs = state.requests.filter(
    (r) => r.type === "BREAK" && r.status === "OPEN"
  );
  const openEmergencyReqs = state.requests.filter(
    (r) => r.type === "EMERGENCY" && r.status === "OPEN"
  );
  const openCancelReqs = state.requests.filter(
    (r) => r.type === "CANCEL" && r.status === "OPEN"
  );

  const availableCouriers = state.couriers.filter(
    (c) => c.status === "ONLINE" || c.status === "ON_DELIVERY"
  );

  const modalRequests: CourierRequest[] = requestModalType
    ? state.requests.filter((r) => r.type === requestModalType)
    : [];

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#f4f7f4]">
      {/* TOP BAR */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/90 bg-white px-2.5 sm:px-3 py-2 shadow-sm z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/geliyaa-logo.jpg"
              alt="Geliyaa Kurye"
              className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-full object-cover shadow-sm ring-2 ring-[#1B3B2B]/20 bg-white"
            />
            <div className="leading-tight truncate">
              <div className="font-extrabold text-brand-navy text-xs sm:text-sm tracking-tight truncate">
                GELİYAA KURYE
              </div>
              <div className="hidden sm:block text-[10px] font-semibold text-emerald-700/80">
                Kurye ve Teslimat Hizmetleri • Canlı Operasyon
              </div>
            </div>
          </div>

          <button
            onClick={handleSimulateOrder}
            title="Test Siparişi Düşür"
            className="flex items-center gap-1 rounded-lg bg-brand-orange/10 border border-brand-orange/30 px-2 sm:px-3 py-1.5 text-xs font-bold text-brand-orangeHover hover:bg-brand-orange hover:text-white transition shrink-0"
          >
            <Zap className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Test Siparişi Düşür</span>
          </button>

          <button
            onClick={() => setShowManualModal(true)}
            title="Manuel Sipariş"
            className="flex items-center gap-1 rounded-lg bg-brand-navy px-2 sm:px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-navyDark transition shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Manuel Sipariş</span>
          </button>

          {/* 3-MODE DISPATCH SWITCHER */}
          <div className="hidden xl:flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
            {(
              [
                { id: "ADMIN_ONLY", label: "Yönetici Atamalı", active: "bg-[#1B3B2B] text-white shadow-xs" },
                { id: "POOL", label: "Paket Havuzu", active: "bg-[#D97706] text-white shadow-xs" },
                { id: "AUTO", label: "Otomatik (AI)", active: "bg-emerald-600 text-white shadow-xs" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => handleDispatchModeChange(m.id)}
                className={`rounded-md px-2.5 py-1 transition ${
                  state.dispatchMode === m.id
                    ? m.active
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <Link
            href="/kurye"
            target="_blank"
            title="Kurye Ekranı (PWA)"
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 sm:px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            <Smartphone className="h-3.5 w-3.5 text-brand-orange" />
            <span className="hidden md:inline">Kurye Ekranı (PWA)</span>
          </Link>

          <button
            onClick={() => setSoundEnabled((s) => !s)}
            title={soundEnabled ? "Sipariş Sesi Açık" : "Sipariş Sesi Kapalı"}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-green-600" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {/* JETON BADGE */}
          <button
            onClick={handleAddJetons}
            title="Tıklayarak +100 Jeton ekle"
            className="hidden sm:flex items-center overflow-hidden rounded-md border border-slate-300 shadow-xs text-xs font-extrabold"
          >
            <span className="bg-white px-2.5 py-1 text-slate-700">JETON</span>
            <span className="bg-green-600 px-2.5 py-1 text-white">
              {state.jetonBalance}
            </span>
          </button>

          <button
            onClick={handleAdminLogout}
            title="Çıkış Yap"
            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* BODY */}
      {dispatchToast && (
        <div className="bg-emerald-600 px-4 py-1.5 text-center text-xs font-bold text-white shadow">
          {dispatchToast}
        </div>
      )}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* LEFT SIDEBAR (DESKTOP) */}
        <aside className="hidden md:flex w-14 shrink-0 flex-col items-center justify-between bg-brand-navy py-3 text-white shadow-md z-10">
          <div className="flex flex-col items-center gap-2 w-full">
            {(
              [
                { id: "dispatch", icon: MapIcon, label: "Canlı Operasyon" },
                { id: "couriers", icon: Truck, label: "Kuryeler" },
                { id: "branches", icon: Store, label: "Restoranlar / Şubeler" },
                { id: "reports", icon: BarChart3, label: "Kasa & Raporlar" },
                { id: "integrations", icon: Settings, label: "API & Entegrasyon" },
              ] as const
            ).map((nav) => {
              const Icon = nav.icon;
              const active = section === nav.id;
              return (
                <button
                  key={nav.id}
                  onClick={() => setSection(nav.id)}
                  title={nav.label}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition ${
                    active
                      ? "bg-brand-orange text-white shadow"
                      : "text-blue-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              onClick={() => setShowManualModal(true)}
              title="Yeni Manuel Sipariş Ekle"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-brand-orange transition"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="flex-1 min-w-0 overflow-hidden">
          {section === "couriers" && (
            <CouriersView state={state} onRefresh={fetchState} />
          )}
          {section === "branches" && (
            <BranchesView state={state} onRefresh={fetchState} />
          )}
          {section === "reports" && (
            <ReportsView state={state} onRefresh={fetchState} />
          )}
          {section === "integrations" && (
            <IntegrationsView state={state} onRefresh={fetchState} />
          )}

          {section === "dispatch" && (
            <div className="flex h-full flex-col gap-2 sm:gap-2.5 p-2 sm:p-2.5 overflow-hidden">
              {/* MOBILE SUB-TABS (Siparişler / Canlı Harita / Kuryeler) */}
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 border border-slate-200 shadow-xs lg:hidden shrink-0">
                {(
                  [
                    { id: "ORDERS", label: `Siparişler (${pendingCount + activeCount})` },
                    { id: "MAP", label: "Canlı Harita" },
                    { id: "COURIERS", label: `Kuryeler (${availableCouriers.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMobileDispatchTab(t.id)}
                    className={`rounded-lg py-2 text-[11px] font-extrabold transition ${
                      mobileDispatchTab === t.id
                        ? "bg-brand-navy text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* TOP HALF: COURIER PANEL + LIVE MAP */}
              <div
                className={`${
                  mobileDispatchTab === "ORDERS" ? "hidden lg:flex" : "flex"
                } flex-1 min-h-[260px] gap-2.5 overflow-hidden`}
              >
                {/* LEFT COURIER ACCORDION */}
                <div
                  className={`${
                    mobileDispatchTab === "COURIERS" ? "flex w-full" : "hidden lg:flex lg:w-60"
                  } shrink-0 flex-col gap-1.5 overflow-y-auto pr-0.5`}
                >
                  {(
                    [
                      {
                        key: "ONLINE",
                        label: "Çevrimiçi",
                        headerBg: "bg-brand-navy",
                        badge: "border-green-500 text-green-700 bg-green-50",
                      },
                      {
                        key: "ON_DELIVERY",
                        label: "Dağıtımda",
                        headerBg: "bg-brand-navy",
                        badge: "border-orange-400 text-orange-700 bg-orange-50",
                      },
                      {
                        key: "ON_BREAK",
                        label: "Molada",
                        headerBg: "bg-slate-600",
                        badge: "border-amber-400 text-amber-700 bg-amber-50",
                      },
                      {
                        key: "OFFLINE",
                        label: "Çevrimdışı",
                        headerBg: "bg-slate-500",
                        badge: "border-slate-300 text-slate-600 bg-slate-100",
                      },
                    ] as const
                  ).map((grp) => {
                    const list = couriersByGroup[grp.key];
                    const isOpen = openGroups[grp.key];
                    return (
                      <div
                        key={grp.key}
                        className="rounded-md border border-slate-200 bg-white overflow-hidden shadow-xs"
                      >
                        <button
                          onClick={() =>
                            setOpenGroups((prev) => ({
                              ...prev,
                              [grp.key]: !prev[grp.key],
                            }))
                          }
                          className={`flex w-full items-center justify-between px-3 py-2 text-xs font-bold text-white ${grp.headerBg}`}
                        >
                          <span>
                            {grp.label} ({list.length})
                          </span>
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {isOpen && (
                          <div className="divide-y divide-slate-100">
                            {list.length === 0 ? (
                              <div className="px-3 py-2 text-[11px] text-slate-400">
                                Kurye yok
                              </div>
                            ) : (
                              list.map((c) => (
                                <button
                                  key={c.id}
                                  onClick={() => {
                                    setFocusTarget({ lat: c.lat, lng: c.lng, id: c.id });
                                    setMobileDispatchTab("MAP");
                                  }}
                                  className="flex w-full items-center justify-between px-2.5 py-2 text-left hover:bg-blue-50/60 transition"
                                >
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-bold text-slate-800">
                                      {c.name}
                                    </div>
                                    <div className="text-[10px] font-semibold text-slate-400">
                                      {c.region}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      title="Üzerindeki paket"
                                      className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800"
                                    >
                                      {c.activeOrderCount}📦
                                    </span>
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${grp.badge}`}
                                    >
                                      {grp.label}
                                    </span>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* RIGHT MAP + ACTION STRIP */}
                <div
                  className={`${
                    mobileDispatchTab === "MAP" ? "flex" : "hidden lg:flex"
                  } flex-1 flex-col gap-2 min-w-0`}
                >
                  <div className="flex-1 min-h-0">
                    <LiveMap
                      couriers={state.couriers}
                      branches={state.branches}
                      orders={state.orders}
                      focusTarget={focusTarget}
                    />
                  </div>

                  {/* ACTION STRIP */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {showFilters && (
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                            <input
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Müşteri, sipariş no, adres..."
                              className="rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1 text-xs focus:border-brand-orange focus:outline-none"
                            />
                          </div>
                          <select
                            value={platformFilter}
                            onChange={(e) =>
                              setPlatformFilter(e.target.value as PlatformType | "ALL")
                            }
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                          >
                            <option value="ALL">Tüm Platformlar</option>
                            <option value="YEMEKSEPETI">Yemeksepeti</option>
                            <option value="GETIR">Getir Yemek</option>
                            <option value="TRENDYOL">Trendyol Yemek</option>
                            <option value="MIGROS">Migros Yemek</option>
                            <option value="CUSTOM_API">Birleşik API</option>
                            <option value="MANUAL">Manuel</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setRequestModalType("BREAK")}
                        className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                      >
                        <PauseCircle className="h-3.5 w-3.5 text-amber-500" />
                        Mola Talepleri
                        {openBreakReqs.length > 0 && (
                          <span className="rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">
                            {openBreakReqs.length}
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => setRequestModalType("EMERGENCY")}
                        className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                      >
                        <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                        Acil Talepler
                        {openEmergencyReqs.length > 0 && (
                          <span className="rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                            {openEmergencyReqs.length}
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => setRequestModalType("CANCEL")}
                        className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                      >
                        <XCircle className="h-3.5 w-3.5 text-rose-500" />
                        İptal Talepleri
                        {openCancelReqs.length > 0 && (
                          <span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                            {openCancelReqs.length}
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => setShowFilters((v) => !v)}
                        className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold shadow-xs ${
                          showFilters
                            ? "border-brand-orange bg-orange-50 text-brand-orangeHover"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <Search className="h-3.5 w-3.5" /> Sipariş Arama
                      </button>

                      <button
                        onClick={() => setShowFilters((v) => !v)}
                        className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                      >
                        <Filter className="h-3.5 w-3.5" /> Filtreler
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTTOM HALF: ORDER TABS & TABLE */}
              <div
                className={`${
                  mobileDispatchTab === "ORDERS"
                    ? "flex flex-1 min-h-0"
                    : "hidden lg:flex lg:h-[270px] lg:shrink-0"
                } flex-col rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden`}
              >
                {/* TABS */}
                <div className="grid grid-cols-3 border-b border-slate-200 text-xs font-bold">
                  <button
                    onClick={() => setOrderTab("PENDING")}
                    className={`py-2.5 transition ${
                      orderTab === "PENDING"
                        ? "bg-brand-orange text-white"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Teslimat Bekleyen Siparişler ({pendingCount})
                  </button>
                  <button
                    onClick={() => setOrderTab("ACTIVE")}
                    className={`py-2.5 border-x border-slate-200 transition ${
                      orderTab === "ACTIVE"
                        ? "bg-brand-navy text-white"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Teslimattaki Siparişler ({activeCount})
                  </button>
                  <button
                    onClick={() => setOrderTab("SCHEDULED")}
                    className={`py-2.5 transition ${
                      orderTab === "SCHEDULED"
                        ? "bg-purple-700 text-white"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    İleri Tarihli Siparişler ({scheduledCount})
                  </button>
                </div>

                {/* TABLE */}
                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200 z-10">
                      <tr>
                        <th className="px-3 py-2">Müşteri</th>
                        <th className="px-3 py-2">Adres & Şube</th>
                        <th className="px-3 py-2">Mesafe</th>
                        <th className="px-3 py-2">Saat</th>
                        <th className="px-3 py-2">Ödeme Bilgileri</th>
                        <th className="px-3 py-2 text-right">İşlemler / Kurye Ata</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-10 text-center text-xs text-slate-400"
                          >
                            Bu sekmede şu an sipariş bulunmuyor. Üstten{" "}
                            <span className="font-bold text-brand-orange">
                              Test Siparişi Düşür
                            </span>{" "}
                            butonuyla deneyebilirsin.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((o) => {
                          const meta = PLATFORM_META[o.platform];
                          return (
                            <tr
                              key={o.id}
                              onClick={() =>
                                setFocusTarget({ lat: o.lat, lng: o.lng, id: o.id })
                              }
                              className="hover:bg-orange-50/40 cursor-pointer transition"
                            >
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-2.5">
                                  <span
                                    title={meta.label}
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-extrabold text-xs shadow-xs ${meta.bg} ${meta.text}`}
                                  >
                                    {meta.short}
                                  </span>
                                  <div>
                                    <div className="font-bold text-slate-800">
                                      {o.externalId}
                                    </div>
                                    <div className="text-[11px] text-slate-600 flex items-center gap-1">
                                      {o.customerName}
                                      {o.customerPhone && (
                                        <span className="text-slate-400 inline-flex items-center gap-0.5">
                                          • <Phone className="h-2.5 w-2.5" /> {o.customerPhone}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="px-3 py-2.5 max-w-xs">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    {o.branchName}
                                  </span>
                                  {o.note && (
                                    <span className="truncate text-[10px] text-amber-700 font-semibold">
                                      Not: {o.note}
                                    </span>
                                  )}
                                </div>
                                <div className="truncate text-[11px] text-slate-600">
                                  {o.address}
                                </div>
                                {o.dispatchReason && (
                                  <div className="mt-0.5 inline-block rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                    ⚡ {o.dispatchReason}
                                  </div>
                                )}
                              </td>

                              <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap">
                                {o.distanceKm} km
                              </td>

                              <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-slate-400" />
                                  {o.scheduledFor || formatTime(o.createdAt)}
                                </span>
                              </td>

                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <div className="font-extrabold text-slate-800">
                                  {formatTRY(o.amount)}
                                </div>
                                <div className="text-[10px] font-semibold text-slate-500">
                                  {PAYMENT_LABELS[o.paymentMethod]}
                                </div>
                              </td>

                              <td
                                className="px-3 py-2.5 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  <select
                                    value={o.courierId || ""}
                                    onChange={(e) =>
                                      handleAssignCourier(o.id, e.target.value)
                                    }
                                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 focus:border-brand-orange focus:outline-none"
                                  >
                                    <option value="">Kurye Ata...</option>
                                    {availableCouriers.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.name} ({c.activeOrderCount}📦)
                                      </option>
                                    ))}
                                  </select>

                                  {(o.status === "ASSIGNED" ||
                                    o.status === "PICKED_UP" ||
                                    o.status === "DELAYED") && (
                                    <button
                                      onClick={() =>
                                        handleOrderStatus(o.id, "DELIVERED")
                                      }
                                      title="Teslim Edildi İşaretle"
                                      className="inline-flex items-center gap-1 rounded-md bg-green-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-green-700"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" /> Teslim
                                    </button>
                                  )}

                                  <button
                                    onClick={() =>
                                      handleOrderStatus(o.id, "CANCELLED")
                                    }
                                    title="İptal Et"
                                    className="rounded-md border border-rose-200 bg-rose-50 p-1 text-rose-600 hover:bg-rose-100"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="md:hidden shrink-0 grid grid-cols-5 border-t border-white/10 bg-brand-navy text-white z-20">
        {(
          [
            { id: "dispatch", icon: MapIcon, label: "Canlı" },
            { id: "couriers", icon: Truck, label: "Kuryeler" },
            { id: "branches", icon: Store, label: "Şubeler" },
            { id: "reports", icon: BarChart3, label: "Rapor" },
            { id: "integrations", icon: Settings, label: "API" },
          ] as const
        ).map((nav) => {
          const Icon = nav.icon;
          const active = section === nav.id;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => setSection(nav.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold transition ${
                active ? "bg-brand-orange text-white" : "text-emerald-100/80"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{nav.label}</span>
            </button>
          );
        })}
      </nav>

      {/* MANUAL ORDER MODAL */}
      {showManualModal && (
        <ManualOrderModal
          branches={state.branches}
          onClose={() => setShowManualModal(false)}
          onCreated={fetchState}
        />
      )}

      {/* COURIER REQUESTS MODAL */}
      {requestModalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between bg-brand-navy px-4 py-3 text-white">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Bell className="h-4 w-4 text-brand-orange" />
                {requestModalType === "BREAK"
                  ? "Mola Talepleri"
                  : requestModalType === "EMERGENCY"
                  ? "Acil Talepler"
                  : "İptal Talepleri"}
              </div>
              <button onClick={() => setRequestModalType(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 max-h-96 overflow-y-auto">
              {modalRequests.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-6">
                  Kayıtlı talep bulunmuyor.
                </p>
              ) : (
                modalRequests.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-200 p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        {r.courierName}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatTime(r.createdAt)}
                      </span>
                    </div>
                    <p className="text-slate-600">{r.message}</p>
                    {r.status === "OPEN" ? (
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleResolveRequest(r.id, "REJECTED")}
                          className="rounded bg-slate-100 px-3 py-1 font-bold text-slate-600 hover:bg-slate-200"
                        >
                          Reddet
                        </button>
                        <button
                          onClick={() => handleResolveRequest(r.id, "APPROVED")}
                          className="rounded bg-green-600 px-3 py-1 font-bold text-white hover:bg-green-700"
                        >
                          Onayla
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] font-bold text-slate-500">
                        Durum: {r.status === "APPROVED" ? "Onaylandı" : "Reddedildi"}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
