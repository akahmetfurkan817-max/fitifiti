"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  PlugZap,
  Plus,
  RefreshCw,
  Send,
  Store,
  Trash2,
  Truck,
  Wallet,
  Webhook,
} from "lucide-react";
import type {
  AutoDispatchConfig,
  Branch,
  Courier,
  CourierStatus,
  DatabaseState,
  DispatchMode,
  IntegrationConfig,
} from "@/lib/types";
import { formatTRY } from "@/lib/format";

interface ManagementProps {
  state: DatabaseState;
  onRefresh: () => void;
}

export function CouriersView({ state, onRefresh }: ManagementProps) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("123456");
  const [phone, setPhone] = useState("");
  const [region, setRegion] = useState("ÜNYE 1");
  const [plate, setPlate] = useState("");
  const [earnings, setEarnings] = useState("45");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch("/api/couriers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        username,
        password,
        phone,
        region,
        plate,
        earningsPerOrder: Number(earnings) || 45,
      }),
    });
    setName("");
    setUsername("");
    setPassword("123456");
    setPhone("");
    setPlate("");
    onRefresh();
  };

  const changeStatus = async (id: string, status: CourierStatus) => {
    await fetch("/api/couriers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    onRefresh();
  };

  const updateCredentials = async (id: string, currentUser?: string, currentPass?: string) => {
    const newUser = window.prompt("Kurye Kullanıcı Adı:", currentUser || "");
    if (newUser === null) return;
    const newPass = window.prompt("Kurye Giriş Şifresi:", currentPass || "123456");
    if (newPass === null) return;
    await fetch("/api/couriers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, username: newUser, password: newPass }),
    });
    onRefresh();
  };

  const handleDeleteCourier = async (id: string, name: string) => {
    if (!window.confirm(`${name} adlı kuryeyi silmek istiyor musunuz?`)) return;
    await fetch("/api/couriers", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    onRefresh();
  };

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Truck className="h-5 w-5 text-brand-orange" /> Kurye Yönetimi & Giriş Şifreleri
          </h2>
          <p className="text-xs text-slate-500">
            Kurye ekleyin, her kuryeye özel kullanıcı adı ve şifre atayın, vardiya ve hakedişlerini izleyin.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-2.5 rounded-xl bg-white p-4 border border-slate-200 shadow-sm"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ad Soyad"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Kullanıcı Adı"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Şifre (123456)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Telefon (05XX...)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          placeholder="Bölge (ÜNYE 1)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          value={plate}
          onChange={(e) => setPlate(e.target.value)}
          placeholder="Plaka"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          type="number"
          value={earnings}
          onChange={(e) => setEarnings(e.target.value)}
          placeholder="Paket Başı (₺)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-orange px-4 py-2 text-xs font-bold text-white hover:bg-brand-orangeHover"
        >
          <Plus className="h-4 w-4" /> Kurye Ekle
        </button>
      </form>

      <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Kurye</th>
              <th className="px-4 py-3">Kullanıcı Adı / Şifre</th>
              <th className="px-4 py-3">Bölge / Plaka</th>
              <th className="px-4 py-3">Telefon</th>
              <th className="px-4 py-3">Durum</th>
              <th className="px-4 py-3">Bugün Teslim</th>
              <th className="px-4 py-3">Hakediş</th>
              <th className="px-4 py-3 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.couriers.map((c: Courier) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-bold text-slate-800">{c.name}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                      {c.username || "-"} / {c.password || c.pin}
                    </span>
                    <button
                      onClick={() => updateCredentials(c.id, c.username, c.password || c.pin)}
                      className="text-[11px] font-bold text-brand-navy hover:underline"
                    >
                      Değiştir
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {c.region} • <span className="font-mono">{c.plate}</span>
                </td>
                <td className="px-4 py-3 text-slate-600">{c.phone}</td>
                <td className="px-4 py-3">
                  <select
                    value={c.status}
                    onChange={(e) =>
                      changeStatus(c.id, e.target.value as CourierStatus)
                    }
                    className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold"
                  >
                    <option value="ONLINE">Çevrimiçi</option>
                    <option value="ON_DELIVERY">Dağıtımda</option>
                    <option value="ON_BREAK">Molada</option>
                    <option value="OFFLINE">Çevrimdışı</option>
                  </select>
                </td>
                <td className="px-4 py-3 font-semibold text-slate-800">
                  {c.deliveredToday} paket
                </td>
                <td className="px-4 py-3 font-bold text-green-700">
                  {formatTRY(c.deliveredToday * c.earningsPerOrder)}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => handleDeleteCourier(c.id, c.name)}
                    title="Kuryeyi Sil"
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-bold text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Sil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BranchesView({ state, onRefresh }: ManagementProps) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("Komagene");
  const [region, setRegion] = useState("ÜNYE 1");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [fee, setFee] = useState("45");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch("/api/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        brand,
        region,
        address,
        phone,
        feePerDelivery: Number(fee) || 45,
      }),
    });
    setName("");
    setAddress("");
    setPhone("");
    onRefresh();
  };

  const handleDeleteBranch = async (id: string, name: string) => {
    if (!window.confirm(`${name} şubesini silmek istiyor musunuz?`)) return;
    await fetch("/api/branches", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    onRefresh();
  };

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      <div>
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <Store className="h-5 w-5 text-purple-700" /> Restoran & Şube Yönetimi
        </h2>
        <p className="text-xs text-slate-500">
          Anlaşmalı restoranlarınızı ve çiğ köfteci şubelerinizi buradan tanımlayın.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 md:grid-cols-6 gap-3 rounded-xl bg-white p-4 border border-slate-200 shadow-sm"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Şube Adı (Komagene 4)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="Marka"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          placeholder="Bölge"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Adres"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          type="number"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          placeholder="Paket Ücreti (₺)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-1.5 rounded-lg bg-purple-700 px-4 py-2 text-xs font-bold text-white hover:bg-purple-800"
        >
          <Plus className="h-4 w-4" /> Şube Ekle
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.branches.map((b: Branch) => (
          <div
            key={b.id}
            className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-sm">{b.name}</span>
              <span className="rounded-full bg-purple-100 text-purple-800 px-2.5 py-0.5 text-[11px] font-bold">
                {b.region}
              </span>
            </div>
            <p className="text-xs text-slate-500">{b.address}</p>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-500">{b.phone}</span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-green-700">
                  Paket: {formatTRY(b.feePerDelivery)}
                </span>
                <button
                  onClick={() => handleDeleteBranch(b.id, b.name)}
                  title="Şubeyi Sil"
                  className="rounded border border-red-200 bg-red-50 p-1 text-red-600 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReportsView({ state }: ManagementProps) {
  const delivered = state.orders.filter((o) => o.status === "DELIVERED");
  const totalRevenue = delivered.reduce((s, o) => s + o.amount, 0);
  const cashTotal = delivered
    .filter((o) => o.paymentMethod === "CASH")
    .reduce((s, o) => s + o.amount, 0);
  const cardTotal = delivered
    .filter((o) => o.paymentMethod === "CARD")
    .reduce((s, o) => s + o.amount, 0);
  const onlineTotal = delivered
    .filter((o) => o.paymentMethod === "ONLINE")
    .reduce((s, o) => s + o.amount, 0);

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      <div>
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <Wallet className="h-5 w-5 text-green-600" /> Gün Sonu Kasa & Hakediş Raporu
        </h2>
        <p className="text-xs text-slate-500">
          Teslim edilen siparişlerin ödeme dağılımı ve kurye bazlı kazanç özeti.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Toplam Ciro (Teslim)</div>
          <div className="text-xl font-extrabold text-slate-800 mt-1">
            {formatTRY(totalRevenue)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">{delivered.length} teslimat</div>
        </div>
        <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Kapıda Nakit</div>
          <div className="text-xl font-extrabold text-emerald-600 mt-1">
            {formatTRY(cashTotal)}
          </div>
        </div>
        <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Kapıda Kart (POS)</div>
          <div className="text-xl font-extrabold text-blue-600 mt-1">
            {formatTRY(cardTotal)}
          </div>
        </div>
        <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Online Ödeme</div>
          <div className="text-xl font-extrabold text-purple-600 mt-1">
            {formatTRY(onlineTotal)}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-800">
          Kurye Bazlı Günlük Hakediş
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Kurye</th>
              <th className="px-4 py-3">Bölge</th>
              <th className="px-4 py-3">Teslimat Adedi</th>
              <th className="px-4 py-3">Paket Başı</th>
              <th className="px-4 py-3">Toplam Hakediş</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.couriers.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-bold text-slate-800">{c.name}</td>
                <td className="px-4 py-3 text-slate-500">{c.region}</td>
                <td className="px-4 py-3 font-semibold">{c.deliveredToday}</td>
                <td className="px-4 py-3">{formatTRY(c.earningsPerOrder)}</td>
                <td className="px-4 py-3 font-bold text-green-700">
                  {formatTRY(c.deliveredToday * c.earningsPerOrder)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function IntegrationsView({ state, onRefresh }: ManagementProps) {
  const [items, setItems] = useState<IntegrationConfig[]>(state.integrations);
  const [dispatchMode, setDispatchMode] = useState<DispatchMode>(state.dispatchMode || "ADMIN_ONLY");
  const [autoCfg, setAutoCfg] = useState<AutoDispatchConfig>(
    state.autoDispatchConfig || {
      maxActivePerCourier: 3,
      preferSameRegion: true,
      maxDistanceKm: 10,
    }
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hkLoading, setHkLoading] = useState<"test" | "sync" | "sync30" | "branches" | null>(null);
  const [hkStatus, setHkStatus] = useState<{
    ok: boolean;
    restaurantLabel?: string | null;
    paymentMethodsCount?: number;
    modposReachable?: boolean;
    modposPackageCount?: number;
    error?: string | null;
    checkedAt?: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/integrations/hesapkurye", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (mounted && data && typeof data.ok === "boolean") {
          setHkStatus({
            ok: data.ok,
            restaurantLabel: data.restaurantLabel,
            error: data.error,
          });
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const getCustomCfgPayload = () => {
    const custom = items.find((i) => i.id === "CUSTOM_API");
    return {
      apiUrl: custom?.apiUrl || "https://api.hesapkurye.com",
      apiKey: custom?.apiKey?.trim() || "",
      apiSecret: custom?.apiSecret?.trim() || "",
      restaurantId: custom?.vendorId?.trim() || "",
    };
  };

  const testHesapKurye = async () => {
    setHkLoading("test");
    try {
      const res = await fetch("/api/integrations/hesapkurye", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", ...getCustomCfgPayload() }),
      });
      const data = await res.json();
      setHkStatus(data);
      if (data.ok) {
        setSavedMsg(
          `HesapKurye canlı bağlantı başarılı! (${data.restaurantLabel || "Bağlı"} • ${data.paymentMethodsCount || 0} ödeme yöntemi)`
        );
        onRefresh();
      } else {
        setSavedMsg(`HesapKurye bağlantı hatası: ${data.error || "Bilinmeyen hata"}`);
      }
      setTimeout(() => setSavedMsg(""), 6000);
    } catch (err) {
      setSavedMsg(`Bağlantı testi başarısız: ${String(err)}`);
    } finally {
      setHkLoading(null);
    }
  };

  const syncHesapKurye = async (days = 1) => {
    setHkLoading(days > 1 ? "sync30" : "sync");
    try {
      const res = await fetch("/api/integrations/hesapkurye", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync", days, ...getCustomCfgPayload() }),
      });
      const data = await res.json();
      if (data.ok) {
        setSavedMsg(
          data.importedCount > 0
            ? `HesapKurye senkronize edildi (${days} gün): ${data.importedCount} yeni gerçek sipariş Geliyaa Kurye havuzuna aktarıldı!`
            : `HesapKurye (${days} gün) kontrol edildi: ${data.fetchedCount || 0} paket bulundu, yeni bekleyen sipariş yok.`
        );
        onRefresh();
      } else {
        setSavedMsg(`Senkronizasyon hatası: ${data.error || "Bilinmeyen hata"}`);
      }
      setTimeout(() => setSavedMsg(""), 6000);
    } catch (err) {
      setSavedMsg(`Senkronizasyon başarısız: ${String(err)}`);
    } finally {
      setHkLoading(null);
    }
  };

  const syncUnyeBranches = async () => {
    setHkLoading("branches");
    try {
      const res = await fetch("/api/integrations/hesapkurye", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_branches", ...getCustomCfgPayload() }),
      });
      const data = await res.json();
      if (data.ok) {
        setSavedMsg(
          `HesapKurye'den ${data.foundCount} gerçek Ünye şubesi tarandı, ${data.addedCount} yeni şube eklendi!`
        );
        onRefresh();
      } else {
        setSavedMsg(`Şube senkronizasyon hatası: ${data.error || "Bilinmeyen hata"}`);
      }
      setTimeout(() => setSavedMsg(""), 6000);
    } catch (err) {
      setSavedMsg(`Şube çekme başarısız: ${String(err)}`);
    } finally {
      setHkLoading(null);
    }
  };

  const saveDispatchSettings = async (runAutoNow = false, overrideMode?: DispatchMode) => {
    const modeToSave = overrideMode || dispatchMode;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispatchMode: modeToSave,
          autoDispatchConfig: autoCfg,
          runAutoNow,
        }),
      });
      const data = await res.json();
      setDispatchMode(modeToSave);
      setSavedMsg(
        data.assignedCount > 0
          ? `Dağıtım modu kaydedildi ve ${data.assignedCount} bekleyen sipariş en uygun kuryelere otomatik atandı!`
          : "Dağıtım modu ve otomatik kurallar kaydedildi!"
      );
      setTimeout(() => setSavedMsg(""), 3500);
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://geliyaakurye.com";

  const webhookPathFor = (id: string) => {
    const slug =
      id === "CUSTOM_API"
        ? "hesapkurye"
        : id.toLowerCase();
    return `${origin}/api/webhooks/${slug}`;
  };

  const updateItem = (idx: number, patch: Partial<IntegrationConfig>) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integrations: items }),
      });
      setSavedMsg("Entegrasyon ayarları kaydedildi!");
      setTimeout(() => setSavedMsg(""), 3000);
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const sendWebhookTest = async (id: string) => {
    const slug = id === "CUSTOM_API" ? "hesapkurye" : id.toLowerCase();
    await fetch(`/api/webhooks/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        externalId: `#${slug.slice(0, 3).toUpperCase()}-${Math.floor(10000 + Math.random() * 89999)}`,
        customerName: "Webhook Test Müşteri",
        customerPhone: "0532 000 00 00",
        address: "Kaledere Mah. Webhook Test Cad. No:1, Ünye",
        amount: 245,
        paymentMethod: "ONLINE",
        note: `${id} üzerinden gelen canlı Webhook testi`,
      }),
    });
    onRefresh();
    setSavedMsg(`${id} Webhook test siparişi Canlı Operasyon ekranına düştü!`);
    setTimeout(() => setSavedMsg(""), 3500);
  };

  const copyUrl = (id: string) => {
    navigator.clipboard.writeText(webhookPathFor(id));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Webhook className="h-5 w-5 text-[#1B3B2B]" /> HesapKurye & Platform Entegrasyonları
          </h2>
          <p className="text-xs text-slate-500">
            HesapKurye / Yemek Pos / Dış Kaynak / Mod Pos bağlantısını yönetin; Trendyol, Yemeksepeti, Getir ve Migros siparişlerini tek havuzda toplayın.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-brand-navy px-5 py-2 text-xs font-bold text-white hover:bg-brand-navyDark disabled:opacity-60"
        >
          {saving ? "Kaydediliyor..." : "Tüm Ayarları Kaydet"}
        </button>
      </div>

      {savedMsg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            savedMsg.includes("hata") || savedMsg.includes("başarısız")
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {savedMsg}
        </div>
      )}

      {/* LIVE HESAPKURYE / UNIFIED POS CONNECTION CARD */}
      <div className="rounded-xl bg-gradient-to-r from-[#11261C] via-[#1B3B2B] to-[#26533D] p-5 text-white shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/geliyaa-logo.jpg"
              alt="Geliyaa Kurye"
              className="h-12 w-12 rounded-full object-cover ring-2 ring-[#D97706]/60 bg-white shadow"
            />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold tracking-tight">
                  HesapKurye Canlı POS Köprüsü (Yemek Pos • Dış Kaynak • Mod Pos)
                </h3>
                <span className="rounded-full bg-emerald-400/20 border border-emerald-300/40 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  {hkStatus?.ok ? `Bağlı: ${hkStatus.restaurantLabel}` : "Anahtarlar Tanımlı (.env)"}
                </span>
              </div>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                Salt Okunur Güvenli Mod aktif: Yemeksepeti, Getir, Trendyol ve Migros siparişleri her 20 saniyede bir otomatik çekilir; mevcut canlı HesapKurye sisteminize hiçbir değişiklik yapılmaz.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={testHesapKurye}
              disabled={hkLoading !== null}
              className="flex items-center gap-1.5 rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#B45309] disabled:opacity-60 transition shadow-sm"
            >
              <PlugZap className="h-3.5 w-3.5" />
              {hkLoading === "test" ? "Test Ediliyor..." : "Bağlantıyı Test Et (Canlı API)"}
            </button>
            <button
              type="button"
              onClick={() => syncHesapKurye(1)}
              disabled={hkLoading !== null}
              className="flex items-center gap-1.5 rounded-lg bg-white/15 border border-white/25 px-3 py-2 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-60 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${hkLoading === "sync" ? "animate-spin" : ""}`} />
              {hkLoading === "sync" ? "Çekiliyor..." : "Canlı Siparişleri Çek"}
            </button>
            <button
              type="button"
              onClick={() => syncHesapKurye(30)}
              disabled={hkLoading !== null}
              className="flex items-center gap-1.5 rounded-lg bg-white/15 border border-white/25 px-3 py-2 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-60 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${hkLoading === "sync30" ? "animate-spin" : ""}`} />
              {hkLoading === "sync30" ? "Taranıyor..." : "Geçmiş Dahil (30 Gün)"}
            </button>
            <button
              type="button"
              onClick={syncUnyeBranches}
              disabled={hkLoading !== null}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500/25 border border-emerald-300/40 px-3 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-60 transition"
            >
              <Store className="h-3.5 w-3.5" />
              {hkLoading === "branches" ? "Şubeler Çekiliyor..." : "Ünye Şubelerini Çek"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-2">
            <div className="text-[10px] text-emerald-200/80 font-semibold">API Sunucusu</div>
            <div className="font-mono font-bold text-white truncate">https://api.hesapkurye.com</div>
          </div>
          <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-2">
            <div className="text-[10px] text-emerald-200/80 font-semibold">Mod Pos / Proje</div>
            <div className="font-bold text-white">Restoran ID: 2314 • Proje ID: 3</div>
          </div>
          <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-2">
            <div className="text-[10px] text-emerald-200/80 font-semibold">Canlı Test Sonucu</div>
            <div className="font-bold text-emerald-200 truncate">
              {hkStatus
                ? hkStatus.ok
                  ? `${hkStatus.restaurantLabel} • ${hkStatus.paymentMethodsCount ?? 0} Ödeme Tipi`
                  : `Hata: ${hkStatus.error}`
                : "Test için sağdaki butona tıklayın"}
            </div>
          </div>
        </div>
      </div>

      {/* 3-MODE DISPATCH ENGINE SETTINGS CARD */}
      <div className="rounded-xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#1B3B2B]">
              Sipariş Dağıtım Modu (3 Seçenekli Akıllı Motor)
            </h3>
            <p className="text-xs text-slate-500">
              Gelen siparişlerin kuryelere nasıl dağıtılacağını tek tıkla belirleyin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => saveDispatchSettings(true)}
            disabled={saving}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            ⚡ Kuralları Kaydet & Bekleyenleri Akıllı Dağıt
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              {
                id: "ADMIN_ONLY",
                title: "1. Yönetici Atamalı",
                desc: "Gelen siparişler sadece yönetici ekranına düşer. Kuryeler havuzdan çekemez; yönetici kontrol edip manuel atar.",
                activeBorder: "border-[#0D47A1] bg-blue-50/70",
              },
              {
                id: "POOL",
                title: "2. Paket Havuzu",
                desc: "Siparişler Paket Havuzu'na düşer, kuryelere sesli bildirim gider ve uygun kurye paketi kendi kabul eder.",
                activeBorder: "border-[#F57C00] bg-orange-50/70",
              },
              {
                id: "AUTO",
                title: "3. Akıllı Otomatik Dağıtım",
                desc: "Sistem dükkana yakınlık (%45), kurye müsaitliği (%30), bölge eşleşmesi (%15) ve adil dağılım (%10) skoruna göre anında otomatik atar.",
                activeBorder: "border-emerald-600 bg-emerald-50/70",
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => saveDispatchSettings(opt.id === "AUTO", opt.id)}
              className={`rounded-xl border-2 p-3.5 text-left transition ${
                dispatchMode === opt.id
                  ? opt.activeBorder
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-slate-800">{opt.title}</span>
                {dispatchMode === opt.id && (
                  <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                    Aktif
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                {opt.desc}
              </p>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Kurye Başı Maks. Aktif Paket
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={autoCfg.maxActivePerCourier}
              onChange={(e) =>
                setAutoCfg((c) => ({
                  ...c,
                  maxActivePerCourier: Number(e.target.value) || 3,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Dükkana Maks. Uzaklık (km)
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={autoCfg.maxDistanceKm}
              onChange={(e) =>
                setAutoCfg((c) => ({
                  ...c,
                  maxDistanceKm: Number(e.target.value) || 10,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <label className="flex items-center gap-2 pt-5 font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoCfg.preferSameRegion}
              onChange={(e) =>
                setAutoCfg((c) => ({ ...c, preferSameRegion: e.target.checked }))
              }
              className="h-4 w-4 accent-emerald-600"
            />
            Aynı Bölgedeki Kuryeye Öncelik Ver
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {items.map((cfg, idx) => (
          <div
            key={cfg.id}
            className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm text-slate-800">{cfg.name}</div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.enabled}
                  onChange={(e) => updateItem(idx, { enabled: e.target.checked })}
                  className="h-4 w-4 accent-brand-orange"
                />
                Aktif
              </label>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 flex items-center justify-between gap-2">
              <div className="truncate text-[11px] font-mono text-slate-600">
                <span className="font-bold text-slate-800">Webhook URL: </span>
                {webhookPathFor(cfg.id)}
              </div>
              <button
                type="button"
                onClick={() => copyUrl(cfg.id)}
                className="shrink-0 flex items-center gap-1 rounded bg-white border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copiedId === cfg.id ? (
                  <>
                    <Check className="h-3 w-3 text-green-600" /> Kopyalandı
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Kopyala
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Bağlantı Modu
                </label>
                <select
                  value={cfg.mode}
                  onChange={(e) =>
                    updateItem(idx, {
                      mode: e.target.value as "WEBHOOK" | "POLLING",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="WEBHOOK">Webhook (Anlık İtme)</option>
                  <option value="POLLING">REST API (Periyodik Çekme)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Supplier / Vendor ID
                </label>
                <input
                  value={cfg.vendorId}
                  onChange={(e) => updateItem(idx, { vendorId: e.target.value })}
                  placeholder="Örn: 123456"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  API Key / Token
                </label>
                <input
                  value={cfg.apiKey}
                  onChange={(e) => updateItem(idx, { apiKey: e.target.value })}
                  placeholder="API Anahtarı"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  API Secret
                </label>
                <input
                  type="password"
                  value={cfg.apiSecret}
                  onChange={(e) => updateItem(idx, { apiSecret: e.target.value })}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => sendWebhookTest(cfg.id)}
                className="flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-200 px-3 py-1.5 text-[11px] font-bold text-sky-700 hover:bg-sky-100"
              >
                <Send className="h-3.5 w-3.5" /> Test Siparişi Gönder (Webhook)
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
