import { NextRequest, NextResponse } from "next/server";
import {
  addJetons,
  getState,
  updateDispatchSettings,
  updateIntegrations,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getState();
  return NextResponse.json({
    integrations: state.integrations,
    jetonBalance: state.jetonBalance,
    dispatchMode: state.dispatchMode,
    autoDispatchConfig: state.autoDispatchConfig,
  });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.dispatchMode || body.autoDispatchConfig || body.runAutoNow) {
      const result = await updateDispatchSettings({
        dispatchMode: body.dispatchMode,
        autoDispatchConfig: body.autoDispatchConfig,
        runAutoNow: Boolean(body.runAutoNow),
      });
      return NextResponse.json(result);
    }
    if (Array.isArray(body.integrations)) {
      const updated = await updateIntegrations(body.integrations);
      return NextResponse.json({ integrations: updated });
    }
    if (typeof body.addJetons === "number") {
      const jetonBalance = await addJetons(body.addJetons);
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
