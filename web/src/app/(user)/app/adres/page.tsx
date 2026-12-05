import { AddressMap, type ServiceArea } from "@/components/v1/AddressMap";
import { ApiDown, StepHead } from "@/components/ui";
import { api, tryApi } from "@/lib/api";
import { collection, outline } from "@/lib/h3";
import type { MapData } from "@/lib/types";
import { auth, unwrap, v1, V1Error } from "@/lib/v1/client";
import { redirect } from "next/navigation";

const COLORS = ["#5e8a1f", "#3b82f6", "#e2624c", "#7a5807"];

export default async function AddressPage() {
  let initial = null;
  try {
    initial = await unwrap(v1.GET("/me/address", await auth()));
  } catch (e) {
    if (!(e instanceof V1Error)) throw e;
    if (e.status === 401) redirect("/cikis?expired=1");
    if (e.code === "API_DOWN") return <ApiDown error={e} />;
    // ADDRESS_REQUIRED: henüz adres yok, boş haritayla başla.
  }
  // Hizmet alanları şimdilik eski açık uçtan; Hafta 4'te GET /api/v1/admin/hubs benzeri açık bir uca taşınacak.
  const map = await tryApi(() => api.get<MapData>("/api/geo/map"));
  const areas: ServiceArea[] = map.ok
    ? map.data.hubs.map((h, i) => ({
        hubId: h.id,
        name: h.name,
        lat: h.lat,
        lng: h.lng,
        color: COLORS[i % COLORS.length],
        ring: collection([outline(h.ringCells, { hub: h.id })]),
      }))
    : [];

  return (
    <>
      <StepHead step={1} title="Teslimat adresin">
        Haritada evinin yerini işaretle. Renkli çerçeveler mutfaklarımızın teslimat alanı; dışında kalırsan bekleme listesine
        alınırsın ve bölgene mutfak açıldığında haber veririz.
      </StepHead>
      <AddressMap initial={initial} areas={areas} />
    </>
  );
}
