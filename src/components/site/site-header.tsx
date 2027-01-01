import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { parseSettings, readerDefaults } from "@/components/account/settings-defaults";
import { getS } from "@/i18n/strings-browse";
import { HIJRI_MONTHS, toHijri } from "@/lib/hijri";
import { getHijriAdjust } from "@/lib/content/hijri-adjust";
import { getViewer } from "@/server/session";
import { Logo } from "./logo";
import { BottomNav, MainNav, type NavItem } from "./main-nav";
import { AccountMenu } from "./account-menu";
import { SignInChoice } from "./sign-in-choice";
import { TopBar } from "./top-bar";

export async function SiteHeader() {
  const { locale, t } = await getMessages();
  const menu = S.en.acct.menu; // The account menu is in English, like the sign-in and sign-up pages.
  const [user, adjust] = await Promise.all([getViewer(), getHijriAdjust()]);
  const prefs = parseSettings(user?.settings);
  const now = new Date();
  const hijri = toHijri(now, adjust);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(`${locale}-IN`, { timeZone: "Asia/Kolkata", ...o }).format(now);
  // The menu is in English, like the footer and the login button.
  const items: NavItem[] = [
    { href: "/", label: "Home", icon: "home" },
    { href: "/books", label: "Articles", icon: "chapters" },
    { href: "/explore", label: "Categories", icon: "topics" },
    { href: "/search", label: "Search", icon: "search" },
    { href: "/library", label: "Library", icon: "library" },
  ];
  return (
    // The reader's settings for the whole public site: globals.css reads the theme and simple mode, the article and book
    // readers take their starting text size, spacing and font from data-reader. Guests get the defaults.
    <header data-site-theme={prefs.theme} data-simple={prefs.simpleMode || undefined} data-reader={JSON.stringify(readerDefaults(prefs))}>
      <TopBar
        label={getS(locale).openCalendar}
        hijri={`${hijri.day} ${HIJRI_MONTHS[locale][hijri.month - 1]} ${hijri.year}`}
        gregorian={`${fmt({ weekday: "long" })}, ${fmt({ day: "numeric", month: "long", year: "numeric" })}`}
        time={fmt({ hour: "numeric", minute: "2-digit" })}
      >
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
      </TopBar>
      {/* Logo left, tabs right. Below lg the tabs move to their own row; on phones they are the bottom bar. */}
      <div className="border-b border-cream-300 bg-cream-50/70 shadow-[0_4px_18px_rgba(58,34,20,.05)]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-1.5 sm:px-8 sm:py-3 lg:flex-nowrap lg:py-2.5">
          <Logo name={t.appName} className="shrink-0" />
          <MainNav items={items} ariaLabel="Main" className="hidden w-full border-t border-cream-300/70 pt-2 sm:flex lg:-me-4 lg:w-auto lg:border-0 lg:pt-0 xl:gap-3" />
        </div>
      </div>
      <BottomNav items={items} ariaLabel="Main" />
    </header>
  );
}
