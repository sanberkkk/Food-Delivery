import Link from "next/link";
import { BarStat, FloatChip, Plate, Ring, SegmentProgress, SlideLink } from "@/components/ui";
import { Brand } from "@/components/v1/Brand";
import { api, tryApi } from "@/lib/api";
import type { MapData } from "@/lib/types";
import { unwrap, v1 } from "@/lib/v1/client";
import { HOME_BY_ROLE, session } from "@/lib/v1/session";

// Ana sayfa: girişsiz, bilgi amaçlı tanıtım sayfası. Veriler açık uçlardan gelir; API kapalıysa ilgili
// bölüm gizlenir, sayfa yine açılır. Eski demo (sunum ekranı) /demo adresinde.
export const dynamic = "force-dynamic";

async function optional<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

const STEPS = [
  ["Adresini seç", "Haritada evini işaretle; seni en yakın mahalle mutfağına bağlayalım."],
  ["Tercihlerini gir", "Alerjilerini ve sevdiğin yemekleri işaretle, hafta içi günlerini seç."],
  ["Perşembe akşamı menün hazır", "Tercih penceresi kapanınca mutfağın menüsü herkesin tercihine göre planlanır."],
  ["Hafta içi her gün kapında", "Menü yayınlanınca bir günün yemeğini o günün diğer seçenekleriyle değiştirebilirsin."],
] as const;

