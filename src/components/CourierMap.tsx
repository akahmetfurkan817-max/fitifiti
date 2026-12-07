"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { Crosshair, Focus, ZoomIn, ZoomOut } from "lucide-react";
import type { Branch, Courier, Order } from "@/lib/types";
import { PLATFORM_META, formatTRY } from "@/lib/format";

interface CourierMapProps {
  courier: Courier;
  orders: Order[];
  branches: Branch[];
  onRequestLocation: () => void;
}

export default function CourierMap({
  courier,
  orders,
  branches,
  onRequestLocation,
}: CourierMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [courier.lat || 41.1286, courier.lng || 37.2839],
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    // Courier live pin
    const courierIcon = L.divIcon({
      className: "ff-courier-self",
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%)">
        <div style="background:#0D47A1;color:#fff;font-size:11px;font-weight:700;padding:2px 8px;border-radius:9999px;box-shadow:0 2px 6px rgba(0,0,0,0.25);white-space:nowrap;margin-bottom:3px;">${courier.name}</div>
        <div style="width:32px;height:32px;border-radius:9999px;background:#16A34A;color:#fff;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.3);font-size:15px;">🛵</div>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker([courier.lat, courier.lng], { icon: courierIcon }).addTo(group);

    // Keep map centered on courier's real GPS coordinates when they update
    if (mapRef.current && courier.lat && courier.lng) {
      mapRef.current.panTo([courier.lat, courier.lng], { animate: true });
    }

    // Branches
    branches.forEach((b) => {
      const icon = L.divIcon({
        className: "ff-branch",
        html: `<div style="width:26px;height:26px;border-radius:8px;background:#0D47A1;color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;box-shadow:0 3px 8px rgba(0,0,0,0.25);">Ş</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([b.lat, b.lng], { icon })
        .bindPopup(`<b>${b.name}</b><br/>${b.address}`)
        .addTo(group);
    });

    // Active / Pool Orders
    orders.forEach((o) => {
      const meta = PLATFORM_META[o.platform];
      const icon = L.divIcon({
        className: "ff-order",
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:${meta.hex};color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;box-shadow:0 3px 10px rgba(0,0,0,0.28);">${meta.short}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([o.lat, o.lng], { icon })
        .bindPopup(
          `<div><b>${o.externalId} • ${o.customerName}</b><br/>${o.branchName}<br/>${o.address}<br/><b>${formatTRY(o.amount)}</b></div>`
        )
        .addTo(group);
    });
  }, [courier, orders, branches]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = [
      [courier.lat, courier.lng],
      ...orders.map((o) => [o.lat, o.lng] as [number, number]),
    ];
    if (pts.length > 1) {
      map.fitBounds(pts, { padding: [40, 40] });
    } else {
      map.flyTo([courier.lat, courier.lng], 15, { duration: 0.5 });
    }
  };

  return (
    <div className="relative h-full w-full bg-slate-100">
      <div ref={containerRef} className="h-full w-full" />

      {/* Bottom-left floating controls matching screenshots */}
      <div className="absolute bottom-5 left-3 z-[400] flex flex-col gap-2.5">
        <button
          onClick={() => mapRef.current?.zoomIn()}
          title="Yakınlaştır"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D47A1] text-white shadow-lg active:scale-95 transition"
        >
          <ZoomIn className="h-5 w-5" />
        </button>
        <button
          onClick={() => mapRef.current?.zoomOut()}
          title="Uzaklaştır"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D47A1] text-white shadow-lg active:scale-95 transition"
        >
          <ZoomOut className="h-5 w-5" />
        </button>
        <button
          onClick={() => {
            onRequestLocation();
            mapRef.current?.flyTo([courier.lat, courier.lng], 15, { duration: 0.5 });
          }}
          title="Konumuma Git"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D47A1] text-white shadow-lg active:scale-95 transition"
        >
          <Crosshair className="h-5 w-5" />
        </button>
        <button
          onClick={handleFitAll}
          title="Tüm Paketleri Göster"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F57C00] text-white shadow-lg active:scale-95 transition"
        >
          <Focus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
