"use client";

import { startTransition, useActionState, useState } from "react";
import { Check, SlideButton } from "@/components/ui";
import { savePreferences, type FormState } from "@/lib/v1/actions";
import type { Schemas } from "@/lib/v1/client-types";

type Props = {
  prefs: Schemas["Preferences"];
  allergens: Schemas["Allergen"][];
  dishes: Schemas["Dish"][];
  consent: Schemas["ConsentText"];
};

/** Onay kutusu ya da radyo düğmesini hap görünümünde saran etiket. */
const chip =
  "relative inline-flex cursor-pointer select-none items-center gap-2 rounded-full px-4 py-2.5 text-sm transition has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lime-strong has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";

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
      className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]"
    >
      <fieldset disabled={!prefs.editable || pending} className="contents">
        <div className="space-y-5">
          <section className="space-y-5 rounded-[2.5rem] bg-surface p-7">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold tracking-tight">Alerjenler</h2>
              <span className="text-sm text-muted">
                {selected.length ? `${selected.length} seçili` : "Türk Gıda Kodeksi · 14"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {allergens.map((a) => (
                <label key={a.id} className={`${chip} bg-surface-2 text-ink-2 hover:bg-surface-3`}>
                  <input
                    type="checkbox"
                    name="allergen"
                    value={a.id}
                    checked={selected.includes(a.id)}
                    onChange={(e) => setSelected((s) => (e.target.checked ? [...s, a.id] : s.filter((x) => x !== a.id)))}
                    className="sr-only"
                  />
                  {selected.includes(a.id) && <Check className="h-3.5 w-3.5 text-lime" />}
                  {a.name}
                </label>
              ))}
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-3xl bg-surface-2 p-4 has-[:disabled]:opacity-50">
              <span className="text-sm">
                <span className="block font-medium">Ağır alerji</span>
                <span className="text-ink-2">Anafilaksi riski: alerjeni mutfağında işleyen yerlerden de servis alma.</span>
              </span>
              <span className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-line-strong transition has-[:checked]:bg-ink">
                <input type="checkbox" name="severe" defaultChecked={prefs.severeAllergy} disabled={!needsConsent} className="peer sr-only" />
                <span className="absolute left-1 h-5 w-5 rounded-full bg-surface transition peer-checked:translate-x-5 peer-checked:bg-lime" />
              </span>
            </label>
          </section>

          {/* KVKK açık rızası alerjen seçiminden AYRI ve açıkça işaretlenmeli (önceden işaretli gelmez). */}
          <section className={`space-y-4 rounded-[2.5rem] p-7 text-sm ${needsConsent ? "bg-sand" : "bg-surface"}`}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-display text-xl font-semibold tracking-tight">KVKK açık rıza</p>
              <span className="text-xs text-muted">sürüm {consent.version}</span>
            </div>
            <p className="whitespace-pre-line leading-6 text-ink-2">{consent.text}</p>
            <input type="hidden" name="consentVersion" value={consent.version} />
            <label className="flex cursor-pointer items-start gap-3 rounded-3xl bg-surface p-4">
              <input type="checkbox" name="consent" defaultChecked={prefs.consent} className="peer sr-only" />
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-3 text-transparent transition peer-checked:bg-ink peer-checked:text-lime peer-focus-visible:ring-2 peer-focus-visible:ring-lime-strong">
                <Check className="h-3.5 w-3.5" />
              </span>
              <span>
                Alerji bilgimin yukarıdaki amaçla işlenmesine <strong className="font-medium">açık rıza veriyorum</strong>.
                <span className="text-muted">
                  {needsConsent ? " Alerji seçtiğin için gerekli." : " Rızayı kaldırırsan alerji bilgin silinir."}
                </span>
              </span>
            </label>
            {outdated && <p className="text-tomato-ink">Rıza metni güncellendi; alerjilerinin korunması için yeniden onayla.</p>}
          </section>
        </div>

        <section className="flex flex-col gap-5 rounded-[2.5rem] bg-surface p-7">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold tracking-tight">Beğeniler</h2>
            <span className="text-sm text-muted">1 hiç istemem · 5 çok severim</span>
          </div>
          <ul className="space-y-2">
            {dishes.map((d) => {
              const blocked = d.allergens.some((a) => selected.includes(a));
              const current = prefs.dishScores[d.id];
              return (
                <li key={d.id} className={`rounded-3xl bg-surface-2 p-4 ${blocked ? "opacity-50" : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className={`font-medium ${blocked ? "line-through" : ""}`}>{d.name}</p>
                      <p className="text-xs text-muted">
                        {blocked
                          ? "Alerjenin nedeniyle sana gelmez"
                          : d.allergens.length
                            ? d.allergens.map((a) => NAME[a] ?? a).join(", ")
                            : "Alerjen yok"}
                      </p>
                    </div>
                    <div role="radiogroup" aria-label={`${d.name} puanı`} className="flex gap-1">
                      {/* Boş = nötr (3); seçim kaldırılabilsin diye ayrı bir seçenek */}
                      <label className={`${chip} h-9 w-9 justify-center px-0 text-muted has-[:checked]:bg-surface-3 has-[:checked]:text-ink`} title="Puan yok (nötr)">
                        <input type="radio" name={`score-${d.id}`} value="" defaultChecked={current === undefined} className="sr-only" />–
                      </label>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <label key={n} className={`${chip} h-9 w-9 justify-center bg-surface px-0`}>
                          <input type="radio" name={`score-${d.id}`} value={n} defaultChecked={current === n} className="sr-only" />
                          {n}
                        </label>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto space-y-3">
            {state.error && <p role="alert" className="rounded-3xl bg-tomato-soft px-5 py-3 text-sm text-tomato-ink">{state.error}</p>}
            {state.ok && <p role="status" className="rounded-3xl bg-lime-soft px-5 py-3 text-sm text-lime-ink">{state.ok}</p>}
            <SlideButton type="submit" pending={pending} disabled={!prefs.editable || pending}>
              {pending ? "Kaydediliyor…" : "Tercihlerimi kaydet"}
            </SlideButton>
          </div>
        </section>
      </fieldset>
    </form>
  );
}
