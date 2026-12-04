import Link from "next/link";
import { User } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { messages } from "@/i18n/messages";
import { S } from "@/i18n/strings-account";
import { getCurrentUser, type CurrentUser } from "@/server/session";
import { Logo } from "./logo";
import { MainNav, type NavItem } from "./main-nav";
import { LocaleSwitch } from "./locale-switch";
import { AccountMenu } from "./account-menu";

async function safeUser(): Promise<CurrentUser | null> {
  try {
    return await getCurrentUser();
  } catch {
    return null; // never take the whole site down because the session lookup failed: show the guest header
  }
}

export async function SiteHeader() {
  const { locale, t } = await getMessages();
  const o = messages[locale === "ml" ? "en" : "ml"];
  const a = S[locale].acct;
  const user = await safeUser();
  const items: NavItem[] = [
    { href: "/", label: t.nav.home, sub: o.nav.home },
    { href: "/explore", label: t.nav.explore, sub: o.nav.explore },
    { href: "/search", label: t.nav.search, sub: o.nav.search },
    { href: "/library", label: t.nav.library, sub: o.nav.library },
  ];
  return (
    <header className="border-b border-cream-300 bg-cream">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5 sm:px-8">
        <Logo name={t.appName} />
        <MainNav items={items} ariaLabel="Main" />
        <div className="flex items-center gap-3">
          <LocaleSwitch current={locale} />
          {user ? (
            <AccountMenu
              name={user.name ?? user.email ?? user.phone ?? a.menu.anonymousName}
              email={user.email ?? user.phone}
              isCms={!!user.role}
              labels={a.menu}
            />
          ) : (
            <Link
              href="/sign-in"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brown px-3 text-sm font-bold text-amber-soft hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber sm:px-4"
            >
              <User size={20} strokeWidth={1.8} aria-hidden />
              <span className="sr-only sm:not-sr-only">{a.signInShort}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
