import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { getViewerSettings } from "@/server/viewer-settings";
import { S } from "@/i18n/strings-account";
import { getArticle, getPath, getQuiz } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { PageHero } from "@/components/site/page-hero";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DemoBadge } from "@/components/content/demo-badge";
import { DownloadPackage } from "@/components/offline/download-package";
import { AudioPlayer } from "@/components/reader/audio-player";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [path, { locale }] = await Promise.all([getPath(slug), getMessages()]);
  if (!path) return { title: "പഠന പാതകൾ" };
  return { title: tr(path.title, locale), description: tr(path.description, locale) };
}

export default async function PathDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const path = await getPath(slug);
  if (!path) notFound();
  const { locale } = await getMessages();
  const s = S[locale].paths;

  const items = await Promise.all(
    path.items.map(async (it) => {
      if (it.kind === "article") {
        const a = await getArticle(it.slug);
        return { ...it, title: a ? tr(a.title, locale) : null, href: `/articles/${it.slug}`, audioUrl: a?.audioUrl };
      }
      const q = await getQuiz(it.slug);
      return { ...it, title: q ? tr(q.title, locale) : null, href: `/quizzes/${it.slug}`, audioUrl: undefined as string | undefined };
    }),
  );

  return (
    <div className="pb-16">
      <PageHero title={tr(path.title, locale)} subtitle={tr(path.description, locale)}>
        <div className="mt-2 flex flex-wrap items-center gap-2">{path.demo && <DemoBadge />}{path.certificate && <Badge tone="info">{s.certificate}</Badge>}</div>
      </PageHero>
      <p className="mt-6 font-semibold">{s.progress(0, path.items.length)} <span className="font-normal text-brown-600">· {s.progressNote}</span></p>
      <div className="mt-5"><DownloadPackage dataSaver={(await getViewerSettings()).dataSaver} kind="path" slug={slug} title={tr(path.title, locale)} articleSlugs={items.filter((i) => i.kind === "article" && i.title).map((i) => i.slug)} audioUrls={items.flatMap((i) => (i.audioUrl ? [i.audioUrl] : []))} locale={locale} /></div>
      {items.some((i) => i.audioUrl) && <div className="mt-4"><AudioPlayer title={tr(path.title, locale)} locale={locale} playlist={items.filter((i) => i.audioUrl && i.title).map((i) => ({ slug: i.slug, title: i.title!, audioUrl: i.audioUrl! }))} /></div>}
      <ol className="mt-5 grid gap-3">
        {items.map((it, i) => (
          <li key={`${it.kind}-${it.slug}`}>
            {it.title ? (
              <Link href={it.href} className="block rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
                <Card className="flex items-center gap-4 p-4 transition hover:shadow-[0_12px_30px_rgba(58,34,20,.18)]">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brown font-bold text-cream" aria-hidden>{i + 1}</span>
                  <span className="flex flex-col">
                    <span className="text-xs font-bold text-brown-500">{it.kind === "article" ? s.article : s.quiz}</span>
                    <span className="font-head text-lg font-bold">{it.title}</span>
                  </span>
                </Card>
              </Link>
            ) : (
              <Card className="flex items-center gap-4 p-4 opacity-70">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cream-300 font-bold" aria-hidden>{i + 1}</span>
                <span className="text-sm">{s.missing}</span>
              </Card>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-8"><Link href="/paths" className="font-semibold text-brown-500 underline underline-offset-4">{s.back}</Link></p>
    </div>
  );
}
