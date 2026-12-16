"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, LogOut, Package, Plus, RefreshCw, Store, Truck } from "lucide-react";
import type { Branch, DatabaseState, Order, PaymentMethod } from "@/lib/types";
import { PAYMENT_LABELS, PLATFORM_META, formatTime, formatTRY } from "@/lib/format";

export default function DukkanPortalPage() {
  const [branch, setBranch] = useState<Branch | null>(null);
  const [state, setState] = useState<DatabaseState | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Quick courier call form
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [note, setNote] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("geliyaa_branch");
      if (saved) {
        try {
          setBranch(JSON.parse(saved));
        } catch {
          // ignore
        }
      }
    }
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;
      const data: DatabaseState = await res.json();
      setState(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!branch) return;
    fetchState();
    const timer = setInterval(fetchState, 5000);
    return () => clearInterval(timer);
  }, [branch, fetchState]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "branch", identifier, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.branch) {
        setError(data.error || "Giriş başarısız.");
        return;
      }
      localStorage.setItem("geliyaa_branch", JSON.stringify(data.branch));
      setBranch(data.branch);
      setPassword("");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("geliyaa_branch");
    setBranch(null);
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branch) return;
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchId: branch.id,
        platform: "MANUAL",
        customerName,
        customerPhone,
        address,
        amount: Number(amount) || 0,
        paymentMethod,
        note: note || undefined,
      }),
    });
    if (res.ok) {
      setCustomerName("");
      setCustomerPhone("");
      setAddress("");
      setAmount("");
      setNote("");
      setToast("Kurye talebi Geliyaa Kurye operasyon paneline iletildi!");
      setTimeout(() => setToast(""), 3500);
      fetchState();
    }
  };

  if (!branch) {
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
              Dükkan / Restoran Sipariş Takip Paneli
            </p>
          </div>
          <form onSubmit={handleLogin} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Dükkan Adı veya Telefon
              </label>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Örn: Komagene veya 05348230581"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Dükkan Şifresi
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Varsayılan: 123456"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#1B3B2B] py-3 text-sm font-bold text-white hover:bg-[#26533D] transition"
            >
              {loading ? "Giriş Yapılıyor..." : "Dükkan Paneline Giriş Yap"}
            </button>
            <div className="text-center pt-1">
              <Link href="/" className="text-xs font-bold text-[#D97706] hover:underline">
                ← Yönetici Operasyon Paneli
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const myOrders: Order[] = (state?.orders || []).filter(
    (o) =>
      o.branchId === branch.id ||
      o.branchName.toLowerCase() === branch.name.toLowerCase()
  );
  const activeOrders = myOrders.filter(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
  );
  const deliveredOrders = myOrders.filter((o) => o.status === "DELIVERED");
  const totalRevenue = deliveredOrders.reduce((s, o) => s + o.amount, 0);

  return (
    <div className="min-h-screen bg-[#f4f7f4]">
      <header className="bg-gradient-to-r from-[#11261C] to-[#1B3B2B] text-white px-4 py-3 shadow-md">
        <div className="mx-auto max-w-5xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/geliyaa-logo.jpg"
              alt="Geliyaa Kurye"
              className="h-10 w-10 rounded-full object-cover ring-2 ring-[#D97706]/50 bg-white"
            />
            <div>
              <div className="font-extrabold text-sm flex items-center gap-1.5">
                <Store className="h-4 w-4 text-[#D97706]" /> {branch.name}
              </div>
              <div className="text-[11px] text-emerald-200/80">
                Geliyaa Kurye • {branch.address}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchState}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20 flex items-center gap-1"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Yenile
            </button>
            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-500/20 border border-red-400/30 px-3 py-1.5 text-xs font-bold text-red-100 hover:bg-red-500/30 flex items-center gap-1"
            >
              <LogOut className="h-3.5 w-3.5" /> Çıkış
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-4 space-y-5">
        {toast && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">
            {toast}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">Aktif / Bekleyen Paket</div>
            <div className="text-2xl font-extrabold text-[#1B3B2B] mt-1">{activeOrders.length}</div>
          </div>
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">Teslim Edilen</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{deliveredOrders.length}</div>
          </div>
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">Teslim Edilen Ciro</div>
            <div className="text-2xl font-extrabold text-[#D97706] mt-1">{formatTRY(totalRevenue)}</div>
          </div>
        </div>

        {/* QUICK COURIER CALL */}
        <form
          onSubmit={handleCreateOrder}
          className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm space-y-3"
        >
          <div className="font-bold text-sm text-[#1B3B2B] flex items-center gap-1.5">
            <Plus className="h-4 w-4 text-[#D97706]" /> Hızlı Kurye Çağır (Yeni Paket)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <input
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Müşteri Adı"
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Telefon (05xx...)"
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Tutar (TL)"
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Teslimat Adresi"
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2"
            />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="CASH">Nakit</option>
              <option value="CARD">Kapıda Kart</option>
              <option value="ONLINE">Online</option>
              <option value="MEAL_CARD">Yemek Kartı</option>
            </select>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Sipariş notu (opsiyonel)"
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#1B3B2B] text-white font-bold py-2 hover:bg-[#26533D]"
            >
              Kurye Çağır
            </button>
          </div>
        </form>

        {/* BRANCH ORDERS LIST */}
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-800 flex items-center gap-2">
            <Package className="h-4 w-4 text-[#1B3B2B]" /> Dükkan Siparişleri ({myOrders.length})
          </div>
          {myOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Bu dükkana ait henüz sipariş bulunmuyor.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myOrders.map((o) => {
                const pm = PLATFORM_META[o.platform];
                return (
                  <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${pm.bg} ${pm.text}`}>
                          {pm.label}
                        </span>
                        <span className="font-bold text-sm text-slate-800">{o.externalId}</span>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {formatTime(o.createdAt)}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        {o.customerName} • {o.customerPhone}
                      </div>
                      <div className="text-xs text-slate-500">{o.address}</div>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="font-extrabold text-sm text-[#1B3B2B]">
                        {formatTRY(o.amount)} ({PAYMENT_LABELS[o.paymentMethod]})
                      </div>
                      <div className="text-xs font-bold flex items-center justify-end gap-1">
                        {o.status === "DELIVERED" ? (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Teslim Edildi ({o.courierName || "Kurye"})
                          </span>
                        ) : o.courierName ? (
                          <span className="text-[#D97706] flex items-center gap-1">
                            <Truck className="h-3.5 w-3.5" /> Kurye: {o.courierName}
                          </span>
                        ) : (
                          <span className="text-slate-500">Kurye Bekliyor</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
