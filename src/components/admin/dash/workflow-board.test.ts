import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ArticleStatus } from "@prisma/client";
import { WorkflowBoard } from "./workflow-board";

const STATUSES: ArticleStatus[] = ["DRAFT", "IN_TRANSLATION", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED", "PUBLISHED", "ARCHIVED"];
const chip = (status: ArticleStatus, i: number) => ({ id: `${status}-${i}`, slug: `s-${i}`, title: `Title ${status} ${i}`, status, updatedAt: new Date(0) });
const board = (counts: number[], longTitle = false) =>
  STATUSES.map((status, i) => ({
    status,
    count: counts[i]!,
    items: Array.from({ length: Math.min(counts[i]!, 5) }, (_, k) => ({ ...chip(status, k), title: longTitle ? "x".repeat(400) : `Title ${status} ${k}` })),
  }));
const html = (counts: number[], long = false) => renderToStaticMarkup(createElement(WorkflowBoard, { cols: board(counts, long) }));

describe("WorkflowBoard (compact, identical columns, Read More navigation)", () => {
  it("renders 7 columns, each with the same fixed size classes, whatever the counts or title lengths", () => {
    for (const [counts, long] of [[[1, 0, 1, 1, 1, 6, 0], false], [[9, 9, 9, 9, 9, 9, 9], true], [[0, 0, 0, 0, 0, 0, 0], false]] as const) {
      const out = html([...counts], long);
      const lis = out.match(/<li class="[^"]*"/g)!;
      expect(lis).toHaveLength(7);
      expect(new Set(lis).size).toBe(1); // every column has exactly the same class list => same width/height rules
      expect(lis[0]).toContain("h-72");
      expect(out).toContain("xl:grid-cols-4");
      expect(out).not.toContain("overflow-x-auto"); // never scrolls sideways
    }
  });

  it("shows only ONE article preview per column even when many exist", () => {
    const out = html([5, 5, 5, 5, 5, 5, 5]);
    expect((out.match(/href="\/admin\/articles\/[A-Z_]+-\d+"/g) ?? []).length).toBe(7);
    expect(out).toContain("Title DRAFT 0");
    expect(out).not.toContain("Title DRAFT 1");
  });

  it("keeps status names and count badges", () => {
    const out = html([1, 0, 2, 3, 4, 5, 6]);
    for (const label of ["Draft", "In Translation", "In Review", "Changes Requested", "Approved", "Published", "Archived"]) expect(out).toContain(label);
    for (const n of [1, 0, 2, 3, 4, 5, 6]) expect(out).toContain(`>${n}</span>`);
  });

  it("Read More appears only when more than one article exists, and navigates to that status on the existing Articles page", () => {
    const out = html([1, 0, 2, 3, 4, 5, 6]);
    const links = [...out.matchAll(/href="(\/admin\/articles\?status=[A-Z_]+)"/g)].map((m) => m[1]);
    expect(links).toEqual([
      "/admin/articles?status=IN_REVIEW", "/admin/articles?status=CHANGES_REQUESTED", "/admin/articles?status=APPROVED",
      "/admin/articles?status=PUBLISHED", "/admin/articles?status=ARCHIVED",
    ]); // DRAFT has 1 and IN_TRANSLATION has 0 => no Read More
    expect(out).not.toContain("status=DRAFT");
    expect(out).not.toContain("status=IN_TRANSLATION");
    const all = html([2, 2, 2, 2, 2, 2, 2]);
    for (const s of STATUSES) expect(all).toContain(`href="/admin/articles?status=${s}"`);
    expect((all.match(/>Read More</g) ?? []).length).toBe(7);
  });

  it("clamps long titles to three lines and exposes the full title as a tooltip, without any popup/expand control", () => {
    const out = html([3, 3, 3, 3, 3, 3, 3], true);
    expect(out).toContain("line-clamp-3");
    expect(out).toContain(`title="${"x".repeat(400)}"`);
    expect(out).not.toContain("aria-expanded");
    expect(out).not.toContain("<button");
  });
});
