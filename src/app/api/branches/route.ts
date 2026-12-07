import { NextRequest, NextResponse } from "next/server";
import { createBranch, getState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getState().branches);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const branch = createBranch(body);
    return NextResponse.json(branch, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Şube eklenemedi", detail: String(error) },
      { status: 400 }
    );
  }
}
