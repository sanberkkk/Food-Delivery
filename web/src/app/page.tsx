import Link from "next/link";
import { ApiDown, Panel, Stat } from "@/components/ui";
import { api, tryApi } from "@/lib/api";
import { REASON_LABEL, STATUS_LABEL, allergenText } from "@/lib/labels";
import type { Catalog, Overview } from "@/lib/types";

export default async function Home() {
  const res = await tryApi(() => Promise.all([api.get<Overview>("/api/overview"), api.get<Catalog>("/api/catalog")]));

  return (
    <main className="space-y-8">
      <section className="rounded-3xl bg-[#2b1c12] px-8 py-10 text-[#f6efe4]">
        <p className="text-sm uppercase tracking-[0.2em] text-[#d4a054]">Prototip · İstanbul</p>
        <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-display)] text-4xl leading-tight md:text-5xl">
          Tercihleri topla, menüyü küçült, üretimi planla.
        </h1>
        <p className="mt-4 max-w-2xl text-[#e6d5c3]">
          Haftalık ev yemeği aboneliği: alerjenler zorunlu kısıt, beğeniler puan, coğrafya H3 hücre ID’si.
          Next.js arayüzü → Spring Boot API → OR-Tools CP-SAT optimizer → PostgreSQL (+h3-pg / PostGIS).
        </p>
      </section>

      {!res.ok ? (
        <ApiDown error={res.error} />
      ) : (
        <Body overview={res.data[0]} catalog={res.data[1]} />
      )}
    </main>
  );
}

function Body({ overview, catalog }: { overview: Overview; catalog: Catalog }) {
  const reasons = Object.entries(overview.assignmentReasons);
  return (
    <>
      <section className="grid gap-4 md:grid-cols-4">
        <Stat label="Abone" value={overview.subscribers} hint={`${overview.waitlist} bekleme listesinde`} />
        <Stat label="Aktif hub" value={overview.hubs} />
        <Stat label="Bu hafta atanan öğün" value={overview.mealsAssigned} hint="5 gün × kullanıcı" />
        <Stat label="Hafta" value={overview.week.label} hint={STATUS_LABEL[overview.week.status]} />
      </section>

      {reasons.length > 0 && (
        <Panel>
          <h2 className="font-[family-name:var(--font-display)] text-xl">Hub ataması</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {reasons.map(([reason, n]) => (
              <span key={reason} className="rounded-full bg-[#f6efe4] px-3 py-1">
                {REASON_LABEL[reason] ?? reason}: <strong>{n}</strong>
              </span>
            ))}
          </div>
        </Panel>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <Card href="/harita" title="01 · Coğrafi katman" body="Talep H3 res 8 hücrelerinde; hub halkaları gridDisk ile. Boşluklar için MCLP ile yeni hub yeri önerisi." />
        <Card href="/tercihler" title="02 · Alerjen + tercih" body="14 TGK alerjeni, KVKK açık rızası ve şifreli sağlık verisi. Yemek alerjenleri malzemeden türetilir." />
        <Card href="/operasyon" title="03 · Menü optimizasyonu" body="Cut-off sonrası hub başına iş kuyruğu → CP-SAT, açgözlü yedek ve bağımsız güvenlik doğrulayıcı." />
      </section>

      <Panel>
        <h2 className="font-[family-name:var(--font-display)] text-2xl">Anadolu ev yemekleri</h2>
        <p className="mt-1 text-sm text-[#7a6456]">Alerjenler elle girilmez; malzeme listesinden otomatik çıkar.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {catalog.dishes.map((dish) => (
            <div key={dish.id} className="rounded-2xl bg-[#f6efe4] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{dish.name}</p>
                  <p className="text-sm text-[#7a6456]">{dish.description}</p>
                </div>
                <span className="text-xs text-[#6b7f3b]">{dish.region}</span>
              </div>
              <p className="mt-2 text-xs text-[#b23a2f]">{allergenText(dish.allergens)}</p>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}

function Card({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#e6d5c3] hover:ring-[#b23a2f]">
      <h2 className="font-[family-name:var(--font-display)] text-xl">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#5c4639]">{body}</p>
    </Link>
  );
}
