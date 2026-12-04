import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Apple from "next-auth/providers/apple";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { SignJWT, importPKCS8 } from "jose";
import { db } from "@/lib/db";
import { authConfig } from "./auth.config";
import { isSessionRevoked } from "@/lib/session-validity";
import { clientIp } from "@/server/client-ip";
import { verifyOtp, verifyPasswordLogin } from "@/server/auth-core";

class AuthCode extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

const ipOf = (req: Request | undefined) => (req ? clientIp(req.headers) : "local");

/** Apple needs a short-lived client secret signed with the developer key (docs/INTEGRATIONS.md). Only built when all Apple env vars exist. */
async function appleSecret(): Promise<string> {
  const key = await importPKCS8(process.env.APPLE_PRIVATE_KEY!.replace(/\\n/g, "\n"), "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: process.env.APPLE_KEY_ID! })
    .setIssuer(process.env.APPLE_TEAM_ID!)
    .setIssuedAt()
    .setExpirationTime("1h")
    .setAudience("https://appleid.apple.com")
    .setSubject(process.env.APPLE_CLIENT_ID!)
    .sign(key);
}

export const { handlers, auth, signIn, signOut } = NextAuth(async () => ({
  ...authConfig,
  secret: process.env.SESSION_SECRET,
  adapter: PrismaAdapter(db),
  providers: [
    Credentials({
      id: "password",
      name: "Email",
      credentials: { email: {}, password: {}, totp: {} },
      async authorize(c, req) {
        const r = await verifyPasswordLogin({
          email: String(c?.email ?? ""),
          password: String(c?.password ?? ""),
          totp: c?.totp ? String(c.totp) : undefined,
          ip: ipOf(req),
        });
        if (!r.ok) throw new AuthCode(r.code);
        return { id: r.user.id, name: r.user.name, email: r.user.email, image: r.user.image };
      },
    }),
    Credentials({
      id: "otp",
      name: "Phone",
      credentials: { phone: {}, code: {} },
      async authorize(c, req) {
        const r = await verifyOtp(String(c?.phone ?? ""), String(c?.code ?? ""), ipOf(req));
        if (!r.ok) throw new AuthCode(r.code);
        return { id: r.user.id, name: r.user.name, email: r.user.email, image: r.user.image };
      },
    }),
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [Google({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET })]
      : []),
    ...(process.env.APPLE_CLIENT_ID && process.env.APPLE_PRIVATE_KEY && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID
      ? [Apple({ clientId: process.env.APPLE_CLIENT_ID, clientSecret: await appleSecret() })]
      : []),
  ],
  callbacks: {
    // CMS accounts must pass password + 2FA; OAuth / OTP sign-in must never open a CMS session.
    async signIn({ user, account }) {
      if (account?.provider === "password") return true;
      if (!user.id) return true;
      const u = await db.user.findUnique({ where: { id: user.id }, select: { adminRole: true, deletedAt: true } });
      return !u?.adminRole && !u?.deletedAt;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.uid = user.id;
        token.signedInAt = Date.now();
      }
      if (token.uid) {
        // Re-read the role on every refresh so demotion or removal takes effect immediately.
        const u = await db.user.findUnique({ where: { id: token.uid }, select: { adminRole: true, deletedAt: true, sessionsValidAfter: true } });
        if (!u || u.deletedAt) return null; // account gone -> session ends
        // Password change / 2FA reset revokes JWTs issued before it. signedInAt (ms) is stable; iat rolls on refresh, so it is only a fallback.
        const issuedAt = token.signedInAt ?? (typeof token.iat === "number" ? token.iat * 1000 : undefined);
        if (isSessionRevoked(issuedAt, u.sessionsValidAfter)) return null;
        token.role = u.adminRole;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.uid ?? "";
      session.user.role = token.role ?? null;
      session.signedInAt = token.signedInAt;
      return session;
    },
  },
}));
