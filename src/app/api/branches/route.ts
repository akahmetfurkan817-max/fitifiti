import { NextRequest, NextResponse } from "next/server";
import { createBranch, deleteBranch, getState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getState();
  return NextResponse.json(state.branches);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const branch = await createBranch(body);
    return NextResponse.json(branch, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Şube eklenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "Şube ID gerekli" }, { status: 400 });
    }
    const ok = await deleteBranch(body.id);
    if (!ok) {
      return NextResponse.json({ error: "Şube bulunamadı" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Şube silinemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
