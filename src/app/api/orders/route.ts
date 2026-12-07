import { NextRequest, NextResponse } from "next/server";
import { createOrder, getState, simulateIncomingOrder } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getState();
  return NextResponse.json(state.orders);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.simulate) {
      const order = await simulateIncomingOrder();
      return NextResponse.json(order, { status: 201 });
    }
    const order = await createOrder(body);
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Sipariş oluşturulamadı", detail: String(error) },
      { status: 400 }
    );
  }
}
