import { connection } from "next/server";
import { DEFAULT_LOCALE, messages, type Locale } from "./messages";

/** The public site is Malayalam only. Old `lang` cookies are ignored. `connection()` keeps every page rendered per
 *  request, exactly as it was when the language came from a cookie (pages show live content and settings). */
export async function getLocale(): Promise<Locale> {
  await connection();
  return DEFAULT_LOCALE;
}
export async function getMessages() {
  const locale = await getLocale();
  return { locale, t: messages[locale] as (typeof messages)["ml"] | (typeof messages)["en"] };
}
