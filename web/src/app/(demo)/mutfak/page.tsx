import { ApiDown, PageHead, Panel, Pill } from "@/components/ui";
import { api, tryApi } from "@/lib/api";
import { STATUS_LABEL, allergenText } from "@/lib/labels";
import type { CurrentWeek, KitchenHub } from "@/lib/types";

export default async function KitchenPage() {
  const res = await tryApi(() =>
    Promise.all([api.get<KitchenHub[]>("/api/weeks/current/kitchen"), api.get<CurrentWeek>("/api/weeks/current")]),
  );
  if (!res.ok) return <ApiDown error={res.error} />;
  const [hubs, { week }] = res.data;
  const empty = hubs.every((h) => h.days.every((d) => d.total === 0));

  return (
    <main className="space-y-6">
      <PageHead title="Mutfak / üretim emri">
        {week.label} · <strong>{STATUS_LABEL[week.status]}</strong>. Hub başına gün gün porsiyon listesi. Durum makinesi: DRAFT →
        LOCKED → OPTIMIZED → CONFIRMED → IN_PRODUCTION → DELIVERED. CONFIRMED’dan sonra liste değişmez.
      </PageHead>

      {empty ? (
        <Panel>Üretim emri yok. Önce haftayı kilitleyip optimizasyonun bitmesini bekleyin.</Panel>
      ) : (
        hubs.map((hub) => (
          <Panel key={hub.hubId}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted">{hub.neighborhood}</p>
                <h2 className="font-display font-semibold tracking-tight text-2xl">{hub.name}</h2>
                <p className="mt-1 text-sm text-ink-2">
                  {hub.users} abone · günlük kapasite {hub.dailyCapacity} · haftalık menü {hub.weekMenu.length} çeşit
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {hub.allergenFlags.map((a) => (
                  <Pill key={a} tone="warn">mutfakta {a}</Pill>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-5">
              {hub.days.map((d) => (
                <div key={d.day.day} className="rounded-2xl bg-surface-2 p-3">
                  <p className="text-xs uppercase tracking-wide text-muted">
                    {d.day.name} · {d.total}/{hub.dailyCapacity}
                  </p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                    <div className="h-full bg-ink" style={{ width: `${Math.min(100, (100 * d.total) / hub.dailyCapacity)}%` }} />
                  </div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {d.items.map((i) => (
                      <li key={i.dishId} className="flex justify-between gap-2" title={allergenText(i.allergens)}>
                        <span>{i.name}</span>
                        <strong>{i.portions}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Panel>
        ))
      )}
    </main>
  );
}
