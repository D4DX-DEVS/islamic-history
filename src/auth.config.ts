import type { NextAuthConfig } from "next-auth";

// Edge-safe part of the Auth.js config (no DB, no bcrypt): used by middleware.
// Middleware is only a coarse first gate; every admin page and action re-checks the role against the DB (src/server/session.ts).
export const authConfig = {
  pages: { signIn: "/sign-in" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  trustHost: true,
  // Needed by middleware (edge) too: it reads this value, not AUTH_SECRET. Must match src/auth.ts.
  secret: process.env.SESSION_SECRET,
  providers: [],
  callbacks: {
    // DB-free: copies token fields so the edge middleware sees id + role. src/auth.ts adds the DB-backed jwt callback.
    session({ session, token }) {
      session.user.id = token.uid ?? "";
      session.user.role = token.role ?? null;
      session.signedInAt = token.signedInAt;
      return session;
    },
  },
} satisfies NextAuthConfig;
