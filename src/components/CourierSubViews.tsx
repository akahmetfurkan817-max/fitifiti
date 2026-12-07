"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CalendarX,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Headphones,
  List,
  MapPin,
  MessageSquarePlus,
  PieChart,
  Receipt,
  Search,
  ShieldCheck,
  Store,
  Volume2,
  X,
} from "lucide-react";
import type {
  Courier,
  CourierRequest,
  DatabaseState,
  EmergencyCategory,
  Order,
  PaymentMethod,
} from "@/lib/types";
import {
  EMERGENCY_CATEGORY_LABELS,
  PAYMENT_LABELS,
  formatDateTime,
  formatTRY,
} from "@/lib/format";

function getDefaultRange() {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - 1);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  return {
    startDate: fmt(start),
    startTime: "06:00",
    endDate: fmt(now),
    endTime: "23:59",
  };
}

function filterOrdersByRange(
  orders: Order[],
  courierId: string,
  startDate: string,
  startTime: string,
  endDate: string,
  endTime: string
) {
  const startMs = new Date(`${startDate}T${startTime}:00`).getTime();
  const endMs = new Date(`${endDate}T${endTime}:59`).getTime();
  return orders.filter((o) => {
    if (o.courierId !== courierId || o.status !== "DELIVERED") return false;
    const ts = new Date(o.deliveredAt || o.createdAt).getTime();
    return ts >= startMs && ts <= endMs;
  });
}

function summarizePayments(orders: Order[]) {
  const sums: Record<PaymentMethod, number> = {
    CASH: 0,
    CARD: 0,
    ONLINE: 0,
    MEAL_CARD: 0,
    ONLINE_MEAL: 0,
    OTHER: 0,
  };
  let total = 0;
  for (const o of orders) {
    const key: PaymentMethod = sums[o.paymentMethod] !== undefined ? o.paymentMethod : "OTHER";
    sums[key] += o.amount;
    total += o.amount;
  }
  return { count: orders.length, total, sums };
}

function DateRangeFilter({
  startDate,
  startTime,
  endDate,
  endTime,
  onChange,
  onQuery,
}: {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  onChange: (patch: Partial<{ startDate: string; startTime: string; endDate: string; endTime: string }>) => void;
  onQuery: () => void;
}) {
  return (
    <div className="bg-white px-4 py-3.5 border-b border-slate-200 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Başlangıç Tarihi ve Saati
          </label>
          <div className="flex rounded-xl border border-slate-200 bg-white overflow-hidden">
            <input
              type="date"
              value={startDate}
              onChange={(e) => onChange({ startDate: e.target.value })}
              className="w-full px-2 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
            />
            <input
              type="time"
              value={startTime}
              onChange={(e) => onChange({ startTime: e.target.value })}
              className="w-20 border-l border-slate-200 px-1.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Bitiş Tarihi ve Saati
          </label>
          <div className="flex rounded-xl border border-slate-200 bg-white overflow-hidden">
            <input
              type="date"
              value={endDate}
              onChange={(e) => onChange({ endDate: e.target.value })}
              className="w-full px-2 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
            />
            <input
              type="time"
              value={endTime}
              onChange={(e) => onChange({ endTime: e.target.value })}
              className="w-20 border-l border-slate-200 px-1.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <button
        onClick={onQuery}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D47A1] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#1565C0] active:scale-[0.99] transition"
      >
        <Search className="h-4 w-4" /> Sorgula
      </button>
    </div>
  );
}

