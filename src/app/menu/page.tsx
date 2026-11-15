import { swapDish } from "@/lib/actions";
import { isSafeForUser } from "@/lib/optimize";
import { loadStore } from "@/lib/store";

export default function MenuPage() {
  const store = loadStore();
  const user = store.users.find((item) => item.id === store.demoUserId) ?? store.users[0]!;
  const assignment = store.plan?.assignments.find((item) => item.userId === user.id);
  const hub = store.hubs.find((item) => item.id === assignment?.hubId);
  const hubPlan = store.plan?.hubs.find((item) => item.hubId === hub?.id);
  const assignedDish = store.dishes.find((dish) => dish.id === assignment?.dishId);

  return (
    <main className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Haftalık menü</h1>
        <p className="mt-2 max-w-3xl text-[#5c4639]">
          {store.weekLabel}. Optimizasyon her kullanıcıya tam bir yemek atar. Değişim penceresinde
          sadece o hub’ın menüsündeki uygun yemekler arasında geçiş yapılabilir; çeşit sayısı artmaz.
        </p>
      </div>

      {!store.plan ? (
        <p className="rounded-3xl bg-white p-8 ring-1 ring-[#e6d5c3]">
          Henüz menü yok. Üst çubuktan “Haftalık optimizasyonu çalıştır” deyin.
        </p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
            <p className="text-xs uppercase tracking-wide text-[#7a6456]">{user.name}</p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl">
              {assignedDish?.name ?? "Atama yok"}
            </h2>
            <p className="mt-2 text-sm text-[#5c4639]">
              {assignedDish?.description ?? assignment?.reason}
            </p>
            <p className="mt-4 text-sm">
              Hub: {hub?.name ?? "—"} · Puan: {assignment?.score ?? "—"}
            </p>
          </section>

          <section className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
            <h2 className="font-[family-name:var(--font-display)] text-xl">Değişim penceresi</h2>
            <div className="mt-4 space-y-2">
              {hub && hubPlan
                ? store.dishes
                    .filter((dish) => hubPlan.dishIds.includes(dish.id))
                    .map((dish) => {
                      const safe = isSafeForUser(user, dish, hub);
                      return (
                        <form
                          key={dish.id}
                          action={async () => {
                            "use server";
                            await swapDish(user.id, dish.id);
                          }}
                          className="flex items-center justify-between rounded-2xl bg-[#f6efe4] px-3 py-2"
                        >
                          <span>
                            {dish.name}
                            {!safe ? (
                              <span className="ml-2 text-xs text-[#b23a2f]">alerjen</span>
                            ) : null}
                          </span>
                          <button
                            disabled={!safe || dish.id === assignedDish?.id}
                            className="rounded-full bg-[#2b1c12] px-3 py-1 text-xs text-white disabled:bg-[#cbb9a8]"
                          >
                            Bunu iste
                          </button>
                        </form>
                      );
                    })
                : "Bu kullanıcı bir huba bağlı değil."}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
