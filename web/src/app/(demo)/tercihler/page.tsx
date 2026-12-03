import { ApiDown, PageHead, Panel, Pill } from "@/components/ui";
import { savePreferences } from "@/lib/actions";
import { api, tryApi } from "@/lib/api";
import { REASON_LABEL, allergenText } from "@/lib/labels";
import { demoUserId } from "@/lib/session";
import type { Catalog, UserProfile } from "@/lib/types";

export default async function PreferencesPage() {
  const userId = await demoUserId();
  const res = await tryApi(() =>
    Promise.all([api.get<UserProfile>(`/api/users/${encodeURIComponent(userId)}`), api.get<Catalog>("/api/catalog")]),
  );
  if (!res.ok) return <ApiDown error={res.error} />;
  const [{ user, hubPreview, editable }, catalog] = res.data;

  return (
    <main className="space-y-6">
      <PageHead title="Tercih ve alerjen katmanı">
        {user.name} · {user.neighborhood} · H3 r8 <code className="text-xs">{user.h3r8}</code>.{" "}
        {hubPreview.hubId
          ? `En yakın güvenli hub: ${hubPreview.hubId} (H3 mesafe ${hubPreview.distance}).`
          : REASON_LABEL[hubPreview.reason] ?? hubPreview.reason}
      </PageHead>

      {!editable && (
        <Panel className="border-l-4 border-[#d4a054] py-4">
          <p className="text-sm">
            Bu haftanın tercih penceresi kapandı (cut-off). Değişiklikler yalnızca hafta DRAFT durumundayken kaydedilir;
            menü yayınlandıktan sonra <strong>Haftalık menü</strong> sayfasından güvenli yemekler arasında değişim yapabilirsiniz.
          </p>
        </Panel>
      )}

      <form action={savePreferences.bind(null, user.id)} className="grid gap-6 md:grid-cols-[0.9fr_1.1fr]">
        <fieldset disabled={!editable} className="contents">
          <Panel>
            <h2 className="font-[family-name:var(--font-display)] text-xl">Alerjenler (zorunlu kısıt)</h2>
            <p className="mt-1 text-sm text-[#7a6456]">Türk Gıda Kodeksi’ndeki 14 alerjen. Seçilenler hiçbir koşulda tabağınıza gelmez.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {catalog.allergens.map((a) => (
                <label key={a.id} className="flex items-center gap-2 rounded-xl bg-[#f6efe4] px-3 py-2 text-sm">
                  <input type="checkbox" name="allergy" value={a.id} defaultChecked={user.allergies.includes(a.id)} />
                  {a.name}
                </label>
              ))}
            </div>
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" name="severe" defaultChecked={user.severe} className="mt-1" />
              <span>
                Ağır alerji (anafilaksi riski). Alerjeni işleyen hub mutfaklarından da servis almam; çapraz bulaşma riski olan
                hub’lar atlanır.
              </span>
            </label>
            <label className="mt-4 flex items-start gap-2 rounded-xl bg-[#fbf4e8] p-3 text-sm ring-1 ring-[#e6d5c3]">
              <input type="checkbox" name="consent" defaultChecked={user.allergies.length > 0} className="mt-1" />
              <span>
                <strong>KVKK açık rıza:</strong> alerji bilgimin yalnızca menü güvenliği amacıyla, şifreli olarak işlenmesini kabul
                ediyorum. (Özel nitelikli kişisel veri, m.6 — alerji seçiliyse zorunlu.)
              </span>
            </label>
          </Panel>

          <Panel>
            <h2 className="font-[family-name:var(--font-display)] text-xl">Beğeniler (puan)</h2>
            <p className="mt-1 text-sm text-[#7a6456]">1 = hiç istemem, 5 = çok severim. Boş bırakılan yemek nötr sayılır.</p>
            <div className="mt-4 space-y-2">
              {catalog.dishes.map((dish) => {
                const blocked = dish.allergens.some((a) => user.allergies.includes(a));
                return (
                  <div key={dish.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f6efe4] px-3 py-2 text-sm">
                    <span>
                      {dish.name}
                      <span className="ml-2 text-xs text-[#7a6456]">{allergenText(dish.allergens)}</span>
                      {blocked && <span className="ml-2"><Pill tone="bad">size uygun değil</Pill></span>}
                    </span>
                    <select
                      name={`like-${dish.id}`}
                      defaultValue={user.likes[dish.id]?.toString() ?? ""}
                      className="rounded-full border border-[#e6d5c3] bg-white px-2 py-1"
                    >
                      <option value="">—</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
            <button className="mt-5 rounded-full bg-[#2b1c12] px-5 py-2 text-white disabled:bg-[#cbb9a8]">Kaydet</button>
          </Panel>
        </fieldset>
      </form>
    </main>
  );
}
