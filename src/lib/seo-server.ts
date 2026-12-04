import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const baseUrl = (): string => env.APP_URL;

/** Domain types do not carry isDemo for people/events/places, so read it here. Never throws. */
export async function isDemoEntity(kind: "person" | "event" | "place", slug: string): Promise<boolean> {
  try {
    const w = { where: { slug }, select: { isDemo: true } } as const;
    const r = kind === "person" ? await db.person.findFirst(w) : kind === "event" ? await db.event.findFirst(w) : await db.place.findFirst(w);
    return !!r?.isDemo;
  } catch { return false; }
}
