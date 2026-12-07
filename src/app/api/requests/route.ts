import { NextRequest, NextResponse } from "next/server";
import {
  createCourierRequest,
  getState,
  resolveCourierRequest,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getState();
  return NextResponse.json(state.requests);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const created = await createCourierRequest(body);
    if (!created) {
      return NextResponse.json({ error: "Kurye bulunamadı" }, { status: 404 });
    }
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Talep oluşturulamadı", detail: String(error) },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const resolved = await resolveCourierRequest(body.id, body.status);
    if (!resolved) {
      return NextResponse.json({ error: "Talep bulunamadı" }, { status: 404 });
    }
    return NextResponse.json(resolved);
  } catch (error) {
    return NextResponse.json(
      { error: "Talep güncellenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
