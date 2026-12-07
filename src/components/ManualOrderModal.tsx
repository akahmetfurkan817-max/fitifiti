"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { Branch, PaymentMethod, PlatformType } from "@/lib/types";

interface ManualOrderModalProps {
  branches: Branch[];
  onClose: () => void;
  onCreated: () => void;
}

export default function ManualOrderModal({
  branches,
  onClose,
  onCreated,
}: ManualOrderModalProps) {
  const [branchId, setBranchId] = useState(branches[0]?.id || "");
  const [platform, setPlatform] = useState<PlatformType>("MANUAL");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("220");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [note, setNote] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !address.trim()) return;
    setSaving(true);
    try {
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          platform,
          customerName,
          customerPhone,
          address,
          amount: Number(amount) || 0,
          paymentMethod,
          note,
          scheduledFor: scheduledFor || null,
        }),
      });
      onCreated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between bg-brand-navy px-5 py-3.5 text-white">
          <h3 className="font-bold text-sm">Yeni Manuel Sipariş Ekle</h3>
          <button
            onClick={onClose}
            className="rounded p-1 hover:bg-white/10 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Şube / Restoran
              </label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sipariş Kaynağı
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlatformType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
              >
                <option value="MANUAL">Telefon / Manuel</option>
                <option value="YEMEKSEPETI">Yemeksepeti</option>
                <option value="GETIR">Getir Yemek</option>
                <option value="TRENDYOL">Trendyol Yemek</option>
                <option value="MIGROS">Migros Yemek</option>
                <option value="CUSTOM_API">Birleşik API</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Müşteri Adı *
              </label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Örn: Ahmet Yılmaz"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Telefon
              </label>
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="05XX XXX XX XX"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Teslimat Adresi *
            </label>
            <textarea
              required
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Mahalle, sokak, bina no, kat/daire..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tutar (₺)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Ödeme Tipi
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
              >
                <option value="CASH">Nakit</option>
                <option value="CARD">Kapıda Kart</option>
                <option value="ONLINE">Online</option>
                <option value="MEAL_CARD">Yemek Kartı</option>
                <option value="ONLINE_MEAL">Online Y.K.</option>
                <option value="OTHER">Diğer</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                İleri Tarih (Ops.)
              </label>
              <input
                type="time"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Sipariş Notu
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Zile basmayın, acı sos ekleyin..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-orange focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand-orange px-5 py-2 text-xs font-bold text-white hover:bg-brand-orangeHover disabled:opacity-60"
            >
              {saving ? "Ekleniyor..." : "Siparişi Oluştur"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
