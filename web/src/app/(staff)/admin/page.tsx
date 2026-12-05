import Link from "next/link";
import type { ReactNode } from "react";
import { ApiDown, Panel, Pill, Ring } from "@/components/ui";
import { StaffCommand } from "@/components/v1/StaffCommand";
import { HexMap, type MapLayers } from "@/components/HexMap";
import { collection, hexFeature, outline } from "@/lib/h3";
import { loadDashboard, loadHeatmap } from "@/lib/v1/admin";
import { resetDemoAction } from "@/lib/v1/actions";
import { auth, load, v1 } from "@/lib/v1/client";
import { REASON_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { Job, WeekStatus } from "@/lib/types";

/* Operasyon paneli: ilk bakışta "hafta ne durumda, sorun var mı, sıradaki adım ne?" sorularını cevaplar.
   Teknik ayrıntılar (iş tablosu, sistem, denetim kaydı, hesaplar) en altta kapalı bölümde durur. */

const FLOW: { status: WeekStatus; short: string }[] = [
  { status: "DRAFT", short: "Tercihler" },
  { status: "LOCKED", short: "Hesaplanıyor" },
  { status: "OPTIMIZED", short: "Menü hazır" },
  { status: "CONFIRMED", short: "Mutfakta" },
  { status: "IN_PRODUCTION", short: "Üretimde" },
  { status: "DELIVERED", short: "Teslim" },
];

const NEXT_STEP: Record<WeekStatus, string> = {
  DRAFT: "Aboneler tercihlerini giriyor. Cut-off'ta menü hesaplanacak.",
  LOCKED: "Her mutfak için menü hesaplanıyor. Birkaç saniye sonra sayfayı yenileyin.",
  OPTIMIZED: "Aboneler şu an yemeklerini değiştirebilir. Sorun yoksa haftayı mutfağa gönderin.",
  CONFIRMED: "Menü mutfaklara gönderildi. Üretim mutfak panellerinden başlatılır.",
  IN_PRODUCTION: "Mutfaklar üretimde. Teslimatlar mutfak panellerinden işaretlenir.",
  DELIVERED: "Bu haftanın teslimatları tamamlandı.",
};

const JOB_TEXT: Record<Job["status"], string> = { QUEUED: "Sırada", RUNNING: "Hesaplanıyor", DONE: "Tamam", FAILED: "Hata" };
const JOB_TONE: Record<Job["status"], "neutral" | "ok" | "warn" | "bad"> = { QUEUED: "neutral", RUNNING: "warn", DONE: "ok", FAILED: "bad" };
const HUB_COLORS = ["#5e8a1f", "#3b82f6", "#e2624c", "#7a5807"];

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const fmtDate = (iso: string) => new Date(iso).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
const dayShort = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "short" });

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ res?: string }> }) {
  const { res: resParam } = await searchParams;
  const heatRes = resParam === "7" ? 7 : 8;
  const [res, accounts, heat] = await Promise.all([
    loadDashboard(),
    (async () => load(v1.GET("/admin/accounts", await auth())))(),
    heatRes === 7 ? loadHeatmap(7) : Promise.resolve({ ok: true as const, data: [] }),
  ]);
  if (!res.ok) return <ApiDown error={res.error} />;
  if (!accounts.ok) return <ApiDown error={accounts.error} />;
  if (!heat.ok) return <ApiDown error={heat.error} />;

  const { planning, system, map, kitchens, productionDays } = res.data;
  const { week, jobs, transitions, assignmentReasons, shortBatches, batchApproved } = planning;
  const command = (operation: string, label: string) => (
    <StaffCommand key={`${week.status}-${operation}`} kind="admin" fields={{ weekId: week.id, operation }} label={label} />
  );

  // ---- Özet sayılar ----
  const reasonTotal = Object.values(assignmentReasons).reduce((a, b) => a + b, 0);
  const served = assignmentReasons.ATANDI ?? 0;
  const notServed = reasonTotal - served;

  const qualities = jobs.map((j) => j.stats?.qualityPct).filter((q): q is number => q != null);
  const quality = qualities.length ? Math.round(qualities.reduce((a, b) => a + b, 0) / qualities.length) : null;

  const validated = jobs.filter((j) => j.validation);
  const safetyIssues = validated.flatMap((j) => j.validation!.violations.filter((v) => v.severity === "SAFETY"));

  const workDays = new Set(productionDays.map((d) => d.date)).size || 5;
  const weekPortions = productionDays.reduce((a, d) => a + d.portions, 0);
  const weekCapacity = kitchens.reduce((a, k) => a + k.dailyCapacity, 0) * workDays;

  // ---- Dikkat gerektirenler ----
  const failedJobs = jobs.filter((j) => j.status === "FAILED");
  const alerts: { tone: "bad" | "warn"; title: string; detail: string; action?: ReactNode }[] = [];
  if (!system.optimizerUp) alerts.push({ tone: "bad", title: "Menü hesaplayıcı (optimizer) erişilemiyor", detail: "Cut-off'ta menü hesaplanamaz. Servisin çalıştığını kontrol edin." });
  if (failedJobs.length)
    alerts.push({
      tone: "bad",
      title: `${failedJobs.length} mutfağın menüsü hesaplanamadı`,
      detail: failedJobs.map((j) => `${j.hubId}: ${j.lastError ?? "bilinmeyen hata"}`).join(" · "),
      action: system.demoMode && week.status === "LOCKED" ? command("RETRY", "Yeniden dene") : undefined,
    });
  if (safetyIssues.length) alerts.push({ tone: "bad", title: `${safetyIssues.length} alerji güvenliği ihlali`, detail: safetyIssues.slice(0, 3).map((v) => v.detail).join(" · ") });
  if (shortBatches.length && !batchApproved)
    alerts.push({
      tone: "warn",
      title: `${shortBatches.length} yemek minimum parti miktarının altında`,
      detail: "Bu yemekler az porsiyonla pişecek. Onaylanmadan hafta mutfağa gönderilemez. Liste aşağıda.",
      action: week.status === "OPTIMIZED" && system.demoMode ? command("APPROVE", "Onayla") : undefined,
    });
  if (map.stats.usersInGap > 0) alerts.push({ tone: "warn", title: `${map.stats.usersInGap} abone hiçbir mutfağın alanında değil`, detail: "Bu kişiler yemek alamıyor. Haritada sarı hücreler; yeni mutfak yeri için MCLP'ye bakın." });
  if (map.stats.waitlist > 0) alerts.push({ tone: "warn", title: `${map.stats.waitlist} kişi bekleme listesinde`, detail: "Mutfak kapasitesi dolduğu için sırada bekliyorlar." });

  const stepIndex = FLOW.findIndex((f) => f.status === week.status);

  // ---- Harita ----
  const demand =
    heatRes === 7
      ? collection(heat.data.map((d) => hexFeature(d.cell, { demand: d.count, waitlist: 0, kind: "covered" })))
      : collection(map.demand.map((d) => hexFeature(d.cell, { demand: d.users, waitlist: d.waitlist, kind: d.covered ? "covered" : "gap" })));
  const layers: MapLayers = {
    demand,
    hubs: map.hubs.map((h, i) => ({
      id: h.id, name: h.name, lat: h.lat, lng: h.lng, color: HUB_COLORS[i % HUB_COLORS.length],
      popup: `${h.name} · ${h.dailyCapacity} porsiyon/gün`, ring: collection([outline(h.ringCells, { hub: h.id })]),
    })),
    candidates: map.candidates.map((c) => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng, cell: c.h3r8 })),
  };

  const reasons = Object.entries(assignmentReasons).sort((a, b) => b[1] - a[1]);

  return (
    <div className="animate-rise space-y-6">
      {/* 1. Hafta: nerede, sıradaki adım ne */}
      <section className="rounded-[2.5rem] bg-ink p-6 text-white md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-white/60">{week.label} · {week.id}</p>
            <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight md:text-5xl">{STATUS_LABEL[week.status]}</h1>
            <p className="mt-3 max-w-xl text-white/75">{NEXT_STEP[week.status]}</p>
          </div>
          {system.demoMode && (
            <div className="flex flex-wrap items-center gap-2 [&_button]:bg-lime [&_button]:text-ink">
              {week.status === "DRAFT" && command("LOCK", "Cut-off: kilitle ve hesapla")}
              {week.status === "OPTIMIZED" && (shortBatches.length === 0 || batchApproved) && command("CONFIRM", "Mutfağa gönder")}
              {week.status === "LOCKED" && <a href="/admin" className="rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/20">Yenile</a>}
            </div>
          )}
        </div>
        <ol className="mt-8 grid grid-cols-6 gap-1.5" aria-label="Haftalık döngü">
          {FLOW.map((f, i) => (
            <li key={f.status}>
              <span className={`block h-1.5 rounded-full ${i < stepIndex ? "bg-lime" : i === stepIndex ? "bg-white" : "bg-white/15"}`} />
              <span className={`mt-2 text-xs ${i === stepIndex ? "block whitespace-nowrap font-semibold text-white" : "hidden truncate text-white/50 sm:block"}`} aria-current={i === stepIndex ? "step" : undefined}>
                {f.short}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* 2. Dört ana gösterge */}
      <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Kpi
          label="Hizmet alan abone"
          value={reasonTotal ? `%${pct(served, reasonTotal)}` : "—"}
          tone={!reasonTotal ? "neutral" : notServed === 0 ? "ok" : pct(served, reasonTotal) >= 80 ? "warn" : "bad"}
          note={reasonTotal ? `${served} / ${reasonTotal} abone bir mutfağa atandı` : "Henüz abone yok"}
        />
        <Kpi
          label="Menü memnuniyeti"
          value={quality != null ? `%${quality}` : "—"}
          tone={quality == null ? "neutral" : quality >= 80 ? "ok" : quality >= 60 ? "warn" : "bad"}
          note={quality != null ? "Abonelerin en sevdiği yemeğe yakınlık" : "Menü hesaplanınca görünür"}
        />
        <Kpi
          label="Alerji güvenliği"
          value={validated.length ? (safetyIssues.length ? `${safetyIssues.length} ihlal` : "Güvenli") : "—"}
          tone={!validated.length ? "neutral" : safetyIssues.length ? "bad" : "ok"}
          note={validated.length ? "Her menü bağımsız olarak denetlendi" : "Menü hesaplanınca denetlenir"}
        />
        <Kpi
          label="Mutfak doluluğu"
          value={weekPortions ? `%${pct(weekPortions, weekCapacity)}` : "—"}
          tone={!weekPortions ? "neutral" : pct(weekPortions, weekCapacity) > 95 ? "warn" : "ok"}
          note={weekPortions ? `${weekPortions} / ${weekCapacity} porsiyon (haftalık)` : "Menü hesaplanınca görünür"}
        />
      </section>

      {/* 3. Dikkat gerektirenler */}
      <Panel>
        <h2 className="font-display text-2xl font-semibold tracking-tight">Dikkat gerektirenler</h2>
        {alerts.length === 0 ? (
          <p className="mt-3 flex items-center gap-3 rounded-3xl bg-lime-soft px-5 py-4 text-lime-ink">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-lime-strong text-white" aria-hidden>✓</span>
            Her şey yolunda, müdahale gereken bir durum yok.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {alerts.map((a) => (
              <li key={a.title} className={`flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4 ${a.tone === "bad" ? "bg-tomato-soft" : "bg-honey-soft"}`}>
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${a.tone === "bad" ? "text-tomato-ink" : "text-honey-ink"}`}>
                    <span aria-hidden>{a.tone === "bad" ? "● " : "▲ "}</span>
                    {a.title}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-2">{a.detail}</p>
                </div>
                {a.action}
              </li>
            ))}
          </ul>
        )}
        {shortBatches.length > 0 && (
          <details className="mt-4 rounded-3xl bg-surface-2 px-5 py-3 text-sm">
            <summary className="cursor-pointer font-medium">
              Minimum partinin altındaki yemekler ({shortBatches.length}) {batchApproved && <Pill tone="ok">onaylandı</Pill>}
            </summary>
            <ul className="mt-3 space-y-1.5">
              {shortBatches.map((b) => (
                <li key={`${b.hubId}-${b.day}-${b.dishId}`} className="flex flex-wrap justify-between gap-2">
                  <span><strong>{b.dishName}</strong> · {b.hubName} · {b.dayName}</span>
                  <span className="text-muted">{b.portions} porsiyon (alt sınır {b.minBatch})</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Panel>

      {/* 4. Mutfaklar */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold tracking-tight">Mutfaklar</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {kitchens.map((k, i) => {
            const job = jobs.find((j) => j.hubId === k.hubId);
            const days = productionDays.filter((d) => d.hubId === k.hubId);
            const total = days.reduce((a, d) => a + d.portions, 0);
            return (
              <article key={k.hubId} className="rounded-[2rem] bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight">
                      <span className="h-3 w-3 rounded-full" style={{ background: HUB_COLORS[i % HUB_COLORS.length] }} aria-hidden />
                      {k.name}
                    </p>
                    <p className="text-sm text-muted">{k.neighborhood} · {k.users} abone · günde {k.dailyCapacity} porsiyon kapasite</p>
                  </div>
                  {job ? <Pill tone={JOB_TONE[job.status]}>Menü: {JOB_TEXT[job.status]}</Pill> : <Pill>Menü bekleniyor</Pill>}
                </div>

                {days.length > 0 && total > 0 ? (
                  <>
                    <p className="mt-5 text-xs text-muted">Günlük porsiyon / kapasite</p>
                    <div className="mt-2 flex h-32 items-end gap-2" role="img" aria-label={`${k.name} günlük porsiyonlar: ${days.map((d) => `${dayShort(d.date)} ${d.portions}`).join(", ")}`}>
                      {days.map((d) => {
                        const h = Math.max(4, pct(d.portions, k.dailyCapacity));
                        return (
                          <div key={d.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.date}: ${d.portions} / ${k.dailyCapacity} porsiyon · ${STATUS_LABEL[d.status as WeekStatus] ?? d.status}`}>
                            <span className="text-xs font-medium">{d.portions}</span>
                            <div className="relative w-full flex-1 rounded-xl bg-surface-3">
                              <div className={`absolute inset-x-0 bottom-0 rounded-xl ${h > 95 ? "bg-honey" : "bg-lime-strong"}`} style={{ height: `${Math.min(100, h)}%` }} />
                            </div>
                            <span className="text-xs text-muted">{dayShort(d.date)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="mt-5 rounded-2xl bg-surface-2 px-4 py-6 text-center text-sm text-muted">Bu hafta için üretim planı henüz yok.</p>
                )}

                <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
                  <Mini label="Haftalık porsiyon" value={total || "—"} />
                  <Mini label="Memnuniyet" value={job?.stats?.qualityPct != null ? `%${job.stats.qualityPct}` : "—"} />
                  <Mini label="İşlenen alerjen" value={k.allergenFlags.length} />
                </dl>
              </article>
            );
          })}
        </div>
      </section>

      {/* 5. Aboneler neden hizmet alıyor / alamıyor */}
      <section className="grid gap-4 lg:grid-cols-[1fr_1.6fr]">
        <Panel>
          <h2 className="font-display text-2xl font-semibold tracking-tight">Abone dağılımı</h2>
          <p className="mt-1 text-sm text-muted">Her abonenin bu haftaki durumu</p>
          {reasons.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Henüz veri yok.</p>
          ) : (
            <>
              <div className="mt-5 flex justify-center">
                <Ring value={served} max={reasonTotal} size={150}>
                  <span className="flex flex-col items-center">
                    <span className="font-display text-3xl font-semibold">%{pct(served, reasonTotal)}</span>
                    <span className="text-xs text-muted">hizmet alıyor</span>
                  </span>
                </Ring>
              </div>
              <ul className="mt-5 space-y-3">
                {reasons.map(([r, n]) => (
                  <li key={r} title={`${REASON_LABEL[r] ?? r}: ${n} abone`}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span>{REASON_LABEL[r] ?? r}</span>
                      <span className="font-medium">{n} <span className="text-muted">· %{pct(n, reasonTotal)}</span></span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-surface-3">
                      <div className={`h-2 rounded-full ${r === "ATANDI" ? "bg-lime-strong" : "bg-honey"}`} style={{ width: `${Math.max(2, pct(n, reasonTotal))}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">Talep haritası</h2>
              <p className="text-sm text-muted">Abonelerin nerede olduğu ve mutfakların kapsadığı alan</p>
            </div>
            <div className="flex rounded-full bg-surface-2 p-1 text-sm">
              <Link href="/admin?res=8" className={`rounded-full px-3 py-1.5 ${heatRes === 8 ? "bg-ink text-white" : ""}`}>Mahalle</Link>
              <Link href="/admin?res=7" className={`rounded-full px-3 py-1.5 ${heatRes === 7 ? "bg-ink text-white" : ""}`}>Şehir</Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-[2rem]">
            <HexMap layers={layers} readOnly />
          </div>
          {heatRes === 8 && (
            <div className="flex flex-wrap gap-4 text-xs text-ink-2">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#5e8a1f]" />Mutfak alanındaki talep (koyu = çok abone)</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-honey" />Alan dışı talep</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border-2 border-ink" />Mutfak hizmet sınırı</span>
            </div>
          )}
          <dl className="grid grid-cols-3 gap-2 text-center">
            <Mini label="Talep olan bölge" value={heatRes === 7 ? heat.data.length : map.stats.cells} />
            <Mini label="Alan dışı abone" value={map.stats.usersInGap} />
            <Mini label="Bekleme listesi" value={map.stats.waitlist} />
          </dl>
        </Panel>
      </section>

      {/* 6. Teknik ayrıntılar: varsayılan kapalı */}
      <details className="group rounded-[2rem] bg-surface p-6">
        <summary className="flex cursor-pointer list-none items-center justify-between font-display text-xl font-semibold tracking-tight">
          Teknik ayrıntılar
          <span className="text-sm font-normal text-muted group-open:hidden">optimizer, iş kuyruğu, denetim kaydı, hesaplar ▾</span>
        </summary>

        <div className="mt-6 space-y-8 text-sm">
          <div className="grid gap-3 sm:grid-cols-4">
            <Mini label="Optimizer" value={system.optimizerUp ? "ayakta" : "kapalı"} />
            <Mini label="Paralel iş" value={system.jobConcurrency} />
            <Mini label="Süre sınırı" value={`${system.timeLimitSec} sn`} />
            <Mini label="DB eklentileri" value={system.dbExtensions.join(", ") || "yok"} />
          </div>

          <div>
            <h3 className="font-medium">Optimizasyon işleri</h3>
            {jobs.length === 0 ? (
              <p className="mt-2 text-muted">Bu hafta için iş yok; hafta kilitlenince oluşur.</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="text-xs text-muted">
                    <tr><th className="py-2 pr-3">Mutfak</th><th className="pr-3">Durum</th><th className="pr-3">Deneme</th><th className="pr-3">Atanan / abone</th><th className="pr-3">Profil</th><th className="pr-3">Kalite</th><th className="pr-3">Süre</th><th>Doğrulama</th></tr>
                  </thead>
                  <tbody>
                    {jobs.map((j) => (
                      <tr key={j.id} className="border-t border-surface-3 align-top">
                        <td className="py-2 pr-3 font-medium">{j.hubId}</td>
                        <td className="pr-3"><Pill tone={JOB_TONE[j.status]}>{JOB_TEXT[j.status]}</Pill>{j.resultStatus && j.resultStatus !== "OK" && <span className="ml-1 text-xs text-honey-ink">{j.resultStatus}</span>}</td>
                        <td className="pr-3">{j.attempts}</td>
                        <td className="pr-3">{j.stats ? `${j.stats.assignableUsers} / ${j.stats.users}` : "—"}</td>
                        <td className="pr-3">{j.stats ? j.stats.profiles : "—"}</td>
                        <td className="pr-3">{j.stats?.qualityPct != null ? `%${j.stats.qualityPct}` : "—"}</td>
                        <td className="pr-3">{j.stats ? `${j.stats.seconds.toFixed(2)} sn` : "—"}</td>
                        <td>{j.validation ? (j.validation.ok ? "güvenli" : `${j.validation.violations.length} uyarı`) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-muted">Kalite = amaç değeri / ideal üst sınır. Profil = aynı alerji ve puanlara sahip abonelerin birleştirilmiş grubu.</p>
          </div>

          <div>
            <h3 className="font-medium">Durum geçişleri</h3>
            <ol className="mt-2 space-y-1">
              {transitions.map((t, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-3">
                  <span>{t.from ?? "∅"} → <strong>{t.to}</strong> <span className="text-xs text-muted">{t.actor}{t.note ? ` · ${t.note}` : ""}</span></span>
                  <span className="text-xs text-muted">{fmtDate(t.at)}</span>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="font-medium">Hesaplar ({accounts.data.length})</h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-xs text-muted"><tr><th className="py-2 pr-3">E-posta</th><th className="pr-3">Rol</th><th>Son giriş</th></tr></thead>
                <tbody>
                  {accounts.data.map((a) => (
                    <tr key={a.id} className="border-t border-surface-3">
                      <td className="py-2 pr-3">{a.email}</td><td className="pr-3">{a.role}</td><td>{a.lastLoginAt ? fmtDate(a.lastLoginAt) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {system.demoMode && (
            <form action={resetDemoAction}>
              <button className="rounded-full bg-tomato-soft px-4 py-2 text-tomato-ink hover:bg-tomato hover:text-white">Demo verisini sıfırla (kayıtlı hesaplar silinir)</button>
            </form>
          )}
        </div>
      </details>
    </div>
  );
}

function Kpi({ label, value, note, tone }: { label: string; value: ReactNode; note: string; tone: "ok" | "warn" | "bad" | "neutral" }) {
  const dot = { ok: "bg-lime-strong", warn: "bg-honey", bad: "bg-tomato", neutral: "bg-line-strong" }[tone];
  const word = { ok: "İyi", warn: "Dikkat", bad: "Sorun", neutral: "Bekleniyor" }[tone];
  return (
    <article className="rounded-[2rem] bg-surface p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        <span className="flex items-center gap-1.5 text-xs text-ink-2"><span className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden />{word}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-5xl">{value}</p>
      <p className="mt-2 text-xs text-ink-2 md:text-sm">{note}</p>
    </article>
  );
}

function Mini({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col rounded-2xl bg-surface-2 px-3 py-3">
      <dt className="order-2 text-xs text-muted">{label}</dt>
      <dd className="order-1 font-display text-xl font-semibold tracking-tight">{value}</dd>
    </div>
  );
}
