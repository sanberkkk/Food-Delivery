"use client";

import { useActionState } from "react";
import { swapDish, type FormState } from "@/lib/v1/actions";
import type { Schemas } from "@/lib/v1/client-types";

export function SwapForm({ weekId, date, options }: { weekId: string; date: string; options: Schemas["DishOption"][] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(swapDish, {});
  return <form action={action} className="space-y-2 border-t border-[#e6d5c3] pt-3">
    <input type="hidden" name="weekId" value={weekId} />
    <input type="hidden" name="date" value={date} />
    {options.length ? <>
      <label className="block text-sm">Alternatif yemek
        <select name="dishId" required disabled={pending} defaultValue="" className="mt-1 w-full rounded-xl border border-[#e6d5c3] bg-white p-2 text-sm">
          <option value="" disabled>Yemek seçin</option>
          {options.map(dish => <option key={dish.dishId} value={dish.dishId}>{dish.name}{dish.allergens.length ? ` (${dish.allergens.join(", ")})` : ""}</option>)}
        </select>
      </label>
      <button disabled={pending} className="rounded-full bg-[#2b1c12] px-4 py-2 text-sm text-white disabled:opacity-50">{pending ? "Değiştiriliyor…" : "Yemeği değiştir"}</button>
    </> : <p className="text-xs text-[#7a6456]">Şu anda uygun alternatif bulunmuyor.</p>}
    {state.error && <p role="alert" className="text-sm text-[#8c2a21]">{state.error}</p>}
    {state.ok && <p role="status" className="text-sm text-[#4c5c26]">{state.ok}</p>}
  </form>;
}
