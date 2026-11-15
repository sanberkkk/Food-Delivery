import { HexMap } from "@/components/HexMap";
import { buildMapData } from "@/lib/geo";
import { loadStore } from "@/lib/store";

export default function MapPage() {
  const store = loadStore();
  const map = buildMapData(store);

  return (
    <main className="space-y-5">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">H3 talep haritası</h1>
        <p className="mt-2 max-w-3xl text-[#5c4639]">
          Her adres bir hücre ID’sine çevrilir. Kırmızı-turuncu hücreler talep, sarı hücreler
          mevcut hub halkasının dışında kalan “hub aranacak bölge”. Haritaya tıklayınca bekleme
          listesine pin düşer — PDF’deki cold start stratejisi.
        </p>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <Legend color="#b23a2f" label="Yoğun talep (hizmet alanında)" />
        <Legend color="#d4a054" label="Kapsanmayan talep" />
        <Legend color="#6b7f3b" label="Çankaya hub halkası" />
        <Legend color="#2b4c7e" label="Yenimahalle hub halkası" />
      </div>
      <HexMap demand={map.demand} hubs={map.hubs} />
      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="H3 hücresi" value={map.stats.cells} />
        <Stat label="Bekleme listesi" value={map.stats.waitlist} />
        <Stat label="Boşluk hücresi" value={map.stats.gapCells} />
      </div>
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

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-2xl bg-white p-4 ring-1 ring-[#e6d5c3]">
      <p className="text-xs uppercase tracking-wide text-[#7a6456]">{label}</p>
      <p className="font-[family-name:var(--font-display)] text-2xl">{value}</p>
    </article>
  );
}
