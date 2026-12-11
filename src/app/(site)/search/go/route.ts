import { NextResponse, type NextRequest } from "next/server";
import { homeSearch } from "@/lib/search/service";
import { logSearch } from "@/server/actions/search-log";

// Home search box target (see homeSearch for the rules).
// - format=json (the search box with JavaScript): { go } to open one page, or { choices, total, didYouMean } for the
//   box to list right under itself (an empty list = nothing found).
// - Plain form submit (no JavaScript): a 303 redirect sent before any page is drawn, to the one page, or to the normal
//   results page when there is a choice to make.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 200);
  const out = await homeSearch(q);
  const json = req.nextUrl.searchParams.get("format") === "json";
  // FR-101 (zero-result searches too). A plain submit that falls through to /search is logged there instead.
  if (q && (json || "go" in out)) await logSearch(q, out.total);
  if (json) {
    return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
  }
  if ("go" in out) return NextResponse.redirect(new URL(out.go, req.nextUrl.origin), 303);
  const results = new URL("/search", req.nextUrl.origin);
  if (q) results.searchParams.set("q", q);
  return NextResponse.redirect(results, 303);
}
