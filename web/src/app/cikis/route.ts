import { NextResponse, type NextRequest } from "next/server";
import { ROLE_COOKIE, TOKEN_COOKIE } from "@/lib/v1/session";

// Oturumu kapatır. Sunucu bileşenleri çerez silemediği için süresi dolan oturum da buraya yönlendirilir.
export async function GET(request: NextRequest) {
  const target = new URL("/giris", request.url);
  if (request.nextUrl.searchParams.get("expired")) target.searchParams.set("expired", "1");
  const res = NextResponse.redirect(target);
  res.cookies.delete(TOKEN_COOKIE);
  res.cookies.delete(ROLE_COOKIE);
  return res;
}
