import { NextRequest, NextResponse } from "next/server";
import { createOrder, getState, simulateIncomingOrder } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getState().orders);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.simulate) {
      const order = simulateIncomingOrder();
      return NextResponse.json(order, { status: 201 });
    }
    const order = createOrder(body);
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Sipariş oluşturulamadı", detail: String(error) },
      { status: 400 }
    );
  }
}
