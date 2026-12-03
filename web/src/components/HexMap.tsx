"use client";

import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { addWaitlistPin } from "@/lib/actions";
import type { FeatureCollection } from "@/lib/h3";

export type MapLayers = {
  demand: FeatureCollection;
  hubs: { id: string; name: string; lat: number; lng: number; color: string; popup: string; ring: FeatureCollection }[];
  candidates: { id: string; name: string; lat: number; lng: number; cell: string }[];
};

export function HexMap({ layers, readOnly = false }: { layers: MapLayers; readOnly?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    // MapLibre v6 worker'ı import.meta.url'e göre arar; paketleyici dosya adını hash'lediği için
    // worker public/ altına kopyalanır (npm run copy-worker) ve adresi açıkça verilir.
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    const map = new maplibregl.Map({
      container: ref.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "© OpenStreetMap",
          },
        },
        layers: [{ id: "osm", type: "raster", source: "osm" }],
      },
      center: [29.05, 41.02],
      zoom: 10.1,
    });

    map.on("load", () => {
      map.addSource("demand", { type: "geojson", data: layers.demand });
      map.addLayer({
        id: "demand-fill",
        type: "fill",
        source: "demand",
        paint: {
          "fill-color": [
            "case",
            ["==", ["get", "kind"], "gap"],
            "#d4a054",
            ["interpolate", ["linear"], ["get", "demand"], 1, "#f3d7c4", 4, "#e08a6a", 8, "#b23a2f"],
          ],
          "fill-opacity": 0.55,
        },
      });
      map.addLayer({
        id: "demand-line",
        type: "line",
        source: "demand",
        paint: { "line-color": "#2b1c12", "line-width": 0.4, "line-opacity": 0.35 },
      });

      for (const hub of layers.hubs) {
        const id = `hub-${hub.id}`;
        map.addSource(id, { type: "geojson", data: hub.ring });
        map.addLayer({ id: `${id}-line`, type: "line", source: id, paint: { "line-color": hub.color, "line-width": 2.5 } });
        const popup = new maplibregl.Popup().setText(hub.popup);
        new maplibregl.Marker({ color: hub.color }).setLngLat([hub.lng, hub.lat]).setPopup(popup).addTo(map);
      }
      for (const c of layers.candidates) {
        const el = document.createElement("div");
        el.className = "h-3.5 w-3.5 rounded-full border-2 border-white bg-[#2b1c12] shadow";
        new maplibregl.Marker({ element: el })
          .setLngLat([c.lng, c.lat])
          .setPopup(new maplibregl.Popup().setText(`Aday: ${c.name} (${c.cell})`))
          .addTo(map);
      }

      map.on("mousemove", "demand-fill", () => (map.getCanvas().style.cursor = "crosshair"));
    });

    if (!readOnly) map.on("click", async (event: MapMouseEvent) => {
      if ((event.originalEvent.target as HTMLElement).closest(".maplibregl-marker")) return;
      const name = window.prompt("Bekleme listesine isim", "Yeni talep");
      if (name === null) return;
      await addWaitlistPin(event.lngLat.lat, event.lngLat.lng, name || "Yeni talep");
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // Harita bir kez kurulur; talep katmanı aşağıdaki effect ile güncellenir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const source = mapRef.current?.getSource("demand") as GeoJSONSource | undefined;
    source?.setData(layers.demand);
  }, [layers.demand]);

  return (
    <div className="overflow-hidden rounded-3xl border border-[#e6d5c3] bg-white shadow-sm">
      <div ref={ref} className="h-[560px] w-full" />
    </div>
  );
}
