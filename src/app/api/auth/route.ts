import { NextRequest, NextResponse } from "next/server";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const role = body.role as "admin" | "courier" | "branch";

    if (role === "admin") {
      const expectedUser = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
      const expectedPass = (process.env.ADMIN_PASSWORD || "fitifiti2026").trim();
      const inputUser = String(body.username || "").trim().toLowerCase();
      const inputPass = String(body.password || "").trim();

      if (inputUser === expectedUser && inputPass === expectedPass) {
        return NextResponse.json({ ok: true, role: "admin", username: expectedUser });
      }
      return NextResponse.json(
        { ok: false, error: "Yönetici kullanıcı adı veya şifre hatalı." },
        { status: 401 }
      );
    }

    if (role === "courier") {
      const identifier = String(body.identifier || "").trim().toLowerCase().replace(/\s+/g, "");
      const password = String(body.password || "").trim();
      const state = await getState();

      const courier = state.couriers.find((c) => {
        const uname = (c.username || "").trim().toLowerCase();
        const phone = (c.phone || "").replace(/\s+/g, "").toLowerCase();
        const name = (c.name || "").trim().toLowerCase().replace(/\s+/g, "");
        return identifier === uname || identifier === phone || identifier === name;
      });

      if (!courier) {
        return NextResponse.json(
          { ok: false, error: "Kurye bulunamadı. Kullanıcı adı veya telefonunuzu kontrol edin." },
          { status: 401 }
        );
      }

      const validPass = courier.password || courier.pin || "1234";
      if (password !== validPass && password !== courier.pin) {
        return NextResponse.json(
          { ok: false, error: "Şifre hatalı." },
          { status: 401 }
        );
      }

      return NextResponse.json({ ok: true, role: "courier", courier });
    }

    if (role === "branch") {
      const identifier = String(body.identifier || "").trim().toLowerCase().replace(/\s+/g, "");
      const password = String(body.password || "").trim();
      const state = await getState();

      const branch = state.branches.find((b) => {
        const uname = (b.username || "").trim().toLowerCase();
        const phone = (b.phone || "").replace(/\s+/g, "").toLowerCase();
        const name = (b.name || "").trim().toLowerCase().replace(/\s+/g, "");
        return identifier === uname || identifier === phone || identifier === name || identifier === b.id.toLowerCase();
      });

      if (!branch) {
        return NextResponse.json(
          { ok: false, error: "Dükkan bulunamadı. Dükkan adı, kullanıcı adı veya telefon numarasını kontrol edin." },
          { status: 401 }
        );
      }

      const validPass = branch.password || "123456";
      if (password !== validPass) {
        return NextResponse.json(
          { ok: false, error: "Dükkan şifresi hatalı." },
          { status: 401 }
        );
      }

      return NextResponse.json({ ok: true, role: "branch", branch });
    }

    return NextResponse.json({ ok: false, error: "Geçersiz giriş tipi." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: "Giriş işlemi başarısız.", detail: String(error) },
      { status: 400 }
    );
  }
}
