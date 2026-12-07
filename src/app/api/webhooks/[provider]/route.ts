import { NextRequest, NextResponse } from "next/server";
import { createOrder, getState } from "@/lib/store";
import type { PaymentMethod, PlatformType } from "@/lib/types";

const PROVIDER_MAP: Record<string, PlatformType> = {
  yemeksepeti: "YEMEKSEPETI",
  getir: "GETIR",
  trendyol: "TRENDYOL",
  migros: "MIGROS",
  custom: "CUSTOM_API",
};

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;
    const platform = PROVIDER_MAP[provider.toLowerCase()] || "CUSTOM_API";
    const payload = await req.json();

    const state = await getState();
    const defaultBranchId = state.branches[0]?.id || "br_komagene_1";

    const externalId = String(
      payload.externalId ||
        payload.orderNumber ||
        payload.order_id ||
        payload.id ||
        `#${platform.slice(0, 2)}-${Date.now().toString().slice(-6)}`
    );

    const customerName = String(
      payload.customerName ||
        payload.customer?.name ||
        payload.client?.name ||
        "Web Sipariş Müşterisi"
    );

    const customerPhone = String(
      payload.customerPhone ||
        payload.customer?.phone ||
        payload.client?.phone ||
        "-"
    );

    const address = String(
      payload.address ||
        payload.deliveryAddress?.fullAddress ||
        payload.customer?.address ||
        "Adres belirtilmedi"
    );

    const amount = Number(
      payload.amount ?? payload.totalPrice ?? payload.price?.total ?? 0
    );

    const rawPay = String(
      payload.paymentMethod || payload.paymentType || "ONLINE"
    ).toUpperCase();

    const paymentMethod: PaymentMethod =
      rawPay.includes("CASH") || rawPay.includes("NAKIT")
        ? "CASH"
        : rawPay.includes("CARD") || rawPay.includes("POS") || rawPay.includes("KART")
        ? "CARD"
        : "ONLINE";

    const order = await createOrder({
      externalId,
      platform,
      branchId: payload.branchId || defaultBranchId,
      customerName,
      customerPhone,
      address,
      note: payload.note || payload.customerNote || undefined,
      lat: typeof payload.lat === "number" ? payload.lat : undefined,
      lng: typeof payload.lng === "number" ? payload.lng : undefined,
      amount,
      paymentMethod,
    });

    return NextResponse.json(
      { ok: true, message: "Sipariş Fıtı Fıtı paneline alındı", order },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: "Webhook işlenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
