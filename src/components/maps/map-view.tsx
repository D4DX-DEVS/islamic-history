"use client";
import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { MapPinData, MapRouteData } from "./leaflet-map";

type Props = { center: [number, number]; zoom: number; pins: MapPinData[]; routes?: MapRouteData[]; label: string; attribution: string; loading: string; height?: number };

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <div role="status" className="flex h-[300px] items-center justify-center rounded-card border border-cream-300 bg-cream-100 text-brown-600">…</div>,
});

/** Client entry point: Leaflet touches `window`, so it is loaded client-side only. */
export function MapView({ loading, pins, routes, center, zoom, ...rest }: Props) {
  // Stable references so the map isn't rebuilt on every parent render.
  const stable = useMemo(() => ({ pins, routes, center }), [JSON.stringify(pins), JSON.stringify(routes), center[0], center[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <LeafletMap {...rest} zoom={zoom} center={stable.center} pins={stable.pins} routes={stable.routes} />
      <p className="sr-only">{loading}</p>
    </div>
  );
}
