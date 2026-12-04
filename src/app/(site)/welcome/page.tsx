import type { Metadata } from "next";
import { getMessages } from "@/i18n/server";
import { WelcomeStepper } from "@/components/account/welcome-stepper";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const { locale } = await getMessages();
  return (
    <div className="pb-16 pt-4">
      <WelcomeStepper locale={locale} />
    </div>
  );
}
