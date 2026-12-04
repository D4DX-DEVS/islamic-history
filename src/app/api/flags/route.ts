import { NextResponse } from "next/server";
import { getFlags } from "@/lib/flags";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getFlags(), { headers: { "Cache-Control": "public, max-age=30, s-maxage=30, stale-while-revalidate=60" } });
}