function PaymentBreakdownGrid({
  summary,
  showTotalCard,
}: {
  summary: ReturnType<typeof summarizePayments>;
  showTotalCard: boolean;
}) {
  const breakdown: { label: string; value: number }[] = [
    { label: "Nakit", value: summary.sums.CASH },
    { label: "Kapıda Kart", value: summary.sums.CARD },
    { label: "Online", value: summary.sums.ONLINE },
    { label: "Yemek Kartı", value: summary.sums.MEAL_CARD },
    { label: "Online Y.K.", value: summary.sums.ONLINE_MEAL },
    { label: "Diğer", value: summary.sums.OTHER },
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 text-sm font-bold text-[#0D47A1]">
        <PieChart className="h-4 w-4" /> Ödeme Özeti
      </div>

      {showTotalCard ? (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-white p-3.5 text-center border border-slate-200/80 shadow-xs">
            <div className="text-xs text-slate-500">Paket Sayısı</div>
            <div className="mt-1 text-base font-extrabold text-[#0D47A1]">
              {summary.count}
            </div>
          </div>
          <div className="rounded-xl bg-white p-3.5 text-center border border-slate-200/80 shadow-xs">
            <div className="text-xs text-slate-500">Toplam Tutar</div>
            <div className="mt-1 text-base font-extrabold text-[#0D47A1]">
              {formatTRY(summary.total)}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-white p-3.5 text-center border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500">Paket Sayısı</div>
          <div className="mt-1 text-base font-extrabold text-[#0D47A1]">
            {summary.count}
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        {breakdown.map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-white p-3 text-center border border-slate-200/80 shadow-xs"
          >
            <div className="text-[11px] text-slate-500">{item.label}</div>
            <div className="mt-1 text-xs font-extrabold text-[#0D47A1]">
              {formatTRY(item.value)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 1. Ödeme Raporu & Geçmiş Paketlerim */
export function PaymentOrPastReportView({
  state,
  courier,
  mode,
}: {
  state: DatabaseState;
  courier: Courier;
  mode: "payment" | "past";
}) {
  const [range, setRange] = useState(getDefaultRange);
  const [applied, setApplied] = useState(range);

  const filtered = useMemo(
    () =>
      filterOrdersByRange(
        state.orders,
        courier.id,
        applied.startDate,
        applied.startTime,
        applied.endDate,
        applied.endTime
      ),
    [state.orders, courier.id, applied]
  );

  const summary = useMemo(() => summarizePayments(filtered), [filtered]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F7FB]">
      <DateRangeFilter
        {...range}
        onChange={(p) => setRange((prev) => ({ ...prev, ...p }))}
        onQuery={() => setApplied(range)}
      />

      <div className="p-4 space-y-5">
        <PaymentBreakdownGrid summary={summary} showTotalCard={true} />

        <div className="border-t border-slate-200 pt-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0D47A1]">
            <List className="h-4 w-4" />
            {mode === "past" ? "Geçmiş Paket Listesi" : "Paket Listesi"}
          </div>

          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Bu tarihler arasında paket bulunmamaktadır.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl bg-white p-3.5 border border-slate-200 shadow-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-800">
                      {o.externalId} • {o.branchName}
                    </span>
                    <span className="font-extrabold text-xs text-[#0D47A1]">
                      {formatTRY(o.amount)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {o.customerName} — {o.address}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-bold text-[#0D47A1]">
                      {PAYMENT_LABELS[o.paymentMethod]}
                    </span>
                    <span>{formatDateTime(o.deliveredAt || o.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 2. Hesap Özeti Raporu & Restoran Teslimat Raporu */
export function RestaurantSummaryReportView({
  state,
  courier,
}: {
  state: DatabaseState;
  courier: Courier;
}) {
  const [range, setRange] = useState(getDefaultRange);
  const [applied, setApplied] = useState(range);

  const filtered = useMemo(
    () =>
      filterOrdersByRange(
        state.orders,
        courier.id,
        applied.startDate,
        applied.startTime,
        applied.endDate,
        applied.endTime
      ),
    [state.orders, courier.id, applied]
  );

  const summary = useMemo(() => summarizePayments(filtered), [filtered]);

  const byRestaurant = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number }>();
    for (const o of filtered) {
      const curr = map.get(o.branchId) || { name: o.branchName, count: 0, total: 0 };
      curr.count += 1;
      curr.total += o.amount;
      map.set(o.branchId, curr);
    }
    return Array.from(map.values());
  }, [filtered]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F7FB]">
      <DateRangeFilter
        {...range}
        onChange={(p) => setRange((prev) => ({ ...prev, ...p }))}
        onQuery={() => setApplied(range)}
      />

      <div className="p-4 space-y-5">
        <PaymentBreakdownGrid summary={summary} showTotalCard={false} />

        <div className="border-t border-slate-200 pt-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0D47A1]">
            <Store className="h-4 w-4" /> Restoran Listesi
          </div>

          {byRestaurant.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-slate-400">
              <Search className="mx-auto h-9 w-9 text-slate-300" />
              <div className="text-xs">Listelenecek restoran bulunmamaktadır.</div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {byRestaurant.map((r) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between rounded-xl bg-white p-3.5 border border-slate-200 shadow-xs"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-800">{r.name}</div>
                    <div className="text-xs text-slate-500">{r.count} paket teslim</div>
                  </div>
                  <div className="font-extrabold text-sm text-[#0D47A1]">
                    {formatTRY(r.total)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 3. Kazanç Raporu */
export function EarningsReportView({
  state,
  courier,
}: {
  state: DatabaseState;
  courier: Courier;
}) {
  const [range, setRange] = useState(getDefaultRange);
  const [applied, setApplied] = useState(range);

  const filtered = useMemo(
    () =>
      filterOrdersByRange(
        state.orders,
        courier.id,
        applied.startDate,
        applied.startTime,
        applied.endDate,
        applied.endTime
      ),
    [state.orders, courier.id, applied]
  );

  const earned = filtered.length * courier.earningsPerOrder;
  const totalBalance = courier.deliveredToday * courier.earningsPerOrder;

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F7FB]">
      <DateRangeFilter
        {...range}
        onChange={(p) => setRange((prev) => ({ ...prev, ...p }))}
        onQuery={() => setApplied(range)}
      />

      <div className="p-4 space-y-3.5">
        <div className="flex items-center justify-between rounded-xl bg-white p-4 border border-slate-200 shadow-xs">
          <span className="text-sm text-slate-600 font-medium">Güncel Bakiye</span>
          <span className="text-xl font-extrabold text-[#0D47A1]">
            {formatTRY(totalBalance)}
          </span>
        </div>

        <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0D47A1] border-b border-slate-100 pb-2.5">
            <PieChart className="h-4 w-4 text-[#F57C00]" /> Kazanç Özeti
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Paket Sayısı</span>
            <span className="font-bold text-slate-800">{filtered.length} Adet</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Hakediş</span>
            <span className="font-extrabold text-green-600">{formatTRY(earned)}</span>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 text-sm font-bold text-[#0D47A1] border-b border-slate-100">
            <Receipt className="h-4 w-4" /> Mali İşlemler Listesi
          </div>
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Kayıtlı işlem bulunmamaktadır.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-800">
                      Teslimat Hakedişi ({o.externalId})
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {formatDateTime(o.deliveredAt || o.createdAt)}
                    </div>
                  </div>
                  <span className="font-extrabold text-green-600">
                    +{formatTRY(courier.earningsPerOrder)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 4. Faturalarım */
export function InvoicesView({
  state,
  courier,
}: {
  state: DatabaseState;
  courier: Courier;
}) {
  const myInvoices = state.invoices.filter((i) => i.courierId === courier.id);
  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F7FB] p-4 space-y-3">
      <h2 className="text-base font-bold text-slate-800">Geçmiş Faturalar</h2>
      {myInvoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-36 text-center text-slate-500 text-sm">
          <FileText className="h-10 w-10 text-slate-300 mb-2" />
          Fatura bulunamadı.
        </div>
      ) : (
        <div className="space-y-2.5">
          {myInvoices.map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between rounded-xl bg-white p-4 border border-slate-200 shadow-xs"
            >
              <div>
                <div className="font-bold text-sm text-slate-800">{inv.period}</div>
                <div className="text-xs text-slate-400">{inv.issuedAt}</div>
              </div>
              <div className="text-right">
                <div className="font-extrabold text-sm text-[#0D47A1]">
                  {formatTRY(inv.amount)}
                </div>
                <span className="text-[11px] font-bold text-green-600">
                  {inv.status === "PAID" ? "Ödendi" : "Bekliyor"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** 5. Vardiya Planım & Slot Seçimi */
export function ShiftsView({
  state,
  courier,
  mode,
  onSwitchToSlots,
  onRefresh,
}: {
  state: DatabaseState;
  courier: Courier;
  mode: "plan" | "slots";
  onSwitchToSlots: () => void;
  onRefresh: () => void;
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayIdx, setSelectedDayIdx] = useState(() => {
    const day = new Date().getDay();
    return day === 0 ? 6 : day - 1;
  });

  const weekDays = useMemo(() => {
    const now = new Date();
    const day = now.getDay();
    const diffToMon = (day === 0 ? -6 : 1 - day) + weekOffset * 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMon);
    const names = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
    return names.map((label, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      return { label, dayNum: d.getDate(), date: d, ymd };
    });
  }, [weekOffset]);

  const selectedYmd = weekDays[selectedDayIdx]?.ymd;
  const headerRange = `${weekDays[0].date.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
  })} - ${weekDays[6].date.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })}`;

  const visibleShifts = state.shifts.filter((s) => {
    if (s.date !== selectedYmd) return false;
    if (mode === "plan") return s.bookedCourierIds.includes(courier.id);
    return true;
  });

  const handleToggleSlot = async (shiftId: string) => {
    await fetch("/api/shifts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shiftId, courierId: courier.id }),
    });
    onRefresh();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F7FB]">
      {/* Week Strip */}
      <div className="bg-white px-3 pt-3 pb-3.5 border-b border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <button
            onClick={() => setWeekOffset((w) => w - 1)}
            className="p-1.5 rounded-lg text-[#0D47A1] hover:bg-slate-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-center">
            <div className="text-xs font-bold text-[#0D47A1]">{headerRange}</div>
            {weekOffset === 0 && (
              <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Bu hafta
              </span>
            )}
          </div>
          <button
            onClick={() => setWeekOffset((w) => w + 1)}
            className="p-1.5 rounded-lg text-[#0D47A1] hover:bg-slate-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((d, idx) => {
            const active = idx === selectedDayIdx;
            return (
              <button
                key={d.ymd}
                onClick={() => setSelectedDayIdx(idx)}
                className={`flex flex-col items-center rounded-xl py-2 transition ${
                  active
                    ? "bg-[#0D47A1] text-white shadow-md"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span className="text-[10px] font-semibold">{d.label}</span>
                <span className="text-sm font-extrabold mt-0.5">{d.dayNum}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Shift Cards / Empty state */}
      <div className="p-4">
        {visibleShifts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-200/70 text-[#0D47A1]">
              {mode === "plan" ? (
                <CalendarX className="h-8 w-8" />
              ) : (
                <Calendar className="h-8 w-8" />
              )}
            </div>
            <div>
              <div className="font-bold text-slate-800 text-sm">
                {mode === "plan"
                  ? "Bu gün vardiyan yok"
                  : "Bu gün seçime açık slot yok"}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {mode === "plan"
                  ? "Vardiya kaydı bulunamadı."
                  : "Farklı bir gün seçerek açık slotları görebilirsin."}
              </div>
            </div>
            {mode === "plan" && (
              <button
                onClick={onSwitchToSlots}
                className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-[#0D47A1] shadow-xs hover:bg-slate-50"
              >
                <CalendarCheck className="h-4 w-4" /> Vardiya Slotu Seç
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {visibleShifts.map((s) => {
              const booked = s.bookedCourierIds.includes(courier.id);
              const full = s.bookedCourierIds.length >= s.capacity && !booked;
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl bg-white p-4 border border-slate-200 shadow-xs"
                >
                  <div>
                    <div className="font-extrabold text-sm text-slate-800">
                      {s.startTime} - {s.endTime}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {s.region} • Doluluk: {s.bookedCourierIds.length}/{s.capacity}
                    </div>
                  </div>
                  <button
                    disabled={full}
                    onClick={() => handleToggleSlot(s.id)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      booked
                        ? "bg-red-50 text-red-600 border border-red-200"
                        : full
                        ? "bg-slate-100 text-slate-400"
                        : "bg-[#0D47A1] text-white hover:bg-[#1565C0]"
                    }`}
                  >
                    {booked ? "İptal Et" : full ? "Dolu" : "Slotu Seç"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** 6. Acil Taleplerim */
export function EmergencyRequestsView({
  state,
  courier,
  onRefresh,
}: {
  state: DatabaseState;
  courier: Courier;
  onRefresh: () => void;
}) {
  const [openForm, setOpenForm] = useState(false);
  const [category, setCategory] = useState<EmergencyCategory>("BREAKDOWN");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const myReqs: CourierRequest[] = state.requests.filter(
    (r) => r.courierId === courier.id && r.type === "EMERGENCY"
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "EMERGENCY",
          category,
          courierId: courier.id,
          message: `[${EMERGENCY_CATEGORY_LABELS[category]}] ${message}`,
        }),
      });
      setMessage("");
      setOpenForm(false);
      onRefresh();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F7FB] p-4">
      {myReqs.length === 0 && !openForm ? (
        <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-200/70 text-[#0D47A1]">
            <Headphones className="h-8 w-8" />
          </div>
          <div className="max-w-xs space-y-1.5">
            <div className="font-bold text-slate-800 text-base">
              Henüz talebin yok
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Yolda bir sorun yaşadığında (kaza, arıza, restoran ya da müşteri sorunu)
              buradan destek ekibine hızlıca ulaşabilirsin.
            </p>
          </div>
          <button
            onClick={() => setOpenForm(true)}
            className="flex items-center gap-2 rounded-xl bg-[#F57C00] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#E65100]"
          >
            <MessageSquarePlus className="h-4 w-4" /> Talep Oluştur
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {!openForm && (
            <button
              onClick={() => setOpenForm(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F57C00] py-3 text-sm font-bold text-white shadow-sm"
            >
              <MessageSquarePlus className="h-4 w-4" /> Yeni Acil Talep Oluştur
            </button>
          )}

          {openForm && (
            <form
              onSubmit={submit}
              className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#0D47A1] flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-[#F57C00]" /> Hızlı Acil Talep
                </span>
                <button type="button" onClick={() => setOpenForm(false)}>
                  <X className="h-4 w-4 text-slate-400" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(EMERGENCY_CATEGORY_LABELS) as EmergencyCategory[]).map(
                  (cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => setCategory(cat)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                        category === cat
                          ? "border-[#F57C00] bg-orange-50 text-[#F57C00]"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {EMERGENCY_CATEGORY_LABELS[cat]}
                    </button>
                  )
                )}
              </div>

              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Durumu kısaca yazın (konum, sorun detayı)..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0D47A1] focus:outline-none"
              />

              <button
                type="submit"
                disabled={sending}
                className="w-full rounded-xl bg-[#F57C00] py-2.5 text-xs font-bold text-white hover:bg-[#E65100] disabled:opacity-60"
              >
                {sending ? "Gönderiliyor..." : "Destek Ekibine Gönder"}
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {myReqs.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-white p-3.5 border border-slate-200 shadow-xs space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">Acil Destek</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      r.status === "APPROVED"
                        ? "bg-green-100 text-green-700"
                        : r.status === "REJECTED"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {r.status === "OPEN"
                      ? "İnceleniyor"
                      : r.status === "APPROVED"
                      ? "Çözüldü"
                      : "Kapatıldı"}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{r.message}</p>
                <div className="text-[10px] text-slate-400">
                  {formatDateTime(r.createdAt)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** 7. Uygulama İzinleri */
export function PermissionsView({
  locationGranted,
  soundEnabled,
  onRequestLocation,
  onToggleSound,
}: {
  locationGranted: boolean;
  soundEnabled: boolean;
  onRequestLocation: () => void;
  onToggleSound: () => void;
}) {
  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F7FB] p-4 space-y-3">
      <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-blue-50 p-2 text-[#0D47A1]">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-800">Konum Erişimi (GPS)</div>
            <p className="text-xs text-slate-500">
              Canlı harita takibi ve teslimat konum kaydı için gereklidir.
            </p>
          </div>
        </div>
        {locationGranted ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
          </span>
        ) : (
          <button
            onClick={onRequestLocation}
            className="shrink-0 rounded-lg bg-[#0D47A1] px-3 py-1.5 text-xs font-bold text-white"
          >
            İzin Ver
          </button>
        )}
      </div>

      <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-orange-50 p-2 text-[#F57C00]">
            <Volume2 className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-800">Sesli Paket Bildirimi</div>
            <p className="text-xs text-slate-500">
              Paket Havuzuna yeni sipariş düştüğünde sesli uyarı çalar.
            </p>
          </div>
        </div>
        <button
          onClick={onToggleSound}
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            soundEnabled
              ? "bg-green-100 text-green-700"
              : "bg-slate-200 text-slate-600"
          }`}
        >
          {soundEnabled ? "Açık" : "Kapalı"}
        </button>
      </div>

      <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs flex items-start gap-3">
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <div className="font-bold text-sm text-slate-800">PWA Kurulumu</div>
          <p className="text-xs text-slate-500">
            Tarayıcı menüsünden &ldquo;Ana Ekrana Ekle&rdquo; diyerek Fıtı Fıtı Kurye&rsquo;yi
            uygulama gibi tam ekran kullanabilirsiniz.
          </p>
        </div>
      </div>
    </div>
  );
}
