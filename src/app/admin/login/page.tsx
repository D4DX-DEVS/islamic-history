import type { Metadata } from "next";
import { Moon } from "lucide-react";
import { LoginFlow } from "@/components/admin/login-flow";
import { safeAdminNext } from "@/components/admin/login-helpers";
import { A } from "@/i18n/strings-admin";

export const metadata: Metadata = { title: "CMS sign in", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="min-h-screen bg-cream-100 font-ui">
      <header className="flex items-center gap-3 bg-brown-900 px-7 py-3 text-amber-soft">
        <Moon size={28} strokeWidth={1.8} aria-hidden />
        <span className="text-lg font-bold text-cream">{A.en.login.brand}</span>
      </header>
      <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
        <LoginFlow next={safeAdminNext(sp.next)} expired={sp.expired === "1"} />
      </main>
    </div>
  );
}
