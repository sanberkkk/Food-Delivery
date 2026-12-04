import Link from "next/link";
import { ApiDown, PageHead, Panel, Pill, Stat } from "@/components/ui";
import { StaffCommand } from "@/components/v1/StaffCommand";
import { HexMap, type MapLayers } from "@/components/HexMap";
import { collection, hexFeature, outline } from "@/lib/h3";
import { loadDashboard, loadHeatmap } from "@/lib/v1/admin";
import { resetDemoAction } from "@/lib/v1/actions";
import { auth, load, v1 } from "@/lib/v1/client";
import { REASON_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { Job } from "@/lib/types";

const JOB_TONE: Record<Job["status"], "neutral" | "ok" | "warn" | "bad"> = {
  QUEUED: "neutral",
  RUNNING: "warn",
  DONE: "ok",
  FAILED: "bad",
};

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
  const { planning: { week, jobs, transitions, assignmentReasons, shortBatches, batchApproved }, system, map, kitchens, productionDays } = res.data;
  const colors = ["#6b7f3b", "#2b4c7e", "#7a3b8f"];
  const demand = heatRes === 7
    ? collection(heat.data.map(d => hexFeature(d.cell, { demand: d.count, waitlist: 0, kind: "covered" })))
    : collection(map.demand.map(d => hexFeature(d.cell, { demand: d.users, waitlist: d.waitlist, kind: d.covered ? "covered" : "gap" })));
  const layers: MapLayers = {
    demand,
    hubs: map.hubs.map((h, i) => ({ id: h.id, name: h.name, lat: h.lat, lng: h.lng, color: colors[i % colors.length], popup: `${h.name} · ${h.dailyCapacity} porsiyon/gün`, ring: collection([outline(h.ringCells, { hub: h.id })]) })),
    candidates: map.candidates.map(c => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng, cell: c.h3r8 })),
  };
  const command = (operation: string, label: string) => <StaffCommand key={`${week.status}-${operation}`} kind="admin" fields={{ weekId: week.id, operation }} label={label} />;

  return (
    <div className="space-y-6">
      <PageHead title="Operasyon paneli">
        Haftalık döngünün arka planı: cut-off sonrası hub başına bir optimizasyon işi (DB kuyruğu, <code>FOR UPDATE SKIP LOCKED</code>),
        yeniden deneme + geri çekilme, bağımsız güvenlik doğrulayıcı ve durum geçiş denetim kaydı.
      </PageHead>

      <section className="grid gap-4 md:grid-cols-4">
        <Stat label="Hafta" value={week.id} hint={`${STATUS_LABEL[week.status]} · v${week.version}`} />
        <Stat label="Optimizer" value={system.optimizerUp ? "ayakta" : "erişilemiyor"} hint={system.optimizerUrl} />
        <Stat label="İş paralelliği" value={system.jobConcurrency} hint={`hub başına ${system.timeLimitSec} sn süre sınırı`} />
        <Stat
          label="DB eklentileri"
          value={system.dbExtensions.length ? system.dbExtensions.join(", ") : "yok"}
          hint={system.dbExtensions.includes("h3") ? "h3-pg görünümleri etkin" : "H3 Java tarafında hesaplanıyor"}
        />
      </section>

      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-medium">Haftalık işlemler</h2><a href="/admin" className="underline text-sm">Yenile</a></div>
        {system.demoMode && <div className="flex flex-wrap gap-3">
          {week.status === "DRAFT" && command("LOCK", "Cut-off: kilitle ve optimize et")}
          {week.status === "LOCKED" && jobs.some(j => j.status === "FAILED") && command("RETRY", "Başarısız işleri yeniden dene")}
          {week.status === "LOCKED" && <p className="text-sm">Optimizasyon tamamlanınca sayfayı yenileyin.</p>}
          {week.status === "OPTIMIZED" && (shortBatches.length === 0 || batchApproved) && command("CONFIRM", "Değişim penceresini kapat · mutfağa gönder")}
          <form action={resetDemoAction}><button className="rounded-full bg-[#2b1c12] px-4 py-2 text-sm text-white">Demo verisini sıfırla</button></form>
        </div>}
        {["CONFIRMED", "IN_PRODUCTION", "DELIVERED"].includes(week.status) && <p className="text-sm">Üretim ve teslimat durumları mutfakların günlük panellerinden güncellenir.</p>}
      </Panel>
      {shortBatches.length > 0 && (
        <Panel className="border-l-4 border-[#c47b2b]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl">Minimum partinin altında yemekler</h2>
              <p className="mt-2 max-w-3xl text-sm text-[#5c4639]">
                Çözücü bu günlerde minimum partiyi gevşetti. Alerjen, çapraz bulaşma ve kapasite kuralları duruyor.
                Hafta, bu liste onaylanmadan mutfağa gönderilemez.
              </p>
            </div>
            {batchApproved ? (
              <Pill tone="ok">Onaylandı</Pill>
            ) : week.status === "OPTIMIZED" && system.demoMode ? (
              command("APPROVE", "İstisnayı onayla")
            ) : (
              <Pill tone="warn">Menü kilitlenince onay açılır</Pill>
            )}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-[#7a6456]">
                <tr>
                  <th className="py-2 pr-3">Hub</th>
                  <th className="pr-3">Gün</th>
                  <th className="pr-3">Yemek</th>
                  <th className="pr-3">Porsiyon</th>
                  <th>Alt sınır</th>
                </tr>
              </thead>
              <tbody>
                {shortBatches.map((b) => (
                  <tr key={`${b.hubId}-${b.day}-${b.dishId}`} className="border-t border-[#efe2d2]">
                    <td className="py-2 pr-3 font-medium">{b.hubName}</td>
                    <td className="pr-3">{b.dayName} · {b.date}</td>
                    <td className="pr-3">{b.dishName}</td>
                    <td className="pr-3">{b.portions}</td>
                    <td>{b.minBatch}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Panel>
        <h2 className="font-[family-name:var(--font-display)] text-xl">Optimizasyon işleri</h2>
        {jobs.length === 0 ? (
          <p className="mt-2 text-sm text-[#7a6456]">Bu hafta için iş yok — hafta kilitlenince oluşur.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-[#7a6456]">
                <tr>
                  <th className="py-2 pr-3">Hub</th>
                  <th className="pr-3">İş</th>
                  <th className="pr-3">Sonuç</th>
                  <th className="pr-3">Kullanıcı</th>
                  <th className="pr-3">Profil</th>
                  <th className="pr-3">Kalite</th>
                  <th className="pr-3">Süre</th>
                  <th className="pr-3">Doğrulama</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} className="border-t border-[#efe2d2] align-top">
                    <td className="py-2 pr-3 font-medium">{j.hubId}</td>
                    <td className="pr-3">
                      <Pill tone={JOB_TONE[j.status]}>{j.status}</Pill>
                      <span className="ml-1 text-xs text-[#7a6456]">deneme {j.attempts}</span>
                      {j.lastError && <p className="mt-1 max-w-xs text-xs text-[#8c2a21]">{j.lastError}</p>}
                    </td>
                    <td className="pr-3">
                      {j.resultStatus && <Pill tone={j.resultStatus === "OK" ? "ok" : j.resultStatus === "DEGRADED" ? "warn" : "bad"}>{j.resultStatus}</Pill>}
                      {j.stats && j.stats.fallbackDays > 0 && <p className="text-xs text-[#7a6456]">{j.stats.fallbackDays} gün yedek</p>}
                    </td>
                    <td className="pr-3">{j.stats ? `${j.stats.assignableUsers}/${j.stats.users}` : "—"}</td>
                    <td className="pr-3">{j.stats ? `${j.stats.profiles} (≤${j.stats.maxVariables} değişken)` : "—"}</td>
                    <td className="pr-3">{j.stats?.qualityPct != null ? `%${j.stats.qualityPct}` : "—"}</td>
                    <td className="pr-3">{j.stats ? `${j.stats.seconds.toFixed(2)} sn` : "—"}</td>
                    <td className="pr-3">
                      {j.validation ? (
                        j.validation.ok ? (
                          <Pill tone="ok">güvenli</Pill>
                        ) : (
                          <ul className="space-y-0.5 text-xs">
                            {j.validation.violations.slice(0, 4).map((v, i) => (
                              <li key={i}>
                                <Pill tone={v.severity === "SAFETY" ? "bad" : "warn"}>{v.kind}</Pill> {v.detail}
                              </li>
                            ))}
                          </ul>
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-[#7a6456]">
          Kalite = amaç değeri / ideal üst sınır (her kullanıcının en sevdiği güvenli yemeği alması). Profil = aynı alerji+puan
          vektörüne sahip kullanıcıların birleştirilmesi; değişken sayısı kullanıcı sayısıyla değil profil sayısıyla büyür.
        </p>
      </Panel>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel>
          <h2 className="font-[family-name:var(--font-display)] text-xl">Hub ataması</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {Object.entries(assignmentReasons).map(([r, n]) => (
              <li key={r} className="flex justify-between">
                <span>{REASON_LABEL[r] ?? r}</span>
                <strong>{n}</strong>
              </li>
            ))}
            {Object.keys(assignmentReasons).length === 0 && <li className="text-[#7a6456]">Henüz yok.</li>}
          </ul>
        </Panel>
        <Panel>
          <h2 className="font-[family-name:var(--font-display)] text-xl">Durum geçişleri (denetim kaydı)</h2>
          <ol className="mt-3 space-y-1 text-sm">
            {transitions.map((t, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>
                  {t.from ?? "∅"} → <strong>{t.to}</strong> <span className="text-xs text-[#7a6456]">{t.actor}{t.note ? ` · ${t.note}` : ""}</span>
                </span>
                <span className="text-xs text-[#7a6456]">{new Date(t.at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
      <Panel className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Mutfak üretim takibi</h2>
        {kitchens.map(h => <div key={h.hubId} className="space-y-2"><strong>{h.name}</strong><div className="grid gap-2 sm:grid-cols-5">{productionDays.filter(d => d.hubId === h.hubId).map(d => <div key={d.date} className="rounded-xl bg-[#f6efe4] p-3 text-sm"><p>{d.date}</p><strong>{d.portions} porsiyon</strong><p>{d.portions ? STATUS_LABEL[d.status as keyof typeof STATUS_LABEL] ?? d.status : "Üretim yok"}</p></div>)}</div></div>)}
      </Panel>
      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl">H3 talep haritası (res {heatRes})</h2>
          <div className="flex gap-2 text-sm">
            <Link href="/admin?res=8" className={heatRes === 8 ? "font-semibold underline" : "underline"}>res 8</Link>
            <Link href="/admin?res=7" className={heatRes === 7 ? "font-semibold underline" : "underline"}>res 7</Link>
          </div>
        </div>
        <p className="text-sm">{heatRes === 8 ? "Kırmızı: kapsanan talep · sarı: kapsama dışı · çizgiler: hizmet alanları" : "Şehir çözünürlüğü: hücredeki kullanıcı sayısı."}</p>
        <HexMap layers={layers} readOnly />
        <div className="grid gap-3 sm:grid-cols-3"><Stat label="Talep hücresi" value={heatRes === 7 ? heat.data.length : map.stats.cells}/><Stat label="Kapsama dışı kullanıcı" value={map.stats.usersInGap}/><Stat label="Bekleme listesi" value={map.stats.waitlist}/></div>
      </Panel>
      <Panel className="space-y-3"><h2 className="font-[family-name:var(--font-display)] text-xl">Hesaplar ({accounts.data.length})</h2><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>E-posta</th><th>Rol</th><th>Son giriş</th></tr></thead><tbody>{accounts.data.map(a => <tr key={a.id} className="border-t border-[#e6d5c3]"><td className="py-2 pr-3">{a.email}</td><td className="pr-3">{a.role}</td><td>{a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) : "—"}</td></tr>)}</tbody></table></div></Panel>
    </div>
  );
}
