"use client";
import { useActionState } from "react";
import { PillButton, SlideButton } from "@/components/ui";
import { adminCommand, kitchenCommand, type FormState } from "@/lib/v1/actions";

export function StaffCommand({ kind, fields, label }: { kind: "admin" | "kitchen"; fields: Record<string, string>; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(kind === "admin" ? adminCommand : kitchenCommand, {});
  return (
    <form action={action} className={kind === "kitchen" ? "w-full max-w-sm space-y-2" : "space-y-1"}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {/* Mutfakta tek büyük eylem var: kaydırma butonu. Operasyon panelinde çok sayıda komut: küçük hap. */}
      {kind === "kitchen" ? (
        <SlideButton type="submit" pending={pending} disabled={pending}>
          {pending ? "İşleniyor…" : label}
        </SlideButton>
      ) : (
        <PillButton type="submit" disabled={pending}>{pending ? "İşleniyor…" : label}</PillButton>
      )}
      {state.error && <p role="alert" className="text-sm text-tomato-ink">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-lime-ink">{state.ok}</p>}
    </form>
  );
}
