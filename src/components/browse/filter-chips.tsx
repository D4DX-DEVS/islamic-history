import Link from "next/link";

// Server-rendered filter links (state lives in the URL searchParams; works without JS).
export function FilterChips({ label, items, active }: { label: string; items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <nav aria-label={label} className="mb-5">
      <ul className="flex list-none flex-wrap gap-2 p-0">
        {items.map((i) => {
          const on = i.key === active;
          return (
            <li key={i.key}>
              <Link
                href={i.href}
                aria-current={on ? "true" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-5 text-base focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber ${on ? "bg-brown font-semibold text-amber-soft" : "border border-cream-400 text-ink hover:bg-cream-200"}`}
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
