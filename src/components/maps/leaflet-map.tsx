"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapPinData = { lat: number; lng: number; label: string; href?: string };
export type MapRouteData = { name: string; path: [number, number][] };
type Props = { center: [number, number]; zoom: number; pins: MapPinData[]; routes?: MapRouteData[]; label: string; attribution: string; height?: number };

// Pins use a CSS divIcon (no marker image assets, so bundling never breaks icon URLs).
const pinIcon = L.divIcon({
  className: "",
  html: '<span style="display:block;width:20px;height:20px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#E59A33;border:3px solid #3A2214;box-shadow:0 2px 6px rgba(0,0,0,.4)"></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 20],
  popupAnchor: [0, -20],
});

export default function LeafletMap({ center, zoom, pins, routes = [], label, attribution, height = 420 }: Props) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, { center, zoom, scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution }).addTo(map);
    for (const p of pins) {
      const m = L.marker([p.lat, p.lng], { icon: pinIcon, title: p.label, alt: p.label, keyboard: true }).addTo(map);
      const box = document.createElement("div");
      if (p.href) {
        const a = document.createElement("a");
        a.href = p.href;
        a.textContent = p.label;
        a.style.fontWeight = "700";
        box.appendChild(a);
      } else box.textContent = p.label;
      m.bindPopup(box);
    }
    for (const r of routes) L.polyline(r.path, { color: "#8F5410", weight: 3, dashArray: "6 6" }).bindTooltip(r.name).addTo(map);
    return () => { map.remove(); };
  }, [center, zoom, pins, routes, attribution]);
  return <div ref={el} role="region" aria-label={label} style={{ height }} className="w-full overflow-hidden rounded-card border border-cream-300 bg-cream-100" />;
}
