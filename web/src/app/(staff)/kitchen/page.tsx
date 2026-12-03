import Link from "next/link";
import { StaffCommand } from "@/components/v1/StaffCommand";
import { ApiDown, PageHead, Panel, Pill, Stat } from "@/components/ui";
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
  return <>
    <PageHead title="Günlük üretim">{p.hubName ?? p.hubId} · Onaylanan üretim planı</PageHead>
    <Panel className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><strong>Üretim günü</strong><Pill tone={visible ? "ok" : "warn"}>{LABELS[p.status] ?? p.status}</Pill></div>
      <div className="flex flex-wrap gap-2">{dates.map(d => <Link key={d.date} href={`/kitchen?date=${d.date}`} aria-current={d.date === p.date ? "page" : undefined} className={`rounded-full px-4 py-2 text-sm ${d.date === p.date ? "bg-[#2b1c12] text-white" : "bg-[#f6efe4]"}`}>{d.name} · {d.date.slice(8)}</Link>)}</div>
      {total > 0 && (p.status === "CONFIRMED" || p.status === "IN_PRODUCTION") && <StaffCommand key={`${p.date}-${p.status}`} kind="kitchen" fields={{ hubId: p.hubId, date: p.date, operation: p.status === "CONFIRMED" ? "start" : "deliver" }} label={p.status === "CONFIRMED" ? "Üretime başla" : "Teslim edildi"} />}
    </Panel>
    <div className="grid gap-3 sm:grid-cols-3"><Stat label="Porsiyon" value={total} /><Stat label="Yemek çeşidi" value={p.items.length} /><Stat label="Kapasite" value={capacity ? `%${percent}` : "—"} hint={`${total} / ${capacity} porsiyon`} /></div>
    <Panel className="space-y-4">
      <h2 className="font-[family-name:var(--font-display)] text-xl">Üretim listesi</h2>
      <div role="progressbar" aria-label="Kapasite doluluk oranı" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percent)} className="h-3 w-full overflow-hidden rounded-full bg-[#e6d5c3]"><div className="h-full rounded-full bg-[#708443]" style={{ width: `${Math.min(100, percent)}%` }} /></div>
      {!visible ? <p>Operasyon ekibi menüyü onayladığında üretim listesi yayınlanacak.</p> : !p.items.length ? <p>Bu gün için üretim bulunmuyor.</p> : <div className="divide-y divide-[#e6d5c3]">{p.items.map(item => <div key={item.dishId} className="flex justify-between gap-3 py-3"><div><strong>{item.name}</strong><p className="text-sm text-[#7a6456]">{item.allergens?.length ? item.allergens.join(", ") : "Katalogda belirtilen alerjen yok"}</p></div><Pill>{item.portions} porsiyon</Pill></div>)}</div>}
    </Panel>
    <Panel><h2 className="font-medium">Mutfakta işlenen alerjenler</h2><p className="mt-2 text-sm">{p.allergenFlags?.join(", ") || "Kayıtlı bayrak yok."}</p></Panel>
  </>;
}
