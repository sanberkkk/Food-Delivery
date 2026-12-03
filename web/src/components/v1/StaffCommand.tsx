"use client";
import { useActionState } from "react";
import { adminCommand, kitchenCommand, type FormState } from "@/lib/v1/actions";

export function StaffCommand({ kind, fields, label }: { kind: "admin" | "kitchen"; fields: Record<string, string>; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(kind === "admin" ? adminCommand : kitchenCommand, {});
  return <form action={action} className="space-y-1">
    {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    <button disabled={pending} className="rounded-full bg-[#6b7f3b] px-4 py-2 text-sm text-white disabled:opacity-50">{pending ? "İşleniyor…" : label}</button>
    {state.error && <p role="alert" className="text-sm text-[#8c2a21]">{state.error}</p>}
    {state.ok && <p role="status" className="text-sm text-[#4c5c26]">{state.ok}</p>}
  </form>;
}
