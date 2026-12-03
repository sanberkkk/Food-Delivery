"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, register, type FormState } from "@/lib/v1/actions";

const input = "w-full rounded-xl border border-[#e6d5c3] bg-white px-3 py-2 outline-none focus:border-[#b23a2f]";

export function AuthForm({ mode, next, expired }: { mode: "login" | "register"; next?: string; expired?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? login : register, {});
  return (
    <form action={action} className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-[#e6d5c3]">
      <h1 className="font-[family-name:var(--font-display)] text-2xl">{mode === "login" ? "Giriş yap" : "Hesap oluştur"}</h1>
      {expired && <p className="rounded-xl bg-[#f6e3bf] px-3 py-2 text-sm text-[#7a5212]">Oturumunuzun süresi doldu, tekrar giriş yapın.</p>}
      {state.error && (
        <p role="alert" className="rounded-xl bg-[#f3d3cf] px-3 py-2 text-sm text-[#8c2a21]">
          {state.error}
        </p>
      )}
      {mode === "register" && (
        <label className="block text-sm">
          Ad soyad
          <input name="displayName" defaultValue={state.fields?.displayName} maxLength={80} className={`mt-1 ${input}`} />
        </label>
      )}
      <label className="block text-sm">
        E-posta
        <input name="email" type="email" required autoComplete="email" defaultValue={state.fields?.email} className={`mt-1 ${input}`} />
      </label>
      <label className="block text-sm">
        Şifre
        <input
          name="password"
          type="password"
          required
          minLength={mode === "register" ? 8 : undefined}
          maxLength={128}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          className={`mt-1 ${input}`}
        />
      </label>
      {mode === "register" && (
        <label className="block text-sm">
          Şifre (tekrar)
          <input name="password2" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={`mt-1 ${input}`} />
        </label>
      )}
      {next && <input type="hidden" name="next" value={next} />}
      <button disabled={pending} className="w-full rounded-full bg-[#b23a2f] py-2.5 text-white disabled:opacity-60">
        {pending ? "Bekleyin…" : mode === "login" ? "Giriş yap" : "Kayıt ol"}
      </button>
      <p className="text-center text-sm text-[#7a6456]">
        {mode === "login" ? (
          <>
            Hesabınız yok mu? <Link href="/kayit" className="text-[#b23a2f] underline">Kayıt olun</Link>
          </>
        ) : (
          <>
            Zaten hesabınız var mı? <Link href="/giris" className="text-[#b23a2f] underline">Giriş yapın</Link>
          </>
        )}
      </p>
    </form>
  );
}
