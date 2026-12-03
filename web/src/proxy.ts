import { NextResponse, type NextRequest } from "next/server";

// İyimser rol yönlendirmesi: yalnızca çerezi okur, veritabanına/API'ye gitmez (Next.js önerisi).
// Gerçek yetki kontrolü backend'de (JWT + @Access); burada amaç yanlış rolü doğru ana sayfaya göndermek.
const HOME: Record<string, string> = { USER: "/app", KITCHEN: "/kitchen", ADMIN: "/admin" };
const ALLOWED: { prefix: string; roles: string[] }[] = [
  { prefix: "/app", roles: ["USER"] },
  { prefix: "/kitchen", roles: ["KITCHEN", "ADMIN"] },
  { prefix: "/admin", roles: ["ADMIN"] },
];

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const role = request.cookies.get("yk_role")?.value;
  const loggedIn = Boolean(role && request.cookies.get("yk_token")?.value);

  if (path === "/giris" || path === "/kayit") {
    return loggedIn && role && HOME[role] ? NextResponse.redirect(new URL(HOME[role], request.url)) : NextResponse.next();
  }
  const rule = ALLOWED.find((r) => path === r.prefix || path.startsWith(r.prefix + "/"));
  if (!rule) return NextResponse.next();
  if (!loggedIn) {
    const login = new URL("/giris", request.url);
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }
  if (!rule.roles.includes(role!)) {
    return NextResponse.redirect(new URL(HOME[role!] ?? "/giris", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/kitchen/:path*", "/admin/:path*", "/giris", "/kayit"],
};
