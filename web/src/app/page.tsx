import Link from "next/link";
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

export default async function Landing() {
  const s = await session();
  const [dishes, allergens, map] = await Promise.all([
    optional(() => unwrap(v1.GET("/dishes", { cache: "no-store" }))),
    optional(() => unwrap(v1.GET("/allergens", { cache: "no-store" }))),
    tryApi(() => api.get<MapData>("/api/geo/map")),
  ]);
  const allergenName = Object.fromEntries((allergens ?? []).map((a) => [a.id, a.name]));
  const hubs = map.ok ? map.data.hubs : [];

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-[#e6d5c3] bg-[#f6efe4]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#b23a2f] text-sm font-semibold text-white">YK</span>
            <span className="font-[family-name:var(--font-display)] text-lg">YemekKapımda</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            <a href="#nasil" className="rounded-full px-3 py-1.5 hover:bg-[#efe2d2]">Nasıl çalışır</a>
            <a href="#guven" className="rounded-full px-3 py-1.5 hover:bg-[#efe2d2]">Alerji güvenliği</a>
            {dishes && dishes.length > 0 && <a href="#yemekler" className="rounded-full px-3 py-1.5 hover:bg-[#efe2d2]">Yemekler</a>}
            {hubs.length > 0 && <a href="#bolgeler" className="rounded-full px-3 py-1.5 hover:bg-[#efe2d2]">Bölgeler</a>}
            {s ? (
              <Link href={HOME_BY_ROLE[s.role] ?? "/app"} className="ml-2 rounded-full bg-[#2b1c12] px-4 py-1.5 text-white">
                Hesabıma git
              </Link>
            ) : (
              <>
                <Link href="/giris" className="ml-2 rounded-full px-3 py-1.5 hover:bg-[#efe2d2]">Giriş</Link>
                <Link href="/kayit" className="rounded-full bg-[#b23a2f] px-4 py-1.5 text-white">Kayıt ol</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-4 py-10">
        <section className="rounded-3xl bg-[#2b1c12] px-8 py-14 text-[#f6efe4] md:px-14">
          <p className="text-sm uppercase tracking-[0.2em] text-[#d4a054]">Haftalık ev yemeği aboneliği · İstanbul</p>
          <h1 className="mt-4 max-w-3xl font-[family-name:var(--font-display)] text-4xl leading-tight md:text-6xl">
            Anadolu’nun ev yemekleri, her gün kapında.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-[#e6d5c3]">
            Mahallene en yakın mutfakta, senin tercihlerine göre planlanır. Alerjin varsa o yemek sana asla gelmez.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={s ? HOME_BY_ROLE[s.role] ?? "/app" : "/kayit"} className="rounded-full bg-[#b23a2f] px-6 py-3 font-medium text-white">
              {s ? "Hesabıma git" : "Hemen kayıt ol"}
            </Link>
            <a href="#nasil" className="rounded-full px-6 py-3 ring-1 ring-[#e6d5c3]/40 hover:bg-white/10">Nasıl çalışır?</a>
          </div>
        </section>

        <section id="nasil" className="scroll-mt-24">
          <h2 className="font-[family-name:var(--font-display)] text-3xl">Nasıl çalışır?</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-4">
            {[
              ["Adresini seç", "Haritada evini işaretle; seni en yakın mahalle mutfağına bağlayalım."],
              ["Tercihlerini gir", "Alerjilerini ve sevdiğin yemekleri işaretle. Hangi hafta içi günler yemek istediğini seç."],
              ["Perşembe akşamı menün hazır", "Tercih penceresi kapanınca mutfağın haftalık menüsü herkesin tercihine göre planlanır."],
              ["Hafta içi her gün kapında", "Menü yayınlanınca bir günün yemeğini o günün diğer seçenekleriyle değiştirebilirsin."],
            ].map(([title, body], i) => (
              <li key={title} className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
                <span className="font-[family-name:var(--font-display)] text-3xl text-[#b23a2f]">{i + 1}</span>
                <h3 className="mt-2 font-medium">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#5c4639]">{body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-[#7a6456]">
            Neden haftalık? Mutfak ne kadar yemek pişireceğini önceden bilir; israf azalır, fiyat makul kalır.
          </p>
        </section>

        <section id="guven" className="grid scroll-mt-24 gap-6 md:grid-cols-3">
          <div className="md:col-span-1">
            <h2 className="font-[family-name:var(--font-display)] text-3xl">Alerji güvenliği</h2>
            <p className="mt-3 text-[#5c4639]">Alerji bir tercih değil, kuraldır. Menü planlanırken üç katmanda kontrol edilir.</p>
          </div>
          <ul className="grid gap-4 md:col-span-2 md:grid-cols-3">
            <Feature title="Malzemeden türetilir">
              Bir yemeğin alerjenleri elle yazılmaz; içindeki malzemelerden otomatik çıkar. Unutulan etiket olmaz.
            </Feature>
            <Feature title="Çapraz bulaşmaya karşı">
              Ağır alerjin varsa, o alerjeni mutfağında işleyen yerlerden de yemek gönderilmez.
            </Feature>
            <Feature title="Verin korunur">
              Alerji bilgin sağlık verisidir (KVKK). Açık rızanla, şifreli saklanır; rızanı geri çekersen silinir.
            </Feature>
          </ul>
        </section>

        {dishes && dishes.length > 0 && (
          <section id="yemekler" className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-[family-name:var(--font-display)] text-3xl">Mutfaklarımızdan</h2>
              <p className="text-sm text-[#7a6456]">{dishes.length} yöresel yemek · haftalık menüler bunlardan seçilir</p>
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {dishes.map((d) => (
                <article key={d.id} className="rounded-2xl bg-white p-4 ring-1 ring-[#e6d5c3]">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-medium">{d.name}</h3>
                    {d.region && <span className="shrink-0 text-xs text-[#6b7f3b]">{d.region}</span>}
                  </div>
                  {d.description && <p className="mt-1 text-sm text-[#7a6456]">{d.description}</p>}
                  <p className="mt-2 text-xs text-[#b23a2f]">
                    {d.allergens.length ? `İçerir: ${d.allergens.map((a) => allergenName[a] ?? a).join(", ")}` : "Belirgin alerjen yok"}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {hubs.length > 0 && (
          <section id="bolgeler" className="scroll-mt-24 rounded-3xl bg-white p-8 ring-1 ring-[#e6d5c3]">
            <h2 className="font-[family-name:var(--font-display)] text-3xl">Hizmet verdiğimiz bölgeler</h2>
            <ul className="mt-5 flex flex-wrap gap-2">
              {hubs.map((h) => (
                <li key={h.id} className="rounded-full bg-[#e3ead2] px-4 py-2 text-[#4c5c26]">
                  {h.name} <span className="text-sm text-[#6b7f3b]">· {h.neighborhood} ve çevresi</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 max-w-2xl text-[#5c4639]">
              Bölgen listede yok mu? Yine de kayıt ol: bekleme listesine alınırsın. Bir bölgede yeterli talep oluştuğunda oraya yeni
              mutfak açıyoruz ve sana haber veriyoruz.
            </p>
          </section>
        )}

        {!s && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#b23a2f] px-8 py-10 text-white">
            <p className="font-[family-name:var(--font-display)] text-2xl md:text-3xl">Bu haftanın menüsüne katılmak için kayıt ol.</p>
            <Link href="/kayit" className="rounded-full bg-white px-6 py-3 font-medium text-[#b23a2f]">Kayıt ol</Link>
          </section>
        )}
      </main>

      <footer className="border-t border-[#e6d5c3]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-[#7a6456]">
          <span>© {new Date().getFullYear()} YemekKapımda · Anadolu’dan ev yemeği aboneliği</span>
          <span className="flex gap-4">
            <Link href="/giris" className="hover:underline">Giriş</Link>
            <Link href="/demo" className="hover:underline">Demo ekranı</Link>
          </span>
        </div>
      </footer>
    </>
  );
}

function Feature({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
      <h3 className="font-medium">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-[#5c4639]">{children}</p>
    </li>
  );
}
