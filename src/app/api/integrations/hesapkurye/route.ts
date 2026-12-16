import { NextRequest, NextResponse } from "next/server";
import { createBranch, createOrder, getState, updateIntegrations } from "@/lib/store";
import {
  checkHesapKuryeCredentials,
  fetchHesapKuryePaymentMethods,
  fetchModposPackages,
  fetchOutSourcePackage,
  fetchUnyeRestaurants,
  mapHesapKuryePayment,
  mapHesapKuryePlatform,
  resolveHesapKuryeConfig,
  updateHesapKuryeStatus,
} from "@/lib/hesapkurye";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await getState();
    const cfg = resolveHesapKuryeConfig(state.integrations);
    const cred = await checkHesapKuryeCredentials(cfg);
    const customIntegration = state.integrations.find((i) => i.id === "CUSTOM_API");

    return NextResponse.json({
      ok: cred.ok,
      connected: cred.ok,
      restaurantLabel: cred.restaurantLabel,
      error: cred.error || null,
      apiUrl: cfg.apiUrl,
      modposRestaurantId: cfg.modposRestaurantId,
      modposProjectId: cfg.modposProjectId,
      hasCredentials: Boolean(cfg.apiKey && cfg.apiSecret && cfg.restaurantId),
      lastSyncAt: customIntegration?.lastSyncAt || null,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, connected: false, error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "test");
    const state = await getState();
    const baseCfg = resolveHesapKuryeConfig(state.integrations);
    const cfg = {
      ...baseCfg,
      apiUrl: (body.apiUrl || baseCfg.apiUrl || "https://api.hesapkurye.com").replace(/\/+$/, ""),
      apiKey: body.apiKey || baseCfg.apiKey,
      apiSecret: body.apiSecret || baseCfg.apiSecret,
      restaurantId: body.restaurantId || body.vendorId || baseCfg.restaurantId,
      modposProjectId: Number(body.modposProjectId || baseCfg.modposProjectId || 3),
      modposRestaurantId: Number(body.modposRestaurantId || baseCfg.modposRestaurantId || 2314),
      modposToken: body.modposToken || baseCfg.modposToken,
    };

    if (action === "test") {
      const [cred, paymentRes, modposRes] = await Promise.all([
        checkHesapKuryeCredentials(cfg),
        cfg.apiKey && cfg.apiSecret && cfg.restaurantId
          ? fetchHesapKuryePaymentMethods(cfg)
          : Promise.resolve({ ok: false, methods: [] }),
        fetchModposPackages(cfg, 1),
      ]);

      // If credentials were sent from the UI and succeeded, auto-save them to CUSTOM_API
      if (cred.ok && (body.apiKey || body.apiSecret || body.restaurantId || body.vendorId)) {
        const updated = state.integrations.map((item) =>
          item.id === "CUSTOM_API"
            ? {
                ...item,
                apiUrl: cfg.apiUrl,
                apiKey: cfg.apiKey,
                apiSecret: cfg.apiSecret,
                vendorId: cfg.restaurantId,
                enabled: true,
              }
            : item
        );
        await updateIntegrations(updated);
      }

      return NextResponse.json({
        ok: cred.ok,
        restaurantLabel: cred.restaurantLabel,
        error: cred.error || null,
        paymentMethodsCount: paymentRes.methods.length,
        modposReachable: modposRes.ok,
        modposPackageCount: modposRes.packages.length,
        checkedAt: new Date().toISOString(),
      });
    }

    if (action === "sync") {
      const days = Math.max(1, Math.min(90, Number(body.days || 1)));
      const modposRes = await fetchModposPackages(cfg, days);
      const packages: Record<string, unknown>[] = [...modposRes.packages];

      if (body.remoteOrderNumber) {
        const single = await fetchOutSourcePackage(cfg, String(body.remoteOrderNumber));
        if (single.ok && single.data && typeof single.data === "object") {
          packages.push(single.data as Record<string, unknown>);
        }
      }

      const existingExternalIds = new Set(state.orders.map((o) => o.externalId));
      const defaultBranchId = state.branches[0]?.id || "hk_2314";
      let importedCount = 0;

      for (const pkg of packages) {
        const extId = String(
          pkg.RemoteOrderNumber ||
            pkg.OrderNumber ||
            pkg.OrderId ||
            pkg.ID ||
            pkg.id ||
            ""
        ).trim();
        if (!extId || existingExternalIds.has(extId)) continue;

        const paymentRaw =
          (pkg.PaymentMethod as number | string | undefined) ??
          (pkg.PaymentName as string | undefined) ??
          (pkg.PaymentType as string | undefined);
        const sourceRaw = String(
          pkg.Platform ||
            pkg.Source ||
            pkg.Channel ||
            pkg.IntegrationName ||
            pkg.OrderSource ||
            ""
        );

        await createOrder({
          externalId: extId.startsWith("#") ? extId : `#${extId}`,
          platform: mapHesapKuryePlatform(sourceRaw, String(pkg.PaymentName || "")),
          branchId: defaultBranchId,
          customerName: String(
            pkg.CustomerName || pkg.FullName || pkg.ClientName || "HesapKurye Müşterisi"
          ),
          customerPhone: String(
            pkg.CustomerPhone || pkg.Phone || pkg.ClientPhone || "-"
          ),
          address: String(
            pkg.Address || pkg.DeliveryAddress || pkg.FullAddress || "Adres belirtilmedi"
          ),
          note: pkg.Note || pkg.OrderNote ? String(pkg.Note || pkg.OrderNote) : undefined,
          lat: typeof pkg.Lat === "number" ? pkg.Lat : undefined,
          lng: typeof pkg.Lng === "number" ? pkg.Lng : undefined,
          amount: Number(pkg.TotalPrice ?? pkg.Amount ?? pkg.Price ?? 0),
          paymentMethod: mapHesapKuryePayment(paymentRaw),
        });
        existingExternalIds.add(extId);
        importedCount++;
      }

      const nowIso = new Date().toISOString();
      const updatedIntegrations = state.integrations.map((item) =>
        item.id === "CUSTOM_API" ? { ...item, lastSyncAt: nowIso } : item
      );
      await updateIntegrations(updatedIntegrations);

      return NextResponse.json({
        ok: true,
        fetchedCount: packages.length,
        importedCount,
        syncedAt: nowIso,
      });
    }

    if (action === "sync_branches") {
      const res = await fetchUnyeRestaurants(cfg);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: `HesapKurye şubeleri alınamadı (HTTP ${res.status})` },
          { status: 502 }
        );
      }

      const existingNames = new Set(
        state.branches.map((b) => b.name.trim().toLowerCase())
      );
      let addedCount = 0;

      for (const r of res.restaurants) {
        const name = (r.FullName || "").trim();
        if (!name || existingNames.has(name.toLowerCase())) continue;
        const addr = (r.Address || "Ünye, Ordu").trim();
        const isLiseler = /liseler|akkuş|niksar/i.test(addr);
        const isGolevi = /gölevi|golevi/i.test(addr);
        const isCinarlik = /çınarlık|cinarlik/i.test(addr);
        const lat = isGolevi ? 41.1375 : isCinarlik ? 41.1185 : isLiseler ? 41.1235 : 41.1286;
        const lng = isGolevi ? 37.265 : isCinarlik ? 37.272 : isLiseler ? 37.2765 : 37.2839;

        await createBranch({
          name,
          brand: name,
          region: isGolevi || isCinarlik ? "ÜNYE 2" : "ÜNYE 1",
          address: addr,
          phone: (r.Phone || "-").trim(),
          lat: Number((lat + (Math.random() - 0.5) * 0.004).toFixed(4)),
          lng: Number((lng + (Math.random() - 0.5) * 0.004).toFixed(4)),
          feePerDelivery: 45,
        });
        existingNames.add(name.toLowerCase());
        addedCount++;
      }

      return NextResponse.json({
        ok: true,
        foundCount: res.restaurants.length,
        addedCount,
      });
    }

    if (action === "update_status") {
      if (!body.remoteOrderNumber || !body.status) {
        return NextResponse.json(
          { ok: false, error: "remoteOrderNumber ve status zorunludur." },
          { status: 400 }
        );
      }
      const res = await updateHesapKuryeStatus(cfg, {
        remoteOrderNumber: String(body.remoteOrderNumber),
        status: String(body.status),
        integrationType: body.integrationType ? Number(body.integrationType) : undefined,
      });
      return NextResponse.json(res);
    }

    return NextResponse.json({ ok: false, error: "Geçersiz action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: "HesapKurye işlemi başarısız", detail: String(error) },
      { status: 500 }
    );
  }
}
