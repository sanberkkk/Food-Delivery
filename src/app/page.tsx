import Link from "next/link";
import { dishAllergens } from "@/lib/catalog";
import { nearestHub } from "@/lib/optimize";
import { loadStore } from "@/lib/store";

export default function Home() {
  const store = loadStore();
  const assigned = store.plan?.assignments.filter((item) => item.dishId).length ?? 0;
  const uncovered = store.plan?.uncoveredUserIds.length ?? store.users.filter((user) => !nearestHub(user, store.hubs)).length;

  return (
    <main className="space-y-8">
      <section className="rounded-3xl bg-[#2b1c12] px-8 py-10 text-[#f6efe4]">
        <p className="text-sm uppercase tracking-[0.2em] text-[#d4a054]">Prototip · Ankara</p>
        <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-display)] text-4xl leading-tight md:text-5xl">
          Tercihleri topla, menüyü küçült, üretimi planla.
        </h1>
        <p className="mt-4 max-w-2xl text-[#e6d5c3]">
          YemekKapımda, klasik anlık sipariş uygulaması değil. Haftalık ev yemeği aboneliği:
          alerjenleri zorunlu kısıt, beğenileri puan, coğrafyayı H3 hücre ID’sine çeviriyoruz.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          ["Kullanıcı", String(store.users.length)],
          ["Hub", String(store.hubs.length)],
          ["Bu hafta atanan", String(assigned)],
          ["Hub’sız talep", String(uncovered)],
        ].map(([label, value]) => (
          <article key={label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#e6d5c3]">
            <p className="text-xs uppercase tracking-wide text-[#7a6456]">{label}</p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-3xl">{value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card
          href="/harita"
          title="01 · Coğrafi katman"
          body="Ankara talebi H3 res 8 hücrelerinde. Sincan gibi yoğun ama kapsanmayan bölgeler hub aranacak alan."
        />
        <Card
          href="/tercihler"
          title="02 · Alerjen + tercih"
          body="Mantıyı sevmemek ile yoğurda alerjim var ayrı katmanlarda. Yemek alerjenleri malzemeden türetilir."
        />
        <Card
          href="/mutfak"
          title="03 · Menü optimizasyonu"
          body="Her hub için az çeşit, yüksek memnuniyet. Çıktı: porsiyon listesi ve kullanıcı ataması."
        />
      </section>

      <section className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
        <h2 className="font-[family-name:var(--font-display)] text-2xl">Anadolu ev yemekleri</h2>
        <p className="mt-1 text-sm text-[#7a6456]">
          Alerjenler elle girilmez; malzeme listesinden otomatik çıkar.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {store.dishes.map((dish) => (
            <div key={dish.id} className="rounded-2xl bg-[#f6efe4] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{dish.name}</p>
                  <p className="text-sm text-[#7a6456]">{dish.description}</p>
                </div>
                <span className="text-xs text-[#6b7f3b]">{dish.region}</span>
              </div>
              <p className="mt-2 text-xs text-[#b23a2f]">
                {dishAllergens(dish).join(", ") || "belirgin alerjen yok"}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Card({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#e6d5c3]">
      <h2 className="font-[family-name:var(--font-display)] text-xl">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#5c4639]">{body}</p>
    </Link>
  );
}
