import Link from "next/link";

// Server-rendered filter links (state lives in the URL searchParams; works without JS).
export function FilterChips({ label, items, active }: { label: string; items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <nav aria-label={label} className="mb-5">
      <ul className="chip-row list-none gap-2 max-sm:-mx-4 max-sm:px-4">
        {items.map((i) => {
          const on = i.key === active;
          return (
            <li key={i.key} className={on ? "max-sm:order-first" : undefined}>
              <Link
                href={i.href}
                aria-current={on ? "true" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-5 text-base max-sm:min-h-10 max-sm:px-3.5 max-sm:text-[13px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber ${on ? "bg-brown font-semibold text-amber-soft" : "border border-cream-400 text-ink hover:bg-cream-200"}`}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
