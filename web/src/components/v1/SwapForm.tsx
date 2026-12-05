"use client";

import { useActionState } from "react";
import { PillButton } from "@/components/ui";
import { swapDish, type FormState } from "@/lib/v1/actions";
import type { Schemas } from "@/lib/v1/client-types";

export function SwapForm({ weekId, date, options }: { weekId: string; date: string; options: Schemas["DishOption"][] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(swapDish, {});
  return (
    <form action={action} className="space-y-3 rounded-3xl bg-surface-2 p-4">
      <input type="hidden" name="weekId" value={weekId} />
      <input type="hidden" name="date" value={date} />
      {options.length ? (
        <>
          <label className="block text-sm text-ink-2">
            Başka bir yemek ister misin?
            <select
              name="dishId"
              required
              disabled={pending}
              defaultValue=""
              className="mt-2 w-full appearance-none rounded-2xl bg-surface px-4 py-3 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-lime-strong"
            >
              <option value="" disabled>
                Yemek seç
              </option>
              {options.map((dish) => (
                <option key={dish.dishId} value={dish.dishId}>
                  {dish.name}
                  {dish.allergens.length ? ` (${dish.allergens.join(", ")})` : ""}
                </option>
              ))}
            </select>
          </label>
          <PillButton disabled={pending} className="w-full">
            {pending ? "Değiştiriliyor…" : "Yemeği değiştir"}
          </PillButton>
        </>
      ) : (
        <p className="text-xs text-muted">Şu anda uygun alternatif bulunmuyor.</p>
      )}
      {state.error && <p role="alert" className="text-sm text-tomato-ink">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-lime-ink">{state.ok}</p>}
    </form>
  );
}
