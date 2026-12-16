import { NextRequest, NextResponse } from "next/server";
import { createOrder, getState, updateIntegrations } from "@/lib/store";
import {
  fetchModposPackages,
  mapHesapKuryePayment,
  mapHesapKuryePlatform,
  resolveHesapKuryeConfig,
} from "@/lib/hesapkurye";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const days = Math.max(
      1,
      Math.min(30, Number(req.nextUrl.searchParams.get("days") || 1))
    );
    const state = await getState();
    const cfg = resolveHesapKuryeConfig(state.integrations);
    const modposRes = await fetchModposPackages(cfg, days);

    const existingExternalIds = new Set(state.orders.map((o) => o.externalId));
    const defaultBranchId = state.branches[0]?.id || "hk_2314";
    let importedCount = 0;

    for (const pkg of modposRes.packages) {
      const extId = String(
        pkg.RemoteOrderNumber ||
          pkg.OrderNumber ||
          pkg.OrderId ||
          pkg.ID ||
          pkg.id ||
          ""
      ).trim();
      if (!extId || existingExternalIds.has(extId)) continue;

      const paymentRaw =
        (pkg.PaymentMethod as number | string | undefined) ??
        (pkg.PaymentName as string | undefined) ??
        (pkg.PaymentType as string | undefined);
      const sourceRaw = String(
        pkg.Platform ||
          pkg.Source ||
          pkg.Channel ||
          pkg.IntegrationName ||
          pkg.OrderSource ||
          ""
      );

      await createOrder({
        externalId: extId.startsWith("#") ? extId : `#${extId}`,
        platform: mapHesapKuryePlatform(sourceRaw, String(pkg.PaymentName || "")),
        branchId: defaultBranchId,
        customerName: String(
          pkg.CustomerName || pkg.FullName || pkg.ClientName || "HesapKurye Müşterisi"
        ),
        customerPhone: String(
          pkg.CustomerPhone || pkg.Phone || pkg.ClientPhone || "-"
        ),
        address: String(
          pkg.Address || pkg.DeliveryAddress || pkg.FullAddress || "Adres belirtilmedi"
        ),
        note: pkg.Note || pkg.OrderNote ? String(pkg.Note || pkg.OrderNote) : undefined,
        lat: typeof pkg.Lat === "number" ? pkg.Lat : undefined,
        lng: typeof pkg.Lng === "number" ? pkg.Lng : undefined,
        amount: Number(pkg.TotalPrice ?? pkg.Amount ?? pkg.Price ?? 0),
        paymentMethod: mapHesapKuryePayment(paymentRaw),
      });
      existingExternalIds.add(extId);
      importedCount++;
    }

    const nowIso = new Date().toISOString();
    const updatedIntegrations = state.integrations.map((item) =>
      item.id === "CUSTOM_API" ? { ...item, lastSyncAt: nowIso } : item
    );
    await updateIntegrations(updatedIntegrations);

    return NextResponse.json({
      ok: true,
      days,
      fetchedCount: modposRes.packages.length,
      importedCount,
      syncedAt: nowIso,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: "Arka plan senkronizasyonu başarısız", detail: String(error) },
      { status: 500 }
    );
  }
}
