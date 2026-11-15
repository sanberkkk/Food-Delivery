"use client";

import { addWaitlistPin } from "@/lib/actions";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { useEffect, useRef } from "react";
import type { Hub } from "@/lib/types";

type FeatureCollection = {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: Record<string, string | number | boolean | null>;
    geometry: { type: "Polygon"; coordinates: number[][][] };
  }>;
};

export function HexMap({
  demand,
  hubs,
}: {
  demand: FeatureCollection;
  hubs: (Hub & { area: { polygon: FeatureCollection } })[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  useEffect(() => {
    if (!ref.current || mapRef.current) return;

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
      center: [32.82, 39.94],
      zoom: 10.4,
    });

    map.on("load", () => {
      map.addSource("demand", { type: "geojson", data: demand });
      map.addLayer({
        id: "demand-fill",
        type: "fill",
        source: "demand",
        paint: {
          "fill-color": [
            "case",
            ["==", ["get", "kind"], "gap"],
            "#d4a054",
            [
              "interpolate",
              ["linear"],
              ["get", "demand"],
              1,
              "#f3d7c4",
              4,
              "#e08a6a",
              8,
              "#b23a2f",
            ],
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

      hubs.forEach((hub, index) => {
        const sourceId = `hub-${hub.id}`;
        map.addSource(sourceId, { type: "geojson", data: hub.area.polygon });
        map.addLayer({
          id: `${sourceId}-line`,
          type: "line",
          source: sourceId,
          paint: {
            "line-color": index === 0 ? "#6b7f3b" : "#2b4c7e",
            "line-width": 2,
          },
        });
        new maplibregl.Marker({ color: index === 0 ? "#6b7f3b" : "#2b4c7e" })
          .setLngLat([hub.lng, hub.lat])
          .setPopup(
            new maplibregl.Popup().setHTML(
              `<strong>${hub.name}</strong><br/>H3 res 8: ${hub.h3r8}<br/>Çapraz bulaşma: ${hub.allergenFlags.join(", ")}`,
            ),
          )
          .addTo(map);
      });
    });

    map.on("click", async (event: MapMouseEvent) => {
      const name = window.prompt("Bekleme listesine isim (opsiyonel)", "Yeni talep");
      if (name === null) return;
      await addWaitlistPin(event.lngLat.lat, event.lngLat.lng, name);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // Map boots once; GeoJSON updates in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getSource("demand")) return;
    (map.getSource("demand") as GeoJSONSource).setData(demand);
  }, [demand]);

  return (
    <div className="overflow-hidden rounded-3xl border border-[#e6d5c3] bg-white shadow-sm">
      <div ref={ref} className="h-[560px] w-full" />
    </div>
  );
}
