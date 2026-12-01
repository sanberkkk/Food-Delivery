"use client";

import { useActionState } from "react";
import { runMclp, type MclpState } from "@/lib/actions";

export function MclpPanel({ candidates }: { candidates: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<MclpState, FormData>(runMclp, {});
  const name = (id: string) => candidates.find((c) => c.id === id)?.name ?? id;
  const r = state.result;

  return (
    <section className="rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
      <h2 className="font-[family-name:var(--font-display)] text-xl">Yeni hub yeri (MCLP)</h2>
      <p className="mt-1 text-sm text-[#7a6456]">
        Maximal Covering Location Problem: mevcut hub’ların kapsamadığı talep ağırlığını en çok artıran <em>k</em> adayı seçer. Bekleme
        listesi talebi de ağırlığa dahildir.
      </p>
      <form action={action} className="mt-4 flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          Açılacak hub (k)
          <select name="k" defaultValue={state.k ?? 1} className="rounded-full border border-[#e6d5c3] px-3 py-1.5">
            {[1, 2, 3].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Halka (gridDisk k)
          <select name="ring" defaultValue={state.ring ?? 4} className="rounded-full border border-[#e6d5c3] px-3 py-1.5">
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button disabled={pending} className="rounded-full bg-[#b23a2f] px-4 py-2 text-white disabled:opacity-60">
          {pending ? "Çözülüyor…" : "CP-SAT ile seç"}
        </button>
      </form>
      {state.error && <p className="mt-3 text-sm text-[#8c2a21]">{state.error}</p>}
      {r && (
        <div className="mt-4 rounded-2xl bg-[#f6efe4] p-4 text-sm">
          <p>
            <strong>{r.status}</strong> · {r.seconds.toFixed(2)} sn · kapsanmayan talep {r.uncoveredWeightBefore} →{" "}
            <strong>{r.uncoveredWeightAfter}</strong> (toplam {r.totalWeight})
          </p>
          <ul className="mt-2 space-y-1">
            {r.selected.map((s) => (
              <li key={s.id}>
                ✓ <strong>{name(s.id)}</strong> — {s.coveredWeight} yeni talep, {s.coveredCells.length} hücre ({s.cell})
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
