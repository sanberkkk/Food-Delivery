import { StaffCommand } from "@/components/v1/StaffCommand";
import { ApiDown, BarStat, PageHead, Panel, Pill, Ring, WeekStrip } from "@/components/ui";
import { auth, load, v1 } from "@/lib/v1/client";

const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"];
const LABELS: Record<string, string> = { DRAFT: "Tercih dönemi", LOCKED: "Hesaplanıyor", OPTIMIZED: "Onay bekleniyor", CONFIRMED: "Üretime hazır", IN_PRODUCTION: "Üretimde", DELIVERED: "Teslim edildi" };

export default async function KitchenPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const me = await load(v1.GET("/auth/me", await auth()));
  if (!me.ok) return <ApiDown error={me.error} />;
  if (me.data.role !== "KITCHEN" || !me.data.hubId) return <PageHead title="Mutfak ataması bulunamadı" />;
  const { date } = await searchParams;
  const result = await load(v1.GET("/kitchen/hubs/{hubId}/production", {
    ...(await auth()), params: { path: { hubId: me.data.hubId }, query: { date } },
  }));
  if (!result.ok) return <ApiDown error={result.error} />;
  const p = result.data;
  const total = p.items.reduce((sum, item) => sum + item.portions, 0);
  const capacity = p.capacityPortions ?? 0;
  const percent = capacity ? Math.round(total * 100 / capacity) : 0;
  const visible = ["CONFIRMED", "IN_PRODUCTION", "DELIVERED"].includes(p.status);
  const dates = DAYS.map((name, i) => {
    const d = new Date(`${p.weekStart}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return { name, date: d.toISOString().slice(0, 10) };
  });
  const monthYear = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
  const allergenPortions = p.items.filter(item => item.allergens?.length).reduce((sum, item) => sum + item.portions, 0);
  return <>
    <PageHead eyebrow={p.hubName ?? p.hubId} title="Günlük üretim">Onaylanan üretim planı ve bugünün porsiyonları.</PageHead>
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <WeekStrip
        title={monthYear.format(new Date(`${p.weekStart}T12:00:00Z`))}
        days={dates.map(d => ({ key: d.date, short: d.name.slice(0, 3), num: String(Number(d.date.slice(8))), selected: d.date === p.date, href: `/kitchen?date=${d.date}` }))}
      />
      <section className="flex flex-col justify-between gap-4 rounded-[2.5rem] bg-surface p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted">Durum</span>
          <Pill tone={visible ? "dark" : "warn"}>{LABELS[p.status] ?? p.status}</Pill>
        </div>
        {total > 0 && (p.status === "CONFIRMED" || p.status === "IN_PRODUCTION")
          ? <StaffCommand key={`${p.date}-${p.status}`} kind="kitchen" fields={{ hubId: p.hubId, date: p.date, operation: p.status === "CONFIRMED" ? "start" : "deliver" }} label={p.status === "CONFIRMED" ? "Üretime başla" : "Teslim edildi"} />
          : <p className="text-sm text-ink-2">{visible ? "Bu gün için yapılacak işlem yok." : "Operasyon ekibi menüyü onayladığında üretim başlatılabilir."}</p>}
      </section>
    </div>

    <section className="flex flex-wrap items-center gap-8 rounded-[2.5rem] bg-lime-soft p-7">
      <Ring value={total} max={capacity || 1}>
        <p className="font-display text-5xl font-semibold tracking-tight">{total}</p>
        <p className="text-sm text-lime-ink">{capacity ? `%${percent} kapasite` : "porsiyon"}</p>
      </Ring>
      <div className="space-y-4">
        <BarStat value={total} label={`/ ${capacity || "—"} porsiyon`} color="lime" />
        <BarStat value={p.items.length} label="yemek çeşidi" color="honey" />
        <BarStat value={allergenPortions} label="alerjenli porsiyon" color="tomato" />
      </div>
      <div role="progressbar" aria-label="Kapasite doluluk oranı" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percent)} className="sr-only">{percent}%</div>
    </section>

    <Panel className="space-y-4">
      <h2 className="font-display text-2xl font-semibold tracking-tight">Üretim listesi</h2>
      {!visible ? <p className="text-ink-2">Operasyon ekibi menüyü onayladığında üretim listesi yayınlanacak.</p>
        : !p.items.length ? <p className="text-ink-2">Bu gün için üretim bulunmuyor.</p>
        : <ul className="space-y-2">{p.items.map(item => (
          <li key={item.dishId} className="flex items-center justify-between gap-3 rounded-3xl bg-surface-2 p-4">
            <div className="flex items-center gap-4">
              <span className={`h-10 w-1.5 rounded-full ${item.allergens?.length ? "bg-tomato" : "bg-lime-strong"}`} />
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-muted">{item.allergens?.length ? item.allergens.join(", ") : "Katalogda belirtilen alerjen yok"}</p>
              </div>
            </div>
            <span className="font-display text-2xl font-semibold tracking-tight">{item.portions}<span className="ml-1 text-sm font-normal text-muted">porsiyon</span></span>
          </li>))}</ul>}
    </Panel>
    <Panel className="bg-sand"><h2 className="font-medium">Mutfakta işlenen alerjenler</h2><div className="mt-3 flex flex-wrap gap-2">{p.allergenFlags?.length ? p.allergenFlags.map(a => <span key={a} className="rounded-full bg-surface px-3 py-1 text-sm">{a}</span>) : <span className="text-sm text-ink-2">Kayıtlı bayrak yok.</span>}</div></Panel>
  </>;
}
