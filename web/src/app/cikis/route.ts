import { NextResponse, type NextRequest } from "next/server";
import { publicUrl } from "@/lib/public-url";
import { ROLE_COOKIE, TOKEN_COOKIE } from "@/lib/v1/session";

// Oturumu kapatır. Sunucu bileşenleri çerez silemediği için süresi dolan oturum da buraya yönlendirilir.
export async function GET(request: NextRequest) {
  const target = publicUrl(request, "/giris");
  if (request.nextUrl.searchParams.get("expired")) target.searchParams.set("expired", "1");
  const res = NextResponse.redirect(target);
  res.cookies.delete(TOKEN_COOKIE);
  res.cookies.delete(ROLE_COOKIE);
  return res;
}
