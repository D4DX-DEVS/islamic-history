import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Panel } from "./stat-card";

type Props = ComponentProps<typeof Panel>;

const items = (n: number) => createElement("ul", null, Array.from({ length: n }, (_, i) => createElement("li", { key: i }, `Entry ${i}`)));

describe("Panel", () => {
  it("default panel is unchanged: grows with content, no fixed height or scroll area", () => {
    const out = renderToStaticMarkup(createElement(Panel, { title: "Most helpful articles" } as Props, items(8)));
    expect(out.startsWith('<div class="rounded-card border border-cream-300 bg-cream-50 text-ink p-5">')).toBe(true);
    expect(out).not.toContain("h-52");
    expect(out).not.toContain("overflow-y-auto");
  });

  it("compact panel has a fixed height and scrolls inside, keeping every entry and the header action", () => {
    const out = renderToStaticMarkup(createElement(Panel, { compact: true, title: "Recent activity", action: createElement("a", { href: "/admin/audit" }, "Audit log") } as Props, items(8)));
    expect(out).toContain("h-52");
    expect(out).toContain("overflow-y-auto");
    expect(out).toContain('role="region"');
    expect(out).toContain('aria-label="Recent activity"');
    expect(out).toContain('tabindex="0"');
    expect(out).toContain('href="/admin/audit"');
    for (let i = 0; i < 8; i++) expect(out).toContain(`Entry ${i}`);
  });
});
