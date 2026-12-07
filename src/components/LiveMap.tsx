"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Layers, Maximize2, Minimize2 } from "lucide-react";
import type { Branch, Courier, Order } from "@/lib/types";
import { PLATFORM_META, formatTRY } from "@/lib/format";

interface LiveMapProps {
  couriers: Courier[];
  branches: Branch[];
  orders: Order[];
  focusTarget: { lat: number; lng: number; id?: string } | null;
}

const TILE_LAYERS = {
  osm: {
    name: "Standart Harita",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap",
  },
  clean: {
    name: "Sade Görünüm",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap &copy; CARTO",
  },
  satellite: {
    name: "Uydu Görünümü",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri",
  },
};

type TileKey = keyof typeof TILE_LAYERS;

export default function LiveMap({
  couriers,
  branches,
  orders,
  focusTarget,
}: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const [tileKey, setTileKey] = useState<TileKey>("osm");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [41.1286, 37.2839], // Ünye merkez
      zoom: 14,
      zoomControl: true,
    });

    const tile = L.tileLayer(TILE_LAYERS.osm.url, {
      attribution: TILE_LAYERS.osm.attribution,
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileRef.current = tile;
    markersLayerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    tileRef.current = L.tileLayer(TILE_LAYERS[tileKey].url, {
      attribution: TILE_LAYERS[tileKey].attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [tileKey]);

  // Focus pan when user clicks a courier or order
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lng], 16, { duration: 0.6 });
  }, [focusTarget]);

  // Resize map on fullscreen toggle
  useEffect(() => {
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 120);
    return () => clearTimeout(timer);
  }, [isFullscreen]);

  // Render markers
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Branch pins (purple storefront)
    branches.forEach((b) => {
      const icon = L.divIcon({
        className: "custom-branch-pin",
        html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:#7e22ce;color:#fff;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);font-weight:700;font-size:12px;">Ş</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([b.lat, b.lng], { icon })
        .bindPopup(
          `<div style="min-width:150px">
            <div style="font-weight:700;color:#1e293b">${b.name}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px">${b.address}</div>
            <div style="font-size:11px;color:#7e22ce;font-weight:600;margin-top:4px">${b.region} • Paket: ${formatTRY(b.feePerDelivery)}</div>
          </div>`
        )
        .addTo(group);
    });

    // 2. Active & Pending Orders pins
    orders
      .filter((o) => o.status === "PENDING" || o.status === "ASSIGNED" || o.status === "PICKED_UP")
      .forEach((o) => {
        const meta = PLATFORM_META[o.platform];
        const icon = L.divIcon({
          className: "custom-order-pin",
          html: `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${meta.hex};color:#fff;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);font-weight:800;font-size:11px;">${meta.short}</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        L.marker([o.lat, o.lng], { icon })
          .bindPopup(
            `<div style="min-width:170px">
              <div style="font-weight:700;color:#0f172a">${o.externalId} • ${o.customerName}</div>
              <div style="font-size:11px;color:#475569;margin-top:2px">${o.branchName} → ${o.address}</div>
              <div style="font-size:12px;font-weight:700;color:#ea580c;margin-top:4px">${formatTRY(o.amount)} (${o.distanceKm} km)</div>
            </div>`
          )
          .addTo(group);
      });

    // 3. Courier live pins
    couriers.forEach((c) => {
      const color =
        c.status === "ONLINE"
          ? "#16a34a"
          : c.status === "ON_DELIVERY"
          ? "#f97316"
          : c.status === "ON_BREAK"
          ? "#eab308"
          : "#64748b";

      const statusLabel =
        c.status === "ONLINE"
          ? "Çevrimiçi"
          : c.status === "ON_DELIVERY"
          ? "Dağıtımda"
          : c.status === "ON_BREAK"
          ? "Molada"
          : "Çevrimdışı";

      const icon = L.divIcon({
        className: "custom-courier-pin",
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%)">
          <div style="background:#fff;color:#0f172a;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;box-shadow:0 2px 6px rgba(0,0,0,0.18);white-space:nowrap;border:1px solid #e2e8f0;margin-bottom:3px;">${c.name}</div>
          <div style="width:30px;height:30px;border-radius:9999px;background:${color};color:#fff;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.3);font-size:14px;">🛵</div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      L.marker([c.lat, c.lng], { icon })
        .bindPopup(
          `<div style="min-width:155px">
            <div style="font-weight:700;color:#0f172a">${c.name}</div>
            <div style="font-size:11px;color:#64748b">${c.region} • ${c.plate}</div>
            <div style="font-size:11px;margin-top:4px;font-weight:600;color:${color}">${statusLabel} • Üzerinde ${c.activeOrderCount} paket</div>
            <div style="font-size:11px;color:#475569">Bugün teslim: ${c.deliveredToday}</div>
          </div>`
        )
        .addTo(group);
    });
  }, [couriers, branches, orders]);

  const cycleTile = () => {
    const keys: TileKey[] = ["osm", "clean", "satellite"];
    const next = keys[(keys.indexOf(tileKey) + 1) % keys.length];
    setTileKey(next);
  };

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-white"
          : "relative h-full w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
      }
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Map floating controls */}
      <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
        <button
          onClick={cycleTile}
          title={`Katman Değiştir (${TILE_LAYERS[tileKey].name})`}
          className="flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-md border border-slate-200 hover:bg-slate-50"
        >
          <Layers className="h-3.5 w-3.5 text-brand-navy" />
          <span className="hidden sm:inline">{TILE_LAYERS[tileKey].name}</span>
        </button>
        <button
          onClick={() => setIsFullscreen((f) => !f)}
          title={isFullscreen ? "Küçült" : "Tam Ekran"}
          className="self-end rounded-md bg-white p-1.5 text-slate-700 shadow-md border border-slate-200 hover:bg-slate-50"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[400] hidden md:flex items-center gap-3 rounded-md bg-white/95 backdrop-blur px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow border border-slate-200">
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-green-600" /> Çevrimiçi Kurye
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Dağıtımda
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded bg-purple-700" /> Şube
        </span>
        <span className="text-slate-400">| Ücretsiz OSM Harita</span>
      </div>
    </div>
  );
}
