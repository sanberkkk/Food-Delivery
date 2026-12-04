"use client";

import { useActionState, useState } from "react";
import { saveFeedback, type FormState } from "@/lib/v1/actions";

export function FeedbackForm({ orderItemId, savedScore }: { orderItemId: string; savedScore?: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveFeedback, {});
  const [score, setScore] = useState(savedScore ?? 0);
  return <form action={action} className="space-y-3 border-t border-[#e6d5c3] pt-3">
    <input type="hidden" name="orderItemId" value={orderItemId} />
    <input type="hidden" name="score" value={score} />
    <fieldset disabled={pending}>
      <legend className="text-sm font-medium">Yemeğinizi puanlayın</legend>
      <div className="mt-2 flex flex-wrap gap-1" aria-label="Yemek puanı">
        {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" aria-label={`${n} / 5`} aria-pressed={score === n}
          onClick={() => setScore(n)} className={`rounded-full px-3 py-2 text-lg ${n <= score ? "bg-[#f2e2d8] text-[#b23a2f]" : "bg-[#f6efe4] text-[#7a6456]"}`}>{n <= score ? "★" : "☆"}</button>)}
      </div>
    </fieldset>
    <p className="text-xs text-[#7a6456]">{savedScore ? `Kayıtlı puan: ${savedScore}/5` : "Henüz puanlanmadı."}</p>
    <button disabled={pending || !score} className="rounded-full bg-[#2b1c12] px-4 py-2 text-sm text-white disabled:opacity-50">{pending ? "Kaydediliyor…" : savedScore ? "Puanı güncelle" : "Puanı kaydet"}</button>
    {state.error && <p role="alert" className="text-sm text-[#8c2a21]">{state.error}</p>}
    {state.ok && <p role="status" className="text-sm text-[#4c5c26]">{state.ok}</p>}
  </form>;
}
