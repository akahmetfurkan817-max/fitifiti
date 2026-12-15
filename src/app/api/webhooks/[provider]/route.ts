import { NextRequest, NextResponse } from "next/server";
import { createOrder, getState } from "@/lib/store";
import { mapHesapKuryePayment, mapHesapKuryePlatform } from "@/lib/hesapkurye";
import type { PaymentMethod, PlatformType } from "@/lib/types";

const PROVIDER_MAP: Record<string, PlatformType> = {
  yemeksepeti: "YEMEKSEPETI",
  getir: "GETIR",
  trendyol: "TRENDYOL",
  migros: "MIGROS",
  hesapkurye: "CUSTOM_API",
  yemekpos: "CUSTOM_API",
  hesapadisyon: "CUSTOM_API",
  modpos: "CUSTOM_API",
  diskaynak: "CUSTOM_API",
  optimuspos: "CUSTOM_API",
  siparismatik: "CUSTOM_API",
  sepettakip: "CUSTOM_API",
  custom: "CUSTOM_API",
};

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;
    const providerKey = provider.toLowerCase();
    let platform: PlatformType = PROVIDER_MAP[providerKey] || "CUSTOM_API";
    const payload = await req.json();

    // If sent via HesapKurye / unified POS, auto-detect the actual marketplace channel
    if (platform === "CUSTOM_API") {
      const detected = mapHesapKuryePlatform(
        String(
          payload.platform ||
            payload.channel ||
            payload.source ||
            payload.IntegrationName ||
            payload.OrderSource ||
            ""
        ),
        String(payload.PaymentName || payload.paymentName || "")
      );
      if (detected !== "CUSTOM_API") {
        platform = detected;
      }
    }

    const state = await getState();
    const defaultBranchId = state.branches[0]?.id || "br_komagene_1";

    const externalId = String(
      payload.externalId ||
        payload.remoteOrderNumber ||
        payload.RemoteOrderNumber ||
        payload.orderNumber ||
        payload.OrderNumber ||
        payload.order_id ||
        payload.id ||
        payload.ID ||
        `#${platform.slice(0, 2)}-${Date.now().toString().slice(-6)}`
    );

    const customerName = String(
      payload.customerName ||
        payload.CustomerName ||
        payload.customer?.name ||
        payload.client?.name ||
        payload.FullName ||
        "Web Sipariş Müşterisi"
    );

    const customerPhone = String(
      payload.customerPhone ||
        payload.CustomerPhone ||
        payload.customer?.phone ||
        payload.client?.phone ||
        payload.Phone ||
        "-"
    );

    const address = String(
      payload.address ||
        payload.Address ||
        payload.DeliveryAddress ||
        payload.deliveryAddress?.fullAddress ||
        payload.customer?.address ||
        "Adres belirtilmedi"
    );

    const amount = Number(
      payload.amount ??
        payload.Amount ??
        payload.totalPrice ??
        payload.TotalPrice ??
        payload.price?.total ??
        0
    );

    const paymentMethod: PaymentMethod = mapHesapKuryePayment(
      payload.PaymentMethod ??
        payload.paymentMethod ??
        payload.PaymentName ??
        payload.paymentType ??
        "ONLINE"
    );

    const order = await createOrder({
      externalId,
      platform,
      branchId: payload.branchId || defaultBranchId,
      customerName,
      customerPhone,
      address,
      note:
        payload.note ||
        payload.Note ||
        payload.customerNote ||
        payload.OrderNote ||
        undefined,
      lat: typeof payload.lat === "number" ? payload.lat : typeof payload.Lat === "number" ? payload.Lat : undefined,
      lng: typeof payload.lng === "number" ? payload.lng : typeof payload.Lng === "number" ? payload.Lng : undefined,
      amount,
      paymentMethod,
    });

    return NextResponse.json(
      { ok: true, message: "Sipariş Geliyaa Kurye paneline alındı", order },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: "Webhook işlenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
