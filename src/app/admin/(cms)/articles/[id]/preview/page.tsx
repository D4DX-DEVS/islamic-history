import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/session";
import { getArticlePreview } from "@/server/cms/articles";
import { getMessages } from "@/i18n/server";
import { ReaderShell } from "@/components/reader/reader-shell";
import { ArticleEndMatter } from "@/components/reader/article-end-matter";
import { PreviewScroll } from "@/components/admin/articles/preview-scroll";

// Draft preview: admin-only, renders the DRAFT content with the real public reader components. Never indexed.
export const metadata: Metadata = { title: "Draft preview · CMS", robots: { index: false, follow: false, nocache: true } };
type Props = { params: Promise<{ id: string }> };

export default async function PreviewPage({ params }: Props) {
  const user = await requireAdmin();
  const { id } = await params;
  const p = await getArticlePreview(user, id);
  if (!p) notFound();
  const { locale } = await getMessages();
  const rel = (keys: string[]) => keys.map((k) => p.entities[k]).filter(Boolean);
  return (
    // Fixed overlay so the preview fills the phone frame / tab without the CMS chrome. Its scrollbar shows only while scrolling.
    <PreviewScroll className="fixed inset-0 z-[100] overflow-auto bg-cream p-3 font-ui">
      <p role="status" className="mb-2 rounded-xl border border-amber bg-amber/20 px-3 py-2 text-xs font-bold text-brown">
        DRAFT PREVIEW · status: {p.status.replace("_", " ")} · not visible to the public
      </p>
      <ReaderShell
        locale={locale}
        glossary={p.glossary}
        entities={p.entities}
        article={{ slug: p.slug, title: p.title, summary: p.summary, keyPoints: p.keyPoints, body: p.body, readingMinutes: p.readingMinutes, audioUrl: p.audioUrl, demo: p.demo, cover: p.cover, kicker: p.kicker }}
      >
        <ArticleEndMatter locale={locale} references={p.references} reviewedBy={p.reviewedBy} people={rel(p.people)} events={rel(p.events)} places={rel(p.places)} prev={null} next={null} />
      </ReaderShell>
    </PreviewScroll>
  );
}
