import "server-only";
import createClient from "openapi-fetch";
import { redirect } from "next/navigation";
import type { Schemas } from "./client-types";
import type { paths } from "./schema";
import { requireToken } from "./session";

// contracts/openapi.yaml'dan üretilen tiplerle (npm run gen:api) yazılmış /api/v1 istemcisi.
// Yalnızca sunucuda çalışır; tarayıcı API'ye doğrudan gitmez.
const API_URL = process.env.API_URL ?? "http://localhost:8080";
// Prism sahte sunucusu yolları /api/v1 öneki olmadan sunar (npm run dev:mock bunu ayarlar).
const BASE_URL = process.env.API_V1_URL ?? `${API_URL}/api/v1`;

export type { Schemas };
export type Problem = Schemas["Problem"];

export const v1 = createClient<paths>({ baseUrl: BASE_URL });

export class V1Error extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Result<T> = { data?: T; error?: unknown; response: Response };

/** Başarılıysa veriyi döndürür; API hatasını Türkçe mesajlı V1Error'a, ağ hatasını API_DOWN'a çevirir. */
export async function unwrap<T>(call: Promise<Result<T>>): Promise<NonNullable<T>> {
  let r: Result<T>;
  try {
    r = await call;
  } catch {
    throw new V1Error(503, "API_DOWN", `API'ye ulaşılamıyor (${BASE_URL}). Servisler çalışıyor mu?`);
  }
  if (!r.response.ok || r.error !== undefined) {
    const p = (r.error ?? {}) as Partial<Problem>;
    throw new V1Error(r.response.status, p.code ?? `HTTP_${r.response.status}`, p.detail ?? r.response.statusText);
  }
  return r.data as NonNullable<T>;
}

/** Oturumlu istek başlıkları. */
export async function auth() {
  return { headers: { Authorization: `Bearer ${await requireToken()}` }, cache: "no-store" as const };
}

/**
 * Sunucu bileşenlerinde: süresi dolmuş oturumu temizleyip girişe, adresi olmayanı adres sayfasına gönderir.
 * Diğer hatalar sayfada gösterilsin diye geri döner.
 */
export async function load<T>(call: Promise<Result<T>>): Promise<{ ok: true; data: NonNullable<T> } | { ok: false; error: V1Error }> {
  try {
    return { ok: true, data: await unwrap(call) };
  } catch (e) {
    if (!(e instanceof V1Error)) throw e;
    if (e.status === 401) redirect("/cikis?expired=1");
    if (e.code === "ADDRESS_REQUIRED") redirect("/app/adres");
    return { ok: false, error: e };
  }
}
