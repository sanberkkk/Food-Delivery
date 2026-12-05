"use client";

import { useActionState, useState } from "react";
import { PillButton } from "@/components/ui";
import { saveFeedback, type FormState } from "@/lib/v1/actions";

export function FeedbackForm({ orderItemId, savedScore }: { orderItemId: string; savedScore?: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveFeedback, {});
  const [score, setScore] = useState(savedScore ?? 0);
  return (
    <form action={action} className="space-y-3 rounded-3xl bg-lime-soft p-4">
      <input type="hidden" name="orderItemId" value={orderItemId} />
      <input type="hidden" name="score" value={score} />
      <fieldset disabled={pending}>
        <legend className="text-sm font-medium">Yemeğini puanla</legend>
        <div className="mt-2 flex gap-1" aria-label="Yemek puanı">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} / 5`}
              aria-pressed={score === n}
              onClick={() => setScore(n)}
              className={`grid h-10 w-10 place-items-center rounded-full text-sm font-medium transition ${n <= score ? "bg-ink text-lime" : "bg-surface text-muted hover:bg-surface-3"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="text-xs text-lime-ink">{savedScore ? `Kayıtlı puan: ${savedScore}/5` : "Henüz puanlanmadı."}</p>
      <PillButton disabled={pending || !score} className="w-full">
        {pending ? "Kaydediliyor…" : savedScore ? "Puanı güncelle" : "Puanı kaydet"}
      </PillButton>
      {state.error && <p role="alert" className="text-sm text-tomato-ink">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-lime-ink">{state.ok}</p>}
    </form>
  );
}
