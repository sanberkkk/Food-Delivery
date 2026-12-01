import { HexMap, type MapLayers } from "@/components/HexMap";
import { MclpPanel } from "@/components/MclpPanel";
import { ApiDown, PageHead, Stat } from "@/components/ui";
import { api, tryApi } from "@/lib/api";
import { collection, hexFeature, outline } from "@/lib/h3";
import type { MapData } from "@/lib/types";

const HUB_COLORS = ["#6b7f3b", "#2b4c7e", "#7a3b8f", "#2f7f7a"];

export default async function MapPage() {
  const res = await tryApi(() => api.get<MapData>("/api/geo/map"));
  if (!res.ok) return <ApiDown error={res.error} />;
  const map = res.data;

  const layers: MapLayers = {
    demand: collection(
      map.demand.map((d) =>
        hexFeature(d.cell, { demand: d.users, waitlist: d.waitlist, kind: d.covered ? "covered" : "gap" }),
      ),
    ),
    hubs: map.hubs.map((h, i) => ({
      id: h.id,
      name: h.name,
      lat: h.lat,
      lng: h.lng,
      color: HUB_COLORS[i % HUB_COLORS.length],
      popup: `${h.name} · r8 ${h.cell} · halka k=${h.serviceRing} · kapasite ${h.dailyCapacity}/gün · mutfakta: ${h.allergenFlags.join(", ") || "—"}`,
      ring: collection([outline(h.ringCells, { hub: h.id })]),
    })),
    candidates: map.candidates.map((c) => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng, cell: c.h3r8 })),
  };

  return (
    <main className="space-y-5">
      <PageHead title="H3 talep haritası">
        Her adres API’de H3 res 9/8/7 hücre ID’sine çevrilir; talep res 8’de toplanır. Hub hizmet alanı <code>gridDisk(hub, k)</code>{" "}
        halkasıdır (varsayılan k=4 ≈ 3,7 km). Halkanın dışında kalan talep “boşluk”tur; aşağıdaki MCLP, aday mutfaklar arasından bu
        boşluğu en çok kapatanı CP-SAT ile seçer. Haritaya tıklamak bekleme listesine pin düşer (cold start talebi).
      </PageHead>
      <div className="flex flex-wrap gap-3 text-sm">
        <Legend color="#b23a2f" label="Talep (hizmet alanında)" />
        <Legend color="#d4a054" label="Kapsanmayan talep" />
        {map.hubs.map((h, i) => (
          <Legend key={h.id} color={HUB_COLORS[i % HUB_COLORS.length]} label={`${h.name} halkası`} />
        ))}
        <Legend color="#2b1c12" label="Aday mutfak" />
      </div>
      <HexMap layers={layers} />
      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="H3 r8 talep hücresi" value={map.stats.cells} />
        <Stat label="Boşluk hücresi" value={map.stats.gapCells} />
        <Stat label="Boşluktaki kullanıcı" value={map.stats.usersInGap} />
        <Stat label="Bekleme listesi" value={map.stats.waitlist} />
      </div>
      <MclpPanel candidates={map.candidates.map((c) => ({ id: c.id, name: c.name }))} />
    </main>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 ring-1 ring-[#e6d5c3]">
      <span className="h-3 w-3 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
