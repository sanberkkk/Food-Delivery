"use client";

import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState, useTransition } from "react";
import { cellToBoundary } from "h3-js";
import { saveAddress, type AddressResult } from "@/lib/v1/actions";
import type { FeatureCollection } from "@/lib/h3";
import type { Schemas } from "@/lib/v1/client-types";

export type ServiceArea = { hubId: string; name: string; lat: number; lng: number; color: string; ring: FeatureCollection };

const ISTANBUL: [number, number] = [29.0, 41.03];

function cellFeature(cell: string): FeatureCollection {
  // H3 kimliği daima metin; cellToBoundary metin alır (Number() ile çevirmeyin).
  const ring = cellToBoundary(cell, true);
  ring.push([...ring[0]]);
  return { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } }] };
}

export function AddressMap({ initial, areas }: { initial: Schemas["AddressResponse"] | null; areas: ServiceArea[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(initial ? { lat: initial.lat, lng: initial.lng } : null);
  const [neighborhood, setNeighborhood] = useState(initial?.neighborhood ?? "");
  const [result, setResult] = useState<AddressResult>(initial ? { address: initial } : {});
  const [pending, startTransition] = useTransition();
  const saved = result.address;
  const dirty = !saved || !pin || Math.abs(saved.lat - pin.lat) > 1e-7 || Math.abs(saved.lng - pin.lng) > 1e-7;

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    const map = new maplibregl.Map({
      container: ref.current,
      style: {
        version: 8,
        sources: {
          osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap" },
        },
        layers: [{ id: "osm", type: "raster", source: "osm" }],
      },
      center: initial ? [initial.lng, initial.lat] : ISTANBUL,
      zoom: initial ? 13 : 10.3,
    });
    const place = (lng: number, lat: number) => {
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ color: "#b23a2f", draggable: true }).setLngLat([lng, lat]).addTo(map);
        markerRef.current.on("dragend", () => {
          const p = markerRef.current!.getLngLat();
          setPin({ lat: p.lat, lng: p.lng });
        });
      } else {
        markerRef.current.setLngLat([lng, lat]);
      }
      setPin({ lat, lng });
    };
    map.on("load", () => {
      for (const a of areas) {
        map.addSource(`area-${a.hubId}`, { type: "geojson", data: a.ring });
        map.addLayer({ id: `area-${a.hubId}-fill`, type: "fill", source: `area-${a.hubId}`, paint: { "fill-color": a.color, "fill-opacity": 0.08 } });
        map.addLayer({ id: `area-${a.hubId}-line`, type: "line", source: `area-${a.hubId}`, paint: { "line-color": a.color, "line-width": 2 } });
        new maplibregl.Marker({ color: a.color, scale: 0.7 }).setLngLat([a.lng, a.lat]).setPopup(new maplibregl.Popup().setText(`${a.name} mutfağı`)).addTo(map);
      }
      map.addSource("cell", { type: "geojson", data: initial ? cellFeature(initial.h3R8) : { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "cell", type: "line", source: "cell", paint: { "line-color": "#2b1c12", "line-width": 2, "line-dasharray": [2, 1] } });
      if (initial) place(initial.lng, initial.lat);
    });
    map.on("click", (e) => place(e.lngLat.lng, e.lngLat.lat));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Harita bir kez kurulur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save() {
    if (!pin) return;
    // Sözleşme sınırı (Türkiye); sunucuya gitmeden anlaşılır bir mesaj ver.
    if (pin.lat < 35 || pin.lat > 43 || pin.lng < 25 || pin.lng > 45) {
      setResult({ error: "Lütfen Türkiye sınırları içinde bir nokta seçin." });
      return;
    }
    startTransition(async () => {
      const r = await saveAddress(pin.lat, pin.lng, neighborhood);
      setResult(r);
      if (r.address) {
        (mapRef.current?.getSource("cell") as GeoJSONSource | undefined)?.setData(cellFeature(r.address.h3R8));
      }
    });
  }

  return (
    <div className="grid gap-4 md:grid-cols-[1.6fr_1fr]">
      <div className="overflow-hidden rounded-3xl border border-[#e6d5c3] bg-white">
        <div ref={ref} className="h-[460px] w-full" aria-label="Adres seçme haritası" />
      </div>
      <div className="space-y-4">
        <section className="rounded-3xl bg-white p-5 ring-1 ring-[#e6d5c3]">
          <p className="text-sm text-[#5c4639]">
            {pin ? `Seçilen nokta: ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : "Haritada evinizin olduğu yere tıklayın; pini sürükleyerek düzeltebilirsiniz."}
          </p>
          <label className="mt-3 block text-sm">
            Semt (isteğe bağlı)
            <input
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              maxLength={80}
              className="mt-1 w-full rounded-xl border border-[#e6d5c3] px-3 py-2"
            />
          </label>
          <button
            onClick={save}
            disabled={!pin || pending || (!dirty && neighborhood === (saved?.neighborhood ?? ""))}
            className="mt-4 w-full rounded-full bg-[#b23a2f] py-2.5 text-white disabled:opacity-50"
          >
            {pending ? "Kaydediliyor…" : "Bu konumu kaydet"}
          </button>
        </section>
        {result.error && <p role="alert" className="rounded-2xl bg-[#f3d3cf] px-4 py-3 text-sm text-[#8c2a21]">{result.error}</p>}
        {saved && !result.error && <AddressResultCard a={saved} />}
      </div>
    </div>
  );
}

function AddressResultCard({ a }: { a: Schemas["AddressResponse"] }) {
  if (!a.hubId) {
    return (
      <section role="status" className="rounded-3xl border-l-4 border-[#d4a054] bg-[#fbf1df] p-5 text-sm">
        <p className="font-medium text-[#7a5212]">Bu adres şu an hizmet alanımızın dışında.</p>
        <p className="mt-1 text-[#5c4639]">
          {a.reason === "CAPRAZ_BULASMA"
            ? "Yakındaki mutfak, ağır alerjiniz olan bir alerjeni işliyor; güvenliğiniz için oradan servis veremiyoruz."
            : "Bekleme listesine eklendiniz. Bölgenizde yeterli talep oluştuğunda yeni mutfak açıldığında haber vereceğiz."}
        </p>
      </section>
    );
  }
  return (
    <section role="status" className="rounded-3xl border-l-4 border-[#6b7f3b] bg-[#eef2e2] p-5 text-sm">
      <p className="font-medium text-[#4c5c26]">Yemekleriniz {a.hubName} mutfağından gelecek.</p>
      <p className="mt-1 text-[#5c4639]">
        {a.effectiveFrom === "NEXT_WEEK"
          ? "Bu haftanın planı kilitlendi; değişiklik gelecek haftadan itibaren geçerli."
          : "Bu haftanın planına dahilsiniz."}
      </p>
      <p className="mt-2 text-xs text-[#7a6456]">H3 hücresi (res 8): <code>{a.h3R8}</code></p>
    </section>
  );
}
