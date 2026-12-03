"use client";

import { startTransition, useActionState, useState } from "react";
import { savePreferences, type FormState } from "@/lib/v1/actions";
import type { Schemas } from "@/lib/v1/client-types";

type Props = {
  prefs: Schemas["Preferences"];
  allergens: Schemas["Allergen"][];
  dishes: Schemas["Dish"][];
  consent: Schemas["ConsentText"];
};

export function PreferencesForm({ prefs, allergens, dishes, consent }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePreferences, {});
  const [selected, setSelected] = useState<string[]>(prefs.allergens);
  const NAME = Object.fromEntries(allergens.map((a) => [a.id, a.name]));
  const needsConsent = selected.length > 0;
  const outdated = prefs.allergens.length > 0 && !prefs.consent;

  return (
    <form
      // action={...} yerine onSubmit: React 19 başarılı action sonrası formu sıfırlar ve kutular eski
      // değerlere döner; burada kullanıcının kaydettiği seçim ekranda kalsın.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid gap-6 md:grid-cols-[0.9fr_1.1fr]"
    >
      <fieldset disabled={!prefs.editable || pending} className="contents">
        <section className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl">Alerjenler</h2>
            <p className="mt-1 text-sm text-[#7a6456]">Türk Gıda Kodeksi’ndeki 14 alerjen.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {allergens.map((a) => (
              <label key={a.id} className="flex items-center gap-2 rounded-xl bg-[#f6efe4] px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  name="allergen"
                  value={a.id}
                  checked={selected.includes(a.id)}
                  onChange={(e) => setSelected((s) => (e.target.checked ? [...s, a.id] : s.filter((x) => x !== a.id)))}
                />
                {a.name}
              </label>
            ))}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="severe" defaultChecked={prefs.severeAllergy} disabled={!needsConsent} className="mt-1" />
            <span>
              Ağır alerji (anafilaksi riski). Alerjeni <em>mutfağında işleyen</em> hub’lardan da servis almam.
            </span>
          </label>

          {/* KVKK açık rızası alerjen seçiminden AYRI ve açıkça işaretlenmeli (önceden işaretli gelmez). */}
          <div className={`rounded-2xl p-4 text-sm ring-1 ${needsConsent ? "bg-[#fbf4e8] ring-[#d4a054]" : "bg-[#f6efe4] ring-[#e6d5c3]"}`}>
            <p className="font-medium">KVKK açık rıza — sağlık verisi</p>
            <p className="mt-2 whitespace-pre-line text-[#5c4639]">{consent.text}</p>
            <p className="mt-2 text-xs text-[#7a6456]">Metin sürümü: {consent.version}</p>
            <input type="hidden" name="consentVersion" value={consent.version} />
            <label className="mt-3 flex items-start gap-2">
              <input type="checkbox" name="consent" defaultChecked={prefs.consent} className="mt-1" />
              <span>
                Alerji bilgimin yukarıdaki amaçla işlenmesine <strong>açık rıza veriyorum</strong>.
                {needsConsent ? " (Alerji seçtiğiniz için gerekli.)" : " Rızayı kaldırırsanız alerji bilginiz silinir."}
              </span>
            </label>
            {outdated && (
              <p className="mt-2 text-[#8c2a21]">Rıza metni güncellendi; alerjilerinizin korunması için yeniden onaylayın.</p>
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl">Beğeniler</h2>
            <p className="mt-1 text-sm text-[#7a6456]">1 = hiç istemem, 5 = çok severim. Boş bırakılan yemek nötr (3) sayılır.</p>
          </div>
          <div className="space-y-2">
            {dishes.map((d) => {
              const blocked = d.allergens.some((a) => selected.includes(a));
              return (
                <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f6efe4] px-3 py-2 text-sm">
                  <span className={blocked ? "text-[#a08b7c] line-through" : ""}>
                    {d.name}
                    <span className="ml-2 text-xs text-[#7a6456] no-underline">
                      {d.allergens.length ? d.allergens.map((a) => NAME[a] ?? a).join(", ") : "alerjen yok"}
                    </span>
                  </span>
                  <select
                    name={`score-${d.id}`}
                    defaultValue={prefs.dishScores[d.id]?.toString() ?? ""}
                    aria-label={`${d.name} puanı`}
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
          {state.error && <p role="alert" className="rounded-xl bg-[#f3d3cf] px-3 py-2 text-sm text-[#8c2a21]">{state.error}</p>}
          {state.ok && <p role="status" className="rounded-xl bg-[#e3ead2] px-3 py-2 text-sm text-[#4c5c26]">{state.ok}</p>}
          <button className="rounded-full bg-[#2b1c12] px-5 py-2 text-white disabled:bg-[#cbb9a8]">
            {pending ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </section>
      </fieldset>
    </form>
  );
}
