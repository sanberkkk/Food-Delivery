import { loadStore } from "@/lib/store";

export default function KitchenPage() {
  const store = loadStore();

  return (
    <main className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Mutfak / üretim emri</h1>
        <p className="mt-2 max-w-3xl text-[#5c4639]">
          Optimizasyonun somut çıktısı: her hub için az çeşit, porsiyon sayıları ve çapraz bulaşma
          bayrakları. Durum makinesi: DRAFT → LOCKED → OPTIMIZED → IN_PRODUCTION.
        </p>
      </div>

      {!store.plan ? (
        <p className="rounded-3xl bg-white p-8 ring-1 ring-[#e6d5c3]">
          Üretim emri yok. Önce haftalık modeli çalıştırın.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {store.plan.hubs.map((plan) => {
            const hub = store.hubs.find((item) => item.id === plan.hubId)!;
            return (
              <article key={plan.hubId} className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
                <p className="text-xs uppercase tracking-wide text-[#7a6456]">{hub.neighborhood}</p>
                <h2 className="font-[family-name:var(--font-display)] text-2xl">{hub.name}</h2>
                <p className="mt-1 text-sm text-[#5c4639]">
                  {plan.coveredUsers} porsiyon · {plan.dishIds.length} çeşit · ortalama puan{" "}
                  {plan.averageScore} · amaç {plan.objective}
                </p>
                <p className="mt-2 text-xs text-[#b23a2f]">
                  Bu mutfakta işlenen alerjenler: {hub.allergenFlags.join(", ")}
                </p>
                <ul className="mt-4 space-y-2">
                  {plan.dishIds.map((dishId) => {
                    const dish = store.dishes.find((item) => item.id === dishId);
                    return (
                      <li
                        key={dishId}
                        className="flex items-center justify-between rounded-2xl bg-[#f6efe4] px-4 py-3"
                      >
                        <span>{dish?.name}</span>
                        <span className="font-[family-name:var(--font-display)] text-2xl">
                          {plan.portions[dishId]}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      {store.plan && store.plan.uncoveredUserIds.length > 0 ? (
        <section className="rounded-3xl bg-[#fff6ea] p-6 ring-1 ring-[#e6d5c3]">
          <h2 className="font-[family-name:var(--font-display)] text-xl">Hub aranacak talep</h2>
          <p className="mt-1 text-sm text-[#5c4639]">
            {store.plan.uncoveredUserIds.length} kullanıcı mevcut halkaların dışında veya ağır
            alerji nedeniyle elendi. Endüstri mühendisliği tarafı burayı tesis yeri seçimi girdisi
            olarak kullanır.
          </p>
        </section>
      ) : null}
    </main>
  );
}
