import Link from "next/link";
import { FeedbackForm } from "@/components/v1/FeedbackForm";
import { SwapForm } from "@/components/v1/SwapForm";
import { ApiDown, BarStat, Panel, Pill, Ring, StepHead, WeekStrip } from "@/components/ui";
import { auth, load, v1, type Schemas } from "@/lib/v1/client";

const STATUS: Record<Schemas["WeekStatus"], { label: string; description: string }> = {
  DRAFT: { label: "Tercih dönemi", description: "Abonelik günlerinizi ve yemek tercihlerinizi güncelleyebilirsiniz." },
  LOCKED: { label: "Hesaplanıyor", description: "Tercihler kilitlendi. Haftalık menünüz hazırlanıyor." },
  OPTIMIZED: { label: "Menü hazır", description: "Haftalık yemekleriniz belirlendi. Uygun alternatifler varsa yemeğinizi değiştirebilirsiniz." },
  CONFIRMED: { label: "Onaylandı", description: "Menünüz kesinleşti ve mutfağa iletildi." },
  IN_PRODUCTION: { label: "Üretimde", description: "Haftanın üretim süreci başladı. Her günün durumunu aşağıdan takip edin." },
  DELIVERED: { label: "Teslim edildi", description: "Bu haftanın teslimat süreci tamamlandı." },
  CANCELLED: { label: "İptal edildi", description: "Bu haftanın siparişleri iptal edildi." },
};
const dayFormat = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
const timeFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });

export default async function WeekPage() {
  const result = await load(v1.GET("/me/weeks/{weekId}/order", {
    ...(await auth()), params: { path: { weekId: "current" } },
  }));
  if (!result.ok) return <ApiDown error={result.error} />;
  const order = result.data;
  const status = STATUS[order.status];
  const assigned = order.items.filter((item) => item.dish).length;
  const scheduled = order.items.filter((item) => item.scheduled).length;
  const options = new Map(await Promise.all(order.items.filter(item => item.dish && order.status === "OPTIMIZED").map(async item => {
    const result = await load(v1.GET("/me/weeks/{weekId}/alternatives", {
      ...(await auth()), params: { path: { weekId: order.weekId }, query: { date: item.date } },
    }));
    return [item.date, result] as const;
  })));
  const shortDay = new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "Europe/Istanbul" });
  const monthYear = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  const swapped = order.items.filter((item) => item.source === "SWAP").length;
  const delivered = order.items.filter((item) => item.productionStatus === "DELIVERED").length;
  const ready = order.status !== "DRAFT" && order.status !== "LOCKED";
  return (
    <>
      <StepHead step={4} title="Bu haftanın menüsü">Haftalık programını ve siparişlerinin durumunu takip et.</StepHead>

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        {order.items.length > 0 && (
          <WeekStrip
            title={monthYear.format(new Date(`${order.items[0].date}T12:00:00Z`))}
            days={order.items.map((item) => ({
              key: item.date,
              short: shortDay.format(new Date(`${item.date}T12:00:00Z`)),
              num: String(Number(item.date.slice(8))),
              selected: item.date === today,
              dim: item.scheduled === false,
              dot: Boolean(item.dish),
              href: `#gun-${item.date}`,
            }))}
          />
        )}
        <section className={`flex flex-wrap items-center gap-6 rounded-[2.5rem] p-6 ${ready ? "bg-lime-soft" : "bg-sand"}`}>
          <Ring value={assigned} max={Math.max(1, scheduled || order.items.length)} size={150}>
            <p className="font-display text-4xl font-semibold tracking-tight">{assigned}</p>
            <p className="text-xs text-ink-2">/{scheduled || order.items.length} öğün</p>
          </Ring>
          <div className="min-w-[200px] flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="dark">{status.label}</Pill>
              <span className="text-sm text-ink-2">{order.weekId}</span>
            </div>
            <p className="text-sm text-ink-2">{status.description}</p>
            <div className="space-y-2">
              <BarStat value={scheduled} label="planlanan gün" color="lime" />
              <BarStat value={swapped} label="değiştirilen" color="honey" />
              <BarStat value={delivered} label="teslim edilen" color="tomato" />
            </div>
          </div>
        </section>
      </div>

      <Panel className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm">
        <span>{order.hubName ? <>Mutfağın: <strong className="font-medium">{order.hubName}</strong></> : "Mutfak ataması bekleniyor"}</span>
        {order.cutoffAt && <span className="text-ink-2">Tercih son tarihi: {timeFormat.format(new Date(order.cutoffAt))}</span>}
        {order.status === "DRAFT" && <Link href="/app/abonelik" className="rounded-full bg-surface-3 px-4 py-2 font-medium">Günleri düzenle</Link>}
        {order.hubReason && order.hubReason !== "ATANDI" && order.status !== "DRAFT" && (
          <p className="w-full text-tomato-ink">Bu hafta hizmet veya atama durumu: {order.hubReason}</p>
        )}
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {order.items.map((item) => (
          <section key={item.date} id={`gun-${item.date}`} className={`scroll-mt-24 space-y-3 rounded-[2rem] p-6 ${item.date === today ? "bg-surface ring-2 ring-ink" : "bg-surface"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm capitalize text-muted">{dayFormat.format(new Date(`${item.date}T12:00:00Z`))}</h2>
              <Pill tone={item.dish ? (item.productionStatus === "DELIVERED" ? "dark" : "ok") : "neutral"}>{item.dish ? (item.productionStatus === "DELIVERED" ? "Teslim edildi" : item.productionStatus === "IN_PRODUCTION" ? "Üretimde" : item.productionStatus === "CONFIRMED" ? "Üretim bekliyor" : "Atandı") : item.scheduled === false ? "Teslimat yok" : item.scheduled ? "Bekliyor" : "Belirsiz"}</Pill>
            </div>
            {item.dish ? <>
              <p className="font-display text-2xl font-semibold leading-tight tracking-tight">{item.dish.name}</p>
              <div className="flex flex-wrap gap-1.5">
                {item.dish.allergens.length
                  ? item.dish.allergens.map((a) => <span key={a} className="rounded-full bg-tomato-soft px-2.5 py-0.5 text-xs text-tomato-ink">{a}</span>)
                  : <span className="rounded-full bg-lime-soft px-2.5 py-0.5 text-xs text-lime-ink">Alerjen yok</span>}
                {item.source === "SWAP" && <span className="rounded-full bg-honey-soft px-2.5 py-0.5 text-xs text-honey-ink">Değiştirildi</span>}
              </div>
              {item.productionStatus === "DELIVERED" && item.orderItemId && <FeedbackForm key={item.orderItemId} orderItemId={item.orderItemId} savedScore={item.feedbackScore} />}
              {order.status === "OPTIMIZED" && (() => {
                const available = options.get(item.date);
                return available?.ok ? <SwapForm weekId={order.weekId} date={item.date} options={available.data} />
                  : <p className="text-sm text-tomato-ink">Alternatifler yüklenemedi.</p>;
              })()}
            </> : <p className="text-sm text-ink-2">{item.scheduled === false ? "Bu gün için abonelik seçilmedi." : order.status === "DRAFT" || order.status === "LOCKED" ? "Menü henüz yayınlanmadı." : "Bu gün için yemek ataması bulunmuyor."}</p>}
          </section>
        ))}
      </div>
    </>
  );
}
