import type { AdminRole } from "@prisma/client";
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: AdminRole | null; name?: string | null; email?: string | null; image?: string | null };
    signedInAt?: number;
  }
}
declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: AdminRole | null;
    signedInAt?: number;
  }
}
