"use client";

import Link from "next/link";
import { useActionState } from "react";
import { SegmentProgress, SlideButton } from "@/components/ui";
import { login, register, type FormState } from "@/lib/v1/actions";

const input =
  "w-full rounded-2xl bg-surface-2 px-4 py-3.5 text-[15px] outline-none ring-1 ring-transparent transition placeholder:text-muted focus:bg-surface focus:ring-lime-strong";

export function AuthForm({ mode, next, expired }: { mode: "login" | "register"; next?: string; expired?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? login : register, {});
  const isLogin = mode === "login";
  return (
    <form action={action} className="space-y-5">
      {/* Kayıt, 4 adımlı başlangıcın ilk adımı: hesap → adres → tercihler → abonelik */}
      {!isLogin && <SegmentProgress total={4} done={1} label="Başlangıç adımları" />}
      <h1 className="font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight">
        {isLogin ? (
          <>
            Tekrar
            <br />
            hoş geldin.
          </>
        ) : (
          <>
            Ev yemeği,
            <br />
            senin yolunla.
          </>
        )}
      </h1>
      {expired && <p className="rounded-2xl bg-honey-soft px-4 py-3 text-sm text-honey-ink">Oturumunun süresi doldu, tekrar giriş yap.</p>}
      {state.error && (
        <p role="alert" className="rounded-2xl bg-tomato-soft px-4 py-3 text-sm text-tomato-ink">
          {state.error}
        </p>
      )}
      <div className="space-y-3">
        {!isLogin && (
          <label className="block">
            <span className="sr-only">Ad soyad</span>
            <input name="displayName" placeholder="Ad soyad" defaultValue={state.fields?.displayName} maxLength={80} className={input} />
          </label>
        )}
        <label className="block">
          <span className="sr-only">E-posta</span>
          <input name="email" type="email" required autoComplete="email" placeholder="E-posta" defaultValue={state.fields?.email} className={input} />
        </label>
        <label className="block">
          <span className="sr-only">Şifre</span>
          <input
            name="password"
            type="password"
            required
            placeholder={isLogin ? "Şifre" : "Şifre (en az 8 karakter)"}
            minLength={isLogin ? undefined : 8}
            maxLength={128}
            autoComplete={isLogin ? "current-password" : "new-password"}
            className={input}
          />
        </label>
        {!isLogin && (
          <label className="block">
            <span className="sr-only">Şifre (tekrar)</span>
            <input name="password2" type="password" required placeholder="Şifre (tekrar)" minLength={8} maxLength={128} autoComplete="new-password" className={input} />
          </label>
        )}
      </div>
      {next && <input type="hidden" name="next" value={next} />}
      <SlideButton type="submit" pending={pending} disabled={pending}>
        {pending ? "Bekleyin…" : isLogin ? "Giriş yap" : "Hemen başla"}
      </SlideButton>
      <p className="text-center text-sm text-muted">
        {isLogin ? (
          <>
            Hesabın yok mu?{" "}
            <Link href="/kayit" className="font-medium text-ink">
              Kayıt ol
            </Link>
          </>
        ) : (
          <>
            Zaten hesabın var mı?{" "}
            <Link href="/giris" className="font-medium text-ink">
              Giriş yap
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
