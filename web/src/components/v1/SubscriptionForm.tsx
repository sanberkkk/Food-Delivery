"use client";

import { startTransition, useActionState, useState } from "react";
import { Pill, SlideButton } from "@/components/ui";
import { saveSubscription, type FormState } from "@/lib/v1/actions";
import type { Schemas } from "@/lib/v1/client-types";

const DAYS = [
  { id: "MON", short: "Pzt", label: "Pazartesi" },
  { id: "TUE", short: "Sal", label: "Salı" },
  { id: "WED", short: "Çar", label: "Çarşamba" },
  { id: "THU", short: "Per", label: "Perşembe" },
  { id: "FRI", short: "Cum", label: "Cuma" },
] as const;

type Day = Schemas["Subscription"]["days"][number];
const STATUS = { ACTIVE: "Aktif", UNPAID: "Ödenmemiş", CANCELED: "İptal edildi", NONE: "Abonelik yok" };

export function SubscriptionForm({ subscription }: { subscription: Schemas["Subscription"] }) {
  const [selected, setSelected] = useState<Day[]>(subscription.days);
  const [state, action, pending] = useActionState<FormState, FormData>(saveSubscription, {});
  const [showMessage, setShowMessage] = useState(false);
  const editable = subscription.editable && !pending;
  const ordered = DAYS.map((d) => d.id).filter((id) => selected.includes(id));

  const change = (next: Day[]) => {
    setShowMessage(false);
    setSelected(next);
  };
  // Sayaçtaki − / +: son seçili günü çıkarır, ilk boş günü ekler.
  const minus = () => ordered.length > 1 && change(selected.filter((d) => d !== ordered[ordered.length - 1]));
  const plus = () => {
    const free = DAYS.find((d) => !selected.includes(d.id));
    if (free) change([...selected, free.id]);
  };

  return (
    <form
      className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setShowMessage(true);
        startTransition(() => action(data));
      }}
    >
      <section className="space-y-6 rounded-[2.5rem] bg-surface p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold tracking-tight">Teslimat günleri</h2>
          <Pill tone={subscription.status === "ACTIVE" ? "ok" : "warn"}>{STATUS[subscription.status]}</Pill>
        </div>
        <fieldset disabled={!editable} className="grid grid-cols-5 gap-2 disabled:opacity-60">
          <legend className="sr-only">Teslimat günleri</legend>
          {DAYS.map((day) => (
            <label
              key={day.id}
              title={day.label}
              className="flex cursor-pointer flex-col items-center gap-2 rounded-full bg-surface-2 py-4 text-ink transition hover:bg-surface-3 has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lime-strong"
            >
              <input
                type="checkbox"
                name="day"
                value={day.id}
                checked={selected.includes(day.id)}
                className="peer sr-only"
                onChange={(event) => {
                  const checked = event.target.checked;
                  change(checked ? [...selected, day.id] : selected.filter((id) => id !== day.id));
                }}
              />
              <span className="text-xs opacity-70">{day.short}</span>
              <span className="h-2 w-2 rounded-full bg-line-strong peer-checked:bg-lime" />
            </label>
          ))}
        </fieldset>
        {selected.length === 0 && <p className="text-sm text-tomato-ink">En az bir gün seç.</p>}
        <p className="text-sm text-ink-2">{ordered.length ? DAYS.filter((d) => ordered.includes(d.id)).map((d) => d.label).join(" · ") : "Gün seçilmedi"}</p>
      </section>

      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <Counter label="Haftalık öğün" value={ordered.length} onMinus={minus} onPlus={plus} disabled={!editable} canMinus={ordered.length > 1} canPlus={ordered.length < 5} />
          <Counter label="Günde öğün" value={subscription.mealsPerDay} disabled hint="şimdilik 1" />
        </div>
        <section className="flex flex-1 flex-col justify-end gap-3 rounded-[2.5rem] bg-surface p-6">
          {showMessage && !pending && state.error && (
            <p role="alert" className="rounded-3xl bg-tomato-soft px-5 py-3 text-sm text-tomato-ink">{state.error}</p>
          )}
          {showMessage && !pending && state.ok && (
            <p role="status" className="rounded-3xl bg-lime-soft px-5 py-3 text-sm text-lime-ink">{state.ok}</p>
          )}
          <p className="text-center font-display text-xl font-semibold tracking-tight">Ev yemeği, senin günlerinde.</p>
          <SlideButton type="submit" pending={pending} disabled={!subscription.editable || pending || selected.length === 0}>
            {pending ? "Kaydediliyor…" : "Aboneliğimi kaydet"}
          </SlideButton>
          <p className="text-center text-xs text-muted">Abonelik durumu bilgi amaçlıdır; bu ekranda ödeme alınmaz.</p>
        </section>
      </div>
    </form>
  );
}

function Counter(props: { label: string; value: number; onMinus?: () => void; onPlus?: () => void; disabled?: boolean; canMinus?: boolean; canPlus?: boolean; hint?: string }) {
  const btn = "grid h-9 w-9 place-items-center rounded-full text-xl text-ink-2 transition hover:bg-surface-3 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="rounded-[2rem] bg-surface p-5">
      <p className="text-sm leading-tight text-ink-2">{props.label}</p>
      <div className="mt-4 flex items-center justify-between">
        <button type="button" aria-label={`${props.label} azalt`} onClick={props.onMinus} disabled={props.disabled || !props.canMinus} className={btn}>
          −
        </button>
        <span className="font-display text-3xl font-semibold tracking-tight">{props.value}</span>
        <button type="button" aria-label={`${props.label} artır`} onClick={props.onPlus} disabled={props.disabled || !props.canPlus} className={btn}>
          +
        </button>
      </div>
      {props.hint && <p className="mt-1 text-center text-xs text-muted">{props.hint}</p>}
    </div>
  );
}
