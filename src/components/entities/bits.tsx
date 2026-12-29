import Link from "next/link";
import type { ReactNode } from "react";
import { S } from "@/i18n/strings-entities";
import type { Locale } from "@/i18n/messages";

/** "2 AH · 624 CE" — null when neither year is known. */
export function yearLabel(locale: Locale, h?: number, g?: number): string | null {
  const s = S[locale];
  const parts = [h != null ? `${h} ${s.ah}` : null, g != null ? `${g} ${s.ce}` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 font-head text-[color:var(--heading)] text-2xl">{title}</h2>
      {children}
    </section>
  );
}

export function LinkChips({ items }: { items: { href: string; label: string }[] }) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((i) => (
        <li key={i.href + i.label}>
          <Link href={i.href} className={`inline-flex min-h-[44px] items-center rounded-full border border-cream-300 bg-cream-50 px-4 text-sm font-semibold text-brown hover:bg-cream-100 ${focus}`}>
            {i.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Chip({ href, active, children }: { href: string; active?: boolean; children: ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "true" : undefined} scroll={false}
      className={`inline-flex min-h-[44px] max-sm:min-h-10 max-sm:px-3.5 max-sm:text-[13px] items-center rounded-full border px-4 text-sm font-semibold ${focus} ${active ? "border-brown bg-brown text-amber-soft" : "border-cream-300 bg-cream-50 text-brown hover:bg-cream-100"}`}>
      {children}
    </Link>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-bold text-brown-500">{label}</dt>
      <dd className="text-[17px]">{children}</dd>
    </div>
  );
}
