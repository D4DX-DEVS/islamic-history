import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);

// Coarse gate for /admin/**: no session or no CMS role in the token -> /admin/login.
// The authoritative check (role from DB, 2FA enabled, session age) is requireAdmin() in the admin layout and every action.
export default auth((req) => {
  const p = req.nextUrl.pathname;
  const isLogin = p === "/admin/login" || p.startsWith("/admin/login/");
  if (p.startsWith("/admin") && !isLogin && !(req.auth?.user?.id && req.auth.user.role)) {
    const url = new URL("/admin/login", req.nextUrl.origin);
    url.searchParams.set("next", p);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
});

export const config = { matcher: ["/admin/:path*"] };
