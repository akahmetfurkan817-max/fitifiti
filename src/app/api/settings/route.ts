import { NextRequest, NextResponse } from "next/server";
import { addJetons, getState, updateIntegrations } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = getState();
  return NextResponse.json({
    integrations: state.integrations,
    jetonBalance: state.jetonBalance,
  });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (Array.isArray(body.integrations)) {
      const updated = updateIntegrations(body.integrations);
      return NextResponse.json({ integrations: updated });
    }
    if (typeof body.addJetons === "number") {
      const jetonBalance = addJetons(body.addJetons);
      return NextResponse.json({ jetonBalance });
    }
    return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: "Ayarlar kaydedilemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
