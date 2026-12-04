"use server";
import { getCurrentUser } from "@/server/session";
import { getMyRating, isBookmarked } from "@/lib/content/user-data";

/** Per-viewer state for the article actions bar. Fetched from the client so the article page itself stays cacheable. */
export async function getArticleUserState(slug: string): Promise<{ signedIn: boolean; bookmarked: boolean; rating: boolean | null }> {
  const u = await getCurrentUser();
  if (!u) return { signedIn: false, bookmarked: false, rating: null };
  const [bookmarked, rating] = await Promise.all([isBookmarked("ARTICLE", String(slug)), getMyRating(String(slug))]);
  return { signedIn: true, bookmarked, rating };
}