export default async function Landing() {
  const s = await session();
  const [dishes, allergens, map] = await Promise.all([
    optional(() => unwrap(v1.GET("/dishes", { cache: "no-store" }))),
    optional(() => unwrap(v1.GET("/allergens", { cache: "no-store" }))),
    tryApi(() => api.get<MapData>("/api/geo/map")),
  ]);
  const allergenName = Object.fromEntries((allergens ?? []).map((a) => [a.id, a.name]));
  const hubs = map.ok ? map.data.hubs : [];
  const home = s ? (HOME_BY_ROLE[s.role] ?? "/app") : null;
  const allergenCount = allergens?.length || 14;
  const dishCount = dishes?.length ?? 0;

  return (
    <>
      <header className="sticky top-0 z-20 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Brand />
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            <a href="#nasil" className="hidden rounded-full px-4 py-2 text-ink-2 hover:bg-surface md:inline-block">Nasıl çalışır</a>
            <a href="#guven" className="hidden rounded-full px-4 py-2 text-ink-2 hover:bg-surface md:inline-block">Alerji güvenliği</a>
            {dishCount > 0 && <a href="#yemekler" className="hidden rounded-full px-4 py-2 text-ink-2 hover:bg-surface md:inline-block">Yemekler</a>}
            {hubs.length > 0 && <a href="#bolgeler" className="hidden rounded-full px-4 py-2 text-ink-2 hover:bg-surface md:inline-block">Bölgeler</a>}
            {home ? (
              <Link href={home} className="ml-2 rounded-full bg-ink px-5 py-2 text-white">Hesabıma git</Link>
            ) : (
              <>
                <Link href="/giris" className="ml-2 rounded-full px-4 py-2 hover:bg-surface">Giriş</Link>
                <Link href="/kayit" className="rounded-full bg-ink px-5 py-2 text-white">Kayıt ol</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pb-16">
        {/* ---------------------------------------------------------------- hero */}
        <section className="grid items-stretch gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="animate-rise flex flex-col justify-between gap-10 rounded-[2.5rem] bg-surface p-8 md:p-12">
            <div>
              <SegmentProgress total={4} done={1} label="Tanıtım" />
              <h1 className="mt-10 font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-7xl">
                Ev yemekleri,{" "}
                <span className="relative top-[-0.15em] inline-flex items-center gap-2 rounded-full bg-surface-3 py-1.5 pl-1.5 pr-4 align-middle text-sm font-normal tracking-normal text-muted md:text-base">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-lime text-base">🥗</span>
                  Hoş geldin
                </span>
                <br />
                senin yolunla,
                <br />
                her gün.
              </h1>
              <p className="mt-6 max-w-md text-lg text-ink-2">
                Mahallendeki mutfakta, senin tercihlerine göre planlanır. Alerjin varsa o yemek sana asla gelmez.
              </p>
            </div>
            <div className="max-w-md space-y-4">
              <SlideLink href={home ?? "/kayit"}>{home ? "Hesabıma git" : "Hemen başla"}</SlideLink>
              {!home && (
                <p className="text-center text-sm text-muted">
                  Zaten hesabın var mı?{" "}
                  <Link href="/giris" className="font-medium text-ink">
                    Giriş yap
                  </Link>
                </p>
              )}
            </div>
          </div>

          <div className="relative min-h-[420px] overflow-hidden rounded-[2.5rem] bg-sand">
            <Plate className="absolute -bottom-16 -right-10 w-[115%] max-w-[620px]" />
            <FloatChip className="absolute left-8 top-10">{dishCount || 16} yöresel yemek</FloatChip>
            <FloatChip className="absolute right-8 top-24">{allergenCount} alerjen kontrolü</FloatChip>
            <FloatChip className="absolute bottom-10 left-10">Haftada 5 gün</FloatChip>
          </div>
        </section>

        {/* ---------------------------------------------------------------- nasıl çalışır */}
        <section id="nasil" className="scroll-mt-24 rounded-[2.5rem] bg-surface p-8 md:p-12">
          <h2 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">Nasıl çalışır?</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="rounded-3xl bg-surface-2 p-6">
                <SegmentProgress total={4} done={i + 1} label={`Adım ${i + 1}`} />
                <p className="mt-6 text-sm text-muted">Adım {i + 1}</p>
                <h3 className="mt-1 text-lg font-medium leading-snug">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-2">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------------------------------------------------------------- güven */}
        <section id="guven" className="grid scroll-mt-24 gap-6 lg:grid-cols-2">
          <div className="rounded-[2.5rem] bg-lime-soft p-8 md:p-10">
            <h2 className="font-display text-4xl font-semibold tracking-tight">Alerji bir tercih değil, kural.</h2>
            <div className="mt-8 flex flex-wrap items-center gap-8">
              <Ring value={allergenCount} max={allergenCount}>
                <p className="font-display text-4xl font-semibold tracking-tight">{allergenCount}</p>
                <p className="text-xs text-lime-ink">alerjen</p>
              </Ring>
              <div className="space-y-4">
                <BarStat value="3" label="kontrol katmanı" color="lime" />
                <BarStat value="0" label="elle etiket" color="honey" />
                <BarStat value="%100" label="şifreli sağlık verisi" color="tomato" />
              </div>
            </div>
          </div>
          <ul className="grid gap-4">
            {[
              ["Malzemeden türetilir", "Bir yemeğin alerjenleri elle yazılmaz; içindeki malzemelerden otomatik çıkar. Unutulan etiket olmaz."],
              ["Çapraz bulaşmaya karşı", "Ağır alerjin varsa, o alerjeni mutfağında işleyen yerlerden de yemek gönderilmez."],
              ["Verin korunur", "Alerji bilgin sağlık verisidir (KVKK). Açık rızanla, şifreli saklanır; rızanı geri çekersen silinir."],
            ].map(([title, body]) => (
              <li key={title} className="flex gap-4 rounded-3xl bg-surface p-6">
                <span className="mt-1 h-10 w-1.5 shrink-0 rounded-full bg-lime-strong" />
                <span>
                  <span className="block text-lg font-medium">{title}</span>
                  <span className="mt-1 block text-sm leading-6 text-ink-2">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------------------------------------------------------------- yemekler */}
        {dishes && dishCount > 0 && (
          <section id="yemekler" className="scroll-mt-24 rounded-[2.5rem] bg-surface p-8 md:p-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">Mutfaklarımızdan</h2>
              <p className="text-sm text-muted">{dishCount} yöresel yemek · haftalık menüler bunlardan seçilir</p>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {dishes.map((d) => (
                <article key={d.id} className="rounded-3xl bg-surface-2 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-medium">{d.name}</h3>
                    {d.region && <span className="shrink-0 rounded-full bg-surface px-3 py-1 text-xs text-muted">{d.region}</span>}
                  </div>
                  {d.description && <p className="mt-1 text-sm text-ink-2">{d.description}</p>}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {d.allergens.length ? (
                      d.allergens.map((a) => (
                        <span key={a} className="rounded-full bg-tomato-soft px-2.5 py-0.5 text-xs text-tomato-ink">
                          {allergenName[a] ?? a}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-full bg-lime-soft px-2.5 py-0.5 text-xs text-lime-ink">Belirgin alerjen yok</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ---------------------------------------------------------------- bölgeler */}
        {hubs.length > 0 && (
          <section id="bolgeler" className="scroll-mt-24 rounded-[2.5rem] bg-sand p-8 md:p-12">
            <h2 className="font-display text-4xl font-semibold tracking-tight">Hizmet verdiğimiz bölgeler</h2>
            <ul className="mt-6 flex flex-wrap gap-2">
              {hubs.map((h) => (
                <li key={h.id}>
                  <FloatChip>
                    <span className="h-2 w-2 rounded-full bg-lime-strong" /> {h.name}
                    <span className="font-normal text-muted">· {h.neighborhood} ve çevresi</span>
                  </FloatChip>
                </li>
              ))}
            </ul>
            <p className="mt-6 max-w-2xl text-ink-2">
              Bölgen listede yok mu? Yine de kayıt ol: bekleme listesine alınırsın. Bir bölgede yeterli talep oluştuğunda oraya yeni
              mutfak açıyoruz ve sana haber veriyoruz.
            </p>
          </section>
        )}

        {/* ---------------------------------------------------------------- çağrı */}
        {!home && (
          <section className="grid items-center gap-6 rounded-[2.5rem] bg-ink p-8 text-white md:grid-cols-[1fr_380px] md:p-12">
            <p className="font-display text-3xl font-semibold tracking-tight md:text-4xl">Bu haftanın menüsüne katılmak için kayıt ol.</p>
            <SlideLink href="/kayit" tone="light">
              Hemen başla
            </SlideLink>
          </section>
        )}
      </main>

      <footer>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-muted">
          <span>© {new Date().getFullYear()} YemekKapımda · Anadolu’dan ev yemeği aboneliği</span>
          <span className="flex gap-4">
            <Link href="/giris" className="hover:text-ink">Giriş</Link>
            <Link href="/demo" className="hover:text-ink">Demo ekranı</Link>
          </span>
        </div>
      </footer>
    </>
  );
}
