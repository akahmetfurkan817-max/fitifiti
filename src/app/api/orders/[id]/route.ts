import { NextRequest, NextResponse } from "next/server";
import { updateOrder } from "@/lib/store";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateOrder(id, body);
    if (!updated) {
      return NextResponse.json({ error: "Sipariş bulunamadı" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: "Sipariş güncellenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
