import { AddressMap, type ServiceArea } from "@/components/v1/AddressMap";
import { ApiDown } from "@/components/ui";
import { api, tryApi } from "@/lib/api";
import { collection, outline } from "@/lib/h3";
import type { MapData } from "@/lib/types";
import { auth, unwrap, v1, V1Error } from "@/lib/v1/client";
import { redirect } from "next/navigation";

const COLORS = ["#6b7f3b", "#2b4c7e", "#7a3b8f", "#2f7f7a"];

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
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Teslimat adresi</h1>
        <p className="mt-1 max-w-2xl text-[#5c4639]">
          Haritada evinizin yerini işaretleyin. Renkli çerçeveler mutfaklarımızın teslimat alanı; dışında kalırsanız bekleme
          listesine alınırsınız ve bölgenize mutfak açıldığında haber veririz.
        </p>
      </div>
      <AddressMap initial={initial} areas={areas} />
    </>
  );
}
