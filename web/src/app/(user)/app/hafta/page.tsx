import Link from "next/link";
import { FeedbackForm } from "@/components/v1/FeedbackForm";
import { SwapForm } from "@/components/v1/SwapForm";
import { ApiDown, PageHead, Panel, Pill } from "@/components/ui";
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
  return (
    <>
      <PageHead title="Bu haftanın menüsü">Haftalık yemek programınızı ve siparişlerinizin durumunu takip edin.</PageHead>
      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-xl">{order.weekId}</h2>
          <Pill tone={order.status === "DRAFT" || order.status === "LOCKED" ? "warn" : "ok"}>{status.label}</Pill>
        </div>
        <p className="text-sm text-[#5c4639]">{status.description}</p>
        {order.cutoffAt && <p className="text-sm text-[#5c4639]">Tercih son tarihi: {timeFormat.format(new Date(order.cutoffAt))}</p>}
        {order.hubName && <p className="text-sm">Mutfağınız: <strong>{order.hubName}</strong></p>}
        {order.hubReason && order.hubReason !== "ATANDI" && order.status !== "DRAFT" && (
          <p className="text-sm text-[#8c2a21]">Bu hafta hizmet veya atama durumu: {order.hubReason}</p>
        )}
        <p className="text-sm">{scheduled} planlanan gün · {assigned} atanmış öğün</p>
        {order.status === "DRAFT" && <Link href="/app/abonelik" className="text-sm underline">Abonelik günlerini düzenle</Link>}
      </Panel>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {order.items.map((item) => (
          <Panel key={item.date} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-[family-name:var(--font-display)] text-lg capitalize">{dayFormat.format(new Date(`${item.date}T12:00:00Z`))}</h2>
              <Pill tone={item.dish ? "ok" : "neutral"}>{item.dish ? (item.productionStatus === "DELIVERED" ? "Teslim edildi" : item.productionStatus === "IN_PRODUCTION" ? "Üretimde" : item.productionStatus === "CONFIRMED" ? "Üretim bekliyor" : "Atandı") : item.scheduled === false ? "Teslimat yok" : item.scheduled ? "Bekliyor" : "Belirsiz"}</Pill>
            </div>
            {item.dish ? <>
              <p className="text-lg font-medium">{item.dish.name}</p>
              <p className="text-sm text-[#5c4639]">{item.dish.allergens.length ? `Kayıtlı alerjenler: ${item.dish.allergens.join(", ")}` : "Katalogda belirtilen alerjen yok."}</p>
              {item.source === "SWAP" && <Pill tone="ok">Değiştirildi</Pill>}
              {item.productionStatus === "DELIVERED" && item.orderItemId && <FeedbackForm key={item.orderItemId} orderItemId={item.orderItemId} savedScore={item.feedbackScore} />}
              {order.status === "OPTIMIZED" && (() => {
                const available = options.get(item.date);
                return available?.ok ? <SwapForm weekId={order.weekId} date={item.date} options={available.data} />
                  : <p className="text-sm text-[#8c2a21]">Alternatifler yüklenemedi.</p>;
              })()}
            </> : <p className="text-sm text-[#5c4639]">{item.scheduled === false ? "Bu gün için abonelik seçilmedi." : order.status === "DRAFT" || order.status === "LOCKED" ? "Menü henüz yayınlanmadı." : "Bu gün için yemek ataması bulunmuyor."}</p>}
          </Panel>
        ))}
      </div>
    </>
  );
}
