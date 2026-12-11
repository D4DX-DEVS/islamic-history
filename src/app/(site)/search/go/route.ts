import { NextResponse, type NextRequest } from "next/server";
import { findDirectMatch } from "@/lib/search/service";
import { logSearch } from "@/server/actions/search-log";

// Home search box target. Answers with a plain HTTP redirect before any page is drawn, so the reader never sees a
// half-loaded search page: straight to the page the query names when there is exactly one (e.g. "Jeddah"), otherwise
// to the normal results page.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 200);
  const href = q ? await findDirectMatch(q) : undefined;
  if (href) {
    await logSearch(q, 1);
    return NextResponse.redirect(new URL(href, req.nextUrl.origin), 303);
  }
  const results = new URL("/search", req.nextUrl.origin);
  if (q) results.searchParams.set("q", q);
  return NextResponse.redirect(results, 303);
}
