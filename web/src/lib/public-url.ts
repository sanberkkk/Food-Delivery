import type { NextRequest } from "next/server";

/**
 * Yönlendirme adresini tarayıcının kullandığı adresten kurar.
 * Docker'da sunucu HOSTNAME=0.0.0.0 ile dinlediği için request.url bazen http://0.0.0.0:3000/... olur;
 * ona yönlendirirsek tarayıcı 0.0.0.0'a gider ve localhost'taki oturum çerezi görünmez.
 */
export function publicUrl(request: NextRequest, path: string): URL {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return new URL(path, host ? `${proto}://${host}` : request.url);
}
