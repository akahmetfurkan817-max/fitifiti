import { NextRequest, NextResponse } from "next/server";
import { createCourier, deleteCourier, getState, updateCourier } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getState();
  return NextResponse.json(state.couriers);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const courier = await createCourier(body);
    return NextResponse.json(courier, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Kurye eklenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "Kurye ID gerekli" }, { status: 400 });
    }
    const updated = await updateCourier(body.id, body);
    if (!updated) {
      return NextResponse.json({ error: "Kurye bulunamadı" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: "Kurye güncellenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "Kurye ID gerekli" }, { status: 400 });
    }
    const ok = await deleteCourier(body.id);
    if (!ok) {
      return NextResponse.json({ error: "Kurye bulunamadı" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Kurye silinemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
