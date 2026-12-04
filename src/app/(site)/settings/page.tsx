import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { getCurrentUser } from "@/server/session";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/account/language-switcher";
import { ProfileForm } from "@/components/account/profile-form";
import { ReaderSettingsForm } from "@/components/account/reader-settings-form";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { DeleteAccount } from "@/components/account/delete-account";
import { Section } from "@/components/account/section";
import { parseSettings } from "@/components/account/settings-defaults";
import { StorageManager } from "@/components/offline/storage-manager";
import { PushSettings } from "@/components/notifications/push-settings";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { locale } = await getMessages();
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || null; // public by design; null = push not configured
  const s = S[locale];
  const a = s.acct;
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl pb-16">
        <h1 className="mb-4 font-head text-4xl">{s.settings.title}</h1>
        <Card className="mb-5 p-5">
          <h2 className="mb-2 font-head text-xl">{a.settings.guestTitle}</h2>
          <p className="mb-4 text-sm leading-7 text-brown-600">{a.settings.guestBody}</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="sm"><Link href="/sign-in?next=/settings">{a.signInShort}</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/sign-up?next=/settings">{a.signUpShort}</Link></Button>
          </div>
        </Card>
        <Section title={s.settings.language}>
          <LanguageSwitcher current={locale} label={s.settings.language} />
          <p className="text-xs text-brown-600">{a.settings.guestLocal}</p>
        </Section>
        <PushSettings locale={locale} vapidPublicKey={vapidPublicKey} signedIn={false} />
        <StorageManager locale={locale} />
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-5 pb-16">
      <h1 className="font-head text-4xl">{s.settings.title}</h1>
      <ProfileForm a={a} initial={{ name: user.name ?? "", language: user.language }} email={user.email} phone={user.phone} />
      <ReaderSettingsForm a={a} initial={parseSettings(user.settings)} />
      <PushSettings locale={locale} vapidPublicKey={vapidPublicKey} signedIn />
      <StorageManager locale={locale} />
      {user.hasPassword && <ChangePasswordForm a={a} />}
      <DeleteAccount a={a} hasPassword={user.hasPassword} isAdmin={!!user.role} />
    </div>
  );
}
