import { savePreferences } from "@/lib/actions";
import { dishAllergens } from "@/lib/catalog";
import { nearestHub } from "@/lib/optimize";
import { loadStore } from "@/lib/store";
import type { AllergenId } from "@/lib/types";

export default function PreferencesPage() {
  const store = loadStore();
  const user = store.users.find((item) => item.id === store.demoUserId) ?? store.users[0]!;
  const hub = nearestHub(user, store.hubs);

  return (
    <main className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Tercih ve alerjen katmanı</h1>
        <p className="mt-2 max-w-3xl text-[#5c4639]">
          {user.name} · {user.neighborhood}.{" "}
          {hub
            ? `En yakın güvenli hub: ${hub.hub.name} (H3 mesafe ${hub.distance}).`
            : "Bu kullanıcı hiçbir hub halkasında değil veya ağır alerji çapraz bulaşma yüzünden elendi."}
        </p>
      </div>

      <form
        action={async (data) => {
          "use server";
          const allergies = data.getAll("allergy") as AllergenId[];
          const likes: Record<string, number> = {};
          for (const dish of store.dishes) {
            likes[dish.id] = Number(data.get(`like-${dish.id}`) || 3);
          }
          await savePreferences({
            userId: user.id,
            allergies,
            severeAllergy: data.get("severe") === "on",
            likes,
          });
        }}
        className="grid gap-6 md:grid-cols-[1.1fr_0.9fr]"
      >
        <section className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
          <h2 className="font-[family-name:var(--font-display)] text-xl">Zorunlu kısıt: alerjenler</h2>
          <p className="mt-1 text-sm text-[#7a6456]">KVKK notu: alerji sağlık verisidir, prototipte ayrı işaretlenir.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {store.allergens.map((allergen) => (
              <label key={allergen.id} className="flex items-center gap-2 rounded-xl bg-[#f6efe4] px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  name="allergy"
                  value={allergen.id}
                  defaultChecked={user.allergies.includes(allergen.id)}
                />
                {allergen.name}
              </label>
            ))}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" name="severe" defaultChecked={user.severeAllergy} />
            Ağır alerji — bu alerjeni işleyen huba atanmasın
          </label>
        </section>

        <section className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
          <h2 className="font-[family-name:var(--font-display)] text-xl">Beğeni puanı (1–5)</h2>
          <div className="mt-4 space-y-3">
            {store.dishes.map((dish) => (
              <label key={dish.id} className="grid grid-cols-[1fr_auto] items-center gap-3 text-sm">
                <span>
                  {dish.name}
                  <span className="ml-2 text-xs text-[#b23a2f]">
                    {dishAllergens(dish).join(", ") || "temiz"}
                  </span>
                </span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  name={`like-${dish.id}`}
                  defaultValue={user.likes[dish.id] ?? 3}
                  className="w-16 rounded-lg border border-[#e6d5c3] px-2 py-1"
                />
              </label>
            ))}
          </div>
          <button className="mt-5 rounded-full bg-[#2b1c12] px-4 py-2 text-sm text-white">
            Tercihleri kaydet
          </button>
        </section>
      </form>
    </main>
  );
}
