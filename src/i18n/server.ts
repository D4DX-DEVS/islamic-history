import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALES, messages, type Locale } from "./messages";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get("lang")?.value as Locale | undefined;
  return v && LOCALES.includes(v) ? v : DEFAULT_LOCALE;
}
export async function getMessages() {
  const locale = await getLocale();
  return { locale, t: messages[locale] as (typeof messages)["ml"] | (typeof messages)["en"], other: messages[locale === "ml" ? "en" : "ml"] };
}
