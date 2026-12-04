// Guest local-first bookmarks (FR-02/04): IndexedDB while signed out, merged into the account once after sign-in.
import { idbAll, idbClear, idbDelete, idbPut } from "./idb";

export type GuestBookmark = { id: string; target: "ARTICLE" | "PERSON" | "EVENT" | "PLACE"; slug: string; at: number };
const idOf = (target: string, slug: string) => `${target}:${slug}`;

export async function guestList(): Promise<GuestBookmark[]> {
  try { return await idbAll<GuestBookmark>("guestBookmarks"); } catch { return []; }
}
export async function guestHas(target: GuestBookmark["target"], slug: string): Promise<boolean> {
  return (await guestList()).some((b) => b.id === idOf(target, slug));
}
/** Toggles locally; returns the new state. Throws if IndexedDB is unavailable. */
export async function guestToggle(target: GuestBookmark["target"], slug: string): Promise<boolean> {
  const id = idOf(target, slug);
  if (await guestHas(target, slug)) { await idbDelete("guestBookmarks", id); return false; }
  await idbPut("guestBookmarks", { id, target, slug, at: Date.now() } satisfies GuestBookmark);
  return true;
}
export const guestClear = () => idbClear("guestBookmarks").catch(() => undefined);
