"use client";

import { startTransition, useActionState, useState } from "react";
import { Panel, Pill } from "@/components/ui";
import { saveSubscription, type FormState } from "@/lib/v1/actions";
import type { Schemas } from "@/lib/v1/client-types";

const DAYS = [
  { id: "MON", label: "Pazartesi" },
  { id: "TUE", label: "Salı" },
  { id: "WED", label: "Çarşamba" },
  { id: "THU", label: "Perşembe" },
  { id: "FRI", label: "Cuma" },
] as const;

type Day = Schemas["Subscription"]["days"][number];
const STATUS = { ACTIVE: "Aktif", UNPAID: "Ödenmemiş", CANCELED: "İptal edildi", NONE: "Abonelik yok" };

export function SubscriptionForm({ subscription }: { subscription: Schemas["Subscription"] }) {
  const [selected, setSelected] = useState<Day[]>(subscription.days);
  const [state, action, pending] = useActionState<FormState, FormData>(saveSubscription, {});
  const [showMessage, setShowMessage] = useState(false);

  return (
    <Panel className="max-w-2xl">
      <form className="space-y-5" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setShowMessage(true);
        startTransition(() => action(data));
      }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-xl">Haftalık yemek programı</h2>
          <Pill tone={subscription.status === "ACTIVE" ? "ok" : "warn"}>{STATUS[subscription.status]}</Pill>
        </div>
        <fieldset disabled={!subscription.editable || pending} className="space-y-2 disabled:opacity-70">
          <legend className="mb-3 text-sm text-[#5c4639]">Teslimat günleri</legend>
          {DAYS.map((day) => (
            <label key={day.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f6efe4] px-4 py-3">
              <span>{day.label}</span>
              <input type="checkbox" name="day" value={day.id} checked={selected.includes(day.id)}
                className="h-5 w-5 accent-[#b23a2f]"
                onChange={(event) => {
                  const checked = event.target.checked;
                  setShowMessage(false);
                  setSelected((old) => checked ? [...old, day.id] : old.filter((id) => id !== day.id));
                }} />
            </label>
          ))}
        </fieldset>
        <div className="flex items-center justify-between border-t border-[#e6d5c3] pt-4">
          <span className="text-sm text-[#5c4639]">Haftalık öğün sayısı</span>
          <strong>{selected.length} öğün</strong>
        </div>
        {selected.length === 0 && <p className="text-sm text-[#8c2a21]">En az bir gün seçin.</p>}
        {showMessage && !pending && state.error && <p role="alert" className="rounded-xl bg-[#f3d3cf] px-3 py-2 text-sm text-[#8c2a21]">{state.error}</p>}
        {showMessage && !pending && state.ok && <p role="status" className="rounded-xl bg-[#e3ead2] px-3 py-2 text-sm text-[#4c5c26]">{state.ok}</p>}
        <button type="submit" disabled={!subscription.editable || pending || selected.length === 0}
          className="rounded-full bg-[#2b1c12] px-5 py-2 text-white disabled:bg-[#cbb9a8]">
          {pending ? "Kaydediliyor…" : "Aboneliğimi kaydet"}
        </button>
        <p className="text-xs text-[#7a6456]">Abonelik durumu yalnızca bilgi amaçlıdır. Bu ekranda ödeme alınmaz.</p>
      </form>
    </Panel>
  );
}
