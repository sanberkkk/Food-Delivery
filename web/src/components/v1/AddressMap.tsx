"use client";

import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState, useTransition } from "react";
import { cellToBoundary } from "h3-js";
import { useRouter } from "next/navigation";
import { saveAddress, type AddressResult } from "@/lib/v1/actions";
import { SlideButton } from "@/components/ui";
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
  const router = useRouter();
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
        markerRef.current = new maplibregl.Marker({ color: "#121411", draggable: true }).setLngLat([lng, lat]).addTo(map);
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
      map.addLayer({ id: "cell", type: "line", source: "cell", paint: { "line-color": "#121411", "line-width": 2, "line-dasharray": [2, 1] } });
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
        // Atanan mutfak kısa süre görünsün, sonra sıradaki adıma (tercihler) geç.
        setTimeout(() => router.push("/app/tercihler"), 1200);
      }
    });
  }

  return (
    <div className="grid gap-5 md:grid-cols-[1.5fr_1fr]">
      <div className="overflow-hidden rounded-[2.5rem] bg-surface p-2">
        <div ref={ref} className="h-[480px] w-full overflow-hidden rounded-[2rem]" aria-label="Adres seçme haritası" />
      </div>
      <div className="space-y-4">
        <section className="space-y-4 rounded-[2.5rem] bg-surface p-6">
          <p className="text-sm text-ink-2">
            {pin ? `Seçilen nokta: ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : "Haritada evinizin olduğu yere tıklayın; pini sürükleyerek düzeltebilirsiniz."}
          </p>
          <label className="block">
            <span className="sr-only">Semt</span>
            <input
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              maxLength={80}
              placeholder="Semt (isteğe bağlı)"
              className="w-full rounded-2xl bg-surface-2 px-4 py-3.5 outline-none ring-1 ring-transparent focus:bg-surface focus:ring-lime-strong"
            />
          </label>
          <SlideButton
            type="button"
            onClick={save}
            pending={pending}
            disabled={!pin || pending || (!dirty && neighborhood === (saved?.neighborhood ?? ""))}
          >
            {pending ? "Kaydediliyor…" : "Bu konumu kaydet"}
          </SlideButton>
        </section>
        {result.error && <p role="alert" className="rounded-[2rem] bg-tomato-soft px-5 py-4 text-sm text-tomato-ink">{result.error}</p>}
        {saved && !result.error && <AddressResultCard a={saved} />}
      </div>
    </div>
  );
}

function AddressResultCard({ a }: { a: Schemas["AddressResponse"] }) {
  if (!a.hubId) {
    return (
      <section role="status" className="rounded-[2rem] bg-honey-soft p-6 text-sm">
        <p className="font-medium text-honey-ink">Bu adres şu an hizmet alanımızın dışında.</p>
        <p className="mt-1 text-ink-2">
          {a.reason === "CAPRAZ_BULASMA"
            ? "Yakındaki mutfak, ağır alerjiniz olan bir alerjeni işliyor; güvenliğiniz için oradan servis veremiyoruz."
            : "Bekleme listesine eklendiniz. Bölgenizde yeterli talep oluştuğunda yeni mutfak açıldığında haber vereceğiz."}
        </p>
      </section>
    );
  }
  return (
    <section role="status" className="rounded-[2rem] bg-lime-soft p-6 text-sm">
      <p className="text-sm text-lime-ink">Mutfağın</p>
      <p className="font-display text-2xl font-semibold tracking-tight">{a.hubName}</p>
      <p className="mt-1 text-ink-2">
        {a.effectiveFrom === "NEXT_WEEK"
          ? "Bu haftanın planı kilitlendi; değişiklik gelecek haftadan itibaren geçerli."
          : "Bu haftanın planına dahilsiniz."}
      </p>
      <p className="mt-2 text-xs text-muted">H3 hücresi (res 8): <code>{a.h3R8}</code></p>
    </section>
  );
}
