import { NextRequest, NextResponse } from "next/server";
import { getState, toggleShiftBooking } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getState();
  return NextResponse.json(state.shifts);
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const updated = await toggleShiftBooking(body.shiftId, body.courierId);
    if (!updated) {
      return NextResponse.json({ error: "Vardiya bulunamadı" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: "Vardiya güncellenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
