import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { parseSettings } from "@/components/account/settings-defaults";
import { getS } from "@/i18n/strings-browse";
import { HIJRI_MONTHS, toHijri } from "@/lib/hijri";
import { getAppSettings } from "@/lib/content/settings";
import { getCurrentUser, type CurrentUser } from "@/server/session";
import { Logo } from "./logo";
import { BottomNav, MainNav, type NavItem } from "./main-nav";
import { AccountMenu } from "./account-menu";
import { SignInChoice } from "./sign-in-choice";
import { TopBar } from "./top-bar";

async function safeUser(): Promise<CurrentUser | null> {
  try {
    return await getCurrentUser();
  } catch {
    return null; // never take the whole site down because the session lookup failed: show the guest header
  }
}

export async function SiteHeader() {
  const { locale, t } = await getMessages();
  const menu = S.en.acct.menu; // The account menu is in English, like the sign-in and sign-up pages.
  const [user, settings] = await Promise.all([safeUser(), getAppSettings()]);
  const now = new Date();
  const hijri = toHijri(now, settings.hijriAdjustDays);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(`${locale}-IN`, { timeZone: "Asia/Kolkata", ...o }).format(now);
  const items: NavItem[] = [
    { href: "/", label: t.nav.home, icon: "home" },
    { href: "/books", label: t.nav.chapters, icon: "chapters" },
    { href: "/explore", label: t.nav.topics, icon: "topics" },
    { href: "/search", label: t.nav.search, icon: "search" },
    { href: "/library", label: t.nav.library, shortLabel: t.nav.libraryShort, icon: "library" },
  ];
  return (
    // The whole public site takes its colours from this attribute (globals.css). Guests get the light theme.
    <header data-site-theme={parseSettings(user?.settings).theme}>
      <TopBar
        label={getS(locale).openCalendar}
        hijri={`${fmt({ weekday: "long" })}, ${hijri.day} ${HIJRI_MONTHS[locale][hijri.month - 1]} ${hijri.year}`}
        gregorian={fmt({ day: "numeric", month: "long", year: "numeric" })}
        time={fmt({ hour: "numeric", minute: "2-digit" })}
      />
      {/* Logo left, tabs centred, account right. Below xl the tabs move to their own row; on phones they are the bottom bar. */}
      <div className="border-b border-cream-300 bg-cream-50/70 shadow-[0_4px_18px_rgba(58,34,20,.05)]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-1.5 sm:px-8 sm:py-3 xl:flex-nowrap xl:py-2.5">
          <Logo name={t.appName} className="shrink-0" />
          <MainNav items={items} ariaLabel={t.nav.label} className="order-last hidden w-full border-t border-cream-300/70 pt-2 sm:flex xl:order-none xl:w-auto xl:border-0 xl:pt-0" />
          {user ? (
            <AccountMenu
              name={user.name ?? user.email ?? user.phone ?? menu.anonymousName}
              email={user.email ?? user.phone}
              isCms={!!user.role}
              labels={menu}
            />
          ) : (
            // In English, like the sign-in and sign-up pages it leads to.
            <SignInChoice labels={{ signIn: S.en.acct.signInChoice.button, ...S.en.acct.signInChoice }} />
          )}
        </div>
      </div>
      <BottomNav items={items} ariaLabel={t.nav.label} />
    </header>
  );
}
