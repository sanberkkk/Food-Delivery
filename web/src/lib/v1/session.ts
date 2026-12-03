import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// JWT tarayıcıda JavaScript'in okuyamayacağı (httpOnly) bir çerezde durur; API'ye yalnızca Next.js sunucusu
// gönderir. Rol çerezi sadece yönlendirme içindir — asıl yetki kontrolünü backend her istekte JWT ile yapar.
export const TOKEN_COOKIE = "yk_token";
export const ROLE_COOKIE = "yk_role";

export type Role = "USER" | "KITCHEN" | "ADMIN";

export const HOME_BY_ROLE: Record<Role, string> = { USER: "/app", KITCHEN: "/kitchen", ADMIN: "/admin" };

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  // Docker'daki demo http://localhost üzerinden çalışır; https arkasında COOKIE_SECURE=true yapın.
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
  maxAge,
});

export async function setSession(token: string, role: Role, expiresInSec: number) {
  const store = await cookies();
  // Geçersiz/eksik süre gelirse çerez hemen silinmesin: API varsayılanı 12 saat.
  if (!Number.isFinite(expiresInSec) || expiresInSec <= 0) expiresInSec = 12 * 60 * 60;
  store.set(TOKEN_COOKIE, token, cookieOptions(expiresInSec));
  store.set(ROLE_COOKIE, role, cookieOptions(expiresInSec));
}

export async function clearSession() {
  const store = await cookies();
  store.delete(TOKEN_COOKIE);
  store.delete(ROLE_COOKIE);
}

export async function session(): Promise<{ token: string; role: Role } | null> {
  const store = await cookies();
  const token = store.get(TOKEN_COOKIE)?.value;
  const role = store.get(ROLE_COOKIE)?.value as Role | undefined;
  return token && role ? { token, role } : null;
}

/** Oturum yoksa girişe gönderir (proxy zaten yönlendirir; bu ikinci, sunucu tarafı kontrol). */
export async function requireToken(): Promise<string> {
  const s = await session();
  if (!s) redirect("/giris");
  return s.token;
}
