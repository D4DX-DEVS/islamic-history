import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { S as U } from "@/i18n/strings-userdata";
import { tr } from "@/lib/content/types";
import { getMyBookmarks, getMyHighlights, getMyHistory, getMyLists, getMyQuizAttempts } from "@/lib/content/user-data";
import { isOptedOut } from "@/server/library/progress";
import { HistoryPanel } from "@/components/library/history-panel";
import { ListsPanel } from "@/components/library/lists-panel";
import { NotesLibraryPanel } from "@/components/library/notes-library-panel";
import { getCurrentUser } from "@/server/session";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { LibraryTabs } from "@/components/library/library-tabs";
import { BookmarkList } from "@/components/library/bookmark-list";

export const metadata: Metadata = { title: "എന്റെ ലൈബ്രറി" };
export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const { locale } = await getMessages();
  const s = S[locale].library;
  const u = U[locale];
  const user = await getCurrentUser();
  const [bookmarks, attempts, history, lists, highlights] = user ? await Promise.all([getMyBookmarks(), getMyQuizAttempts(), getMyHistory(), getMyLists(), getMyHighlights()]) : [[], [], [], [], []];

  const ids = ["bookmarks", "history", "lists", "notes", "downloads", "quiz"] as const;
  const counts = { bookmarks: bookmarks.length, history: history.length, lists: lists.length, notes: highlights.length, downloads: 0, quiz: attempts.length };
  const date = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-GB", { dateStyle: "medium" });

  const signInPrompt = (
    <EmptyState title={u.lib.signInTitle} hint={u.lib.signInHint} action={<Button asChild size="sm" className="mt-3"><Link href="/sign-in">{u.signIn}</Link></Button>} />
  );

  const bookmarksPanel = !user ? signInPrompt : bookmarks.length ? (
    <BookmarkList locale={locale} items={bookmarks.map((b) => ({ id: b.id, target: b.target, slug: b.slug, title: tr(b.title, locale), href: b.href }))} />
  ) : (
    <EmptyState title={u.lib.bookmarksEmpty} hint={u.lib.bookmarksHint} action={<Button asChild variant="outline" size="sm" className="mt-3"><Link href="/explore">{u.lib.browse}</Link></Button>} />
  );

  const quizPanel = !user ? signInPrompt : attempts.length ? (
    <Card className="p-5">
      <p className="mb-3 font-semibold">{u.lib.items(attempts.length)}</p>
      <ul className="grid gap-2">
        {attempts.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cream-300 bg-cream-50 p-3">
            <div className="min-w-0">
              <span className="block font-semibold">{tr(a.title, locale)}</span>
              <span className="block text-sm text-brown-600">{a.score} / {a.total} · <time dateTime={a.createdAt.toISOString()}>{date.format(a.createdAt)}</time></span>
            </div>
            <Button asChild variant="outline" size="sm"><Link href={`/quizzes/${a.quizSlug}`}>{u.lib.retake}</Link></Button>
          </li>
        ))}
      </ul>
    </Card>
  ) : (
    <EmptyState title={u.lib.quizEmpty} hint={u.lib.quizHint} action={<Button asChild variant="outline" size="sm" className="mt-3"><Link href="/quizzes">{u.lib.quizCta}</Link></Button>} />
  );

  const step8 = (id: "history" | "lists" | "notes" | "downloads") => {
    const e = u.lib.step8[id];
    return <EmptyState title={e.title} hint={e.hint} />;
  };

  const panels = { bookmarks: bookmarksPanel, history: !user ? signInPrompt : <HistoryPanel locale={locale} optedOut={isOptedOut(user.settings)} items={history.map((h) => ({ id: h.id, slug: h.slug, title: tr(h.title, locale), readAt: h.readAt.toISOString(), percent: h.percent }))} />, lists: !user ? signInPrompt : <ListsPanel locale={locale} lists={lists.map((l) => ({ id: l.id, name: l.name, items: l.items.map((i) => ({ slug: i.slug, title: tr(i.title, locale) })) }))} />, notes: !user ? signInPrompt : <NotesLibraryPanel locale={locale} items={highlights.map((h) => ({ id: h.id, slug: h.slug, articleTitle: tr(h.articleTitle, locale), text: h.text, note: h.note, color: h.color, lang: h.lang, createdAt: h.createdAt.toISOString() }))} />, downloads: step8("downloads"), quiz: quizPanel };

  return (
    <div className="pb-16">
      <h1 className="mb-4 font-head text-[color:var(--heading)] text-4xl">{s.title}</h1>
      {!user && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-amber/60 bg-amber-pale/40 p-4">
          <p className="max-w-3xl text-sm leading-7">{u.lib.guestNote}</p>
          <Button asChild size="sm"><Link href="/sign-in">{u.signIn}</Link></Button>
        </Card>
      )}
      <LibraryTabs tabs={ids.map((id) => ({ id, label: s.tabs[id], count: counts[id] }))} panels={panels} />
    </div>
  );
}
