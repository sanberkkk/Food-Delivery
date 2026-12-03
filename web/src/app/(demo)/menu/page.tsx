import { ApiDown, PageHead, Panel, Pill } from "@/components/ui";
import { swapDish } from "@/lib/actions";
import { api, tryApi } from "@/lib/api";
import { REASON_LABEL, STATUS_LABEL, allergenText } from "@/lib/labels";
import { demoUserId } from "@/lib/session";
import type { UserMenu } from "@/lib/types";

const SOURCE: Record<string, string> = { OPTIMIZER: "CP-SAT", GREEDY: "açgözlü yedek", SWAP: "sizin seçiminiz" };

export default async function MenuPage() {
  const userId = await demoUserId();
  const res = await tryApi(() => api.get<UserMenu>(`/api/weeks/current/menu?userId=${encodeURIComponent(userId)}`));
  if (!res.ok) return <ApiDown error={res.error} />;
  const menu = res.data;
  const swappable = menu.status === "OPTIMIZED";
  const hasPlan = menu.days.some((d) => d.assigned);

  return (
    <main className="space-y-6">
      <PageHead title="Haftalık menü">
        {menu.userName} · {menu.weekLabel} · <strong>{STATUS_LABEL[menu.status]}</strong>.{" "}
        {menu.hubName ? `Hub: ${menu.hubName}.` : menu.hubReason ? `${REASON_LABEL[menu.hubReason] ?? menu.hubReason}.` : ""} Değişim
        penceresinde yalnızca o günün hub menüsündeki, size güvenli ve kapasitesi olan yemekler arasında geçiş yapılabilir — çeşit
        sayısı artmaz.
      </PageHead>

      {!hasPlan ? (
        <Panel>
          {menu.status === "DRAFT"
            ? "Menü henüz hesaplanmadı. Tercih penceresi açık; cut-off’ta (Perşembe 23:59) hub başına optimizasyon işleri kuyruğa girer. Demo için üst çubuktan kilitleyin."
            : menu.status === "LOCKED"
              ? "Optimizasyon çalışıyor… Sayfa kendiliğinden yenilenir."
              : "Bu hafta için size atanmış öğün yok."}
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-5">
          {menu.days.map(({ day, assigned, options }) => (
            <Panel key={day.day} className="p-4">
              <p className="text-xs uppercase tracking-wide text-[#7a6456]">
                {day.name} · {day.date}
              </p>
              <h2 className="mt-1 min-h-14 font-[family-name:var(--font-display)] text-lg leading-tight">
                {assigned?.name ?? "—"}
              </h2>
              {assigned && (
                <p className="mt-1 text-xs text-[#7a6456]">
                  puan {assigned.score} · {SOURCE[assigned.source] ?? assigned.source}
                </p>
              )}
              {swappable && options.length > 1 && (
                <div className="mt-3 space-y-1.5 border-t border-[#efe2d2] pt-3">
                  {options
                    .filter((o) => o.dishId !== assigned?.dishId)
                    .map((o) => (
                      <form key={o.dishId} action={swapDish.bind(null, menu.userId, day.day, o.dishId)}>
                        <button
                          disabled={!o.safe}
                          title={o.safe ? `${o.portions} porsiyon planlı` : `Size uygun değil: ${allergenText(o.allergens)}`}
                          className="w-full rounded-xl bg-[#f6efe4] px-2 py-1.5 text-left text-xs hover:bg-[#efe2d2] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          ⇄ {o.name}
                          {!o.safe && <span className="ml-1"><Pill tone="bad">alerjen</Pill></span>}
                        </button>
                      </form>
                    ))}
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </main>
  );
}
