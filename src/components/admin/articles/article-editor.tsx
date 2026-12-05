"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toaster";
import { estimateMinutes } from "@/lib/blocks";
import { can } from "@/lib/rbac";
import { saveArticleAction } from "@/server/actions/cms-articles";
import type { EditorData } from "@/server/cms/articles";
import { EDITABLE_STATUSES } from "@/i18n/strings-admin-articles";
import { BlockList } from "./block-list";
import { EditorProvider, type Doc, type EraOpt, type Item, type Lock } from "./editor-types";
import { LangFields } from "./lang-fields";
import { LinksPanel, MetadataPanel } from "./metadata-panel";
import { ReviewPanel } from "./review-panel";
import { VersionPanel } from "./version-panel";
import { WorkflowBar } from "./workflow-bar";

const AUTOSAVE_MS = 5000;

function initialDoc(d: EditorData): Doc {
  const a = d.article;
  return {
    ml: { title: d.ml.title, summary: d.ml.summary, keyPoints: d.ml.keyPoints }, en: { title: d.en.title, summary: d.en.summary, keyPoints: d.en.keyPoints }, body: d.body,
    meta: {
      eraId: a.eraId, topicId: a.topicId, sortOrder: a.sortOrder, readingMinutes: a.readingMinutes, readingAuto: a.readingMinutes === estimateMinutes(d.body),
      cover: a.cover, audio: a.audio, videoUrl: a.videoUrl ?? "", dailyStory: a.dailyStory, featuredOn: a.featuredOn?.slice(0, 10) ?? "",
    },
    links: {
      references: d.references.map((r) => ({ id: r.id, label: r.title, kind: r.kind, disputed: r.disputed, author: r.author })),
      people: d.people, events: d.events, places: d.places, glossary: d.glossary,
    },
  };
}

export function ArticleEditor({ data, eras }: { data: EditorData; eras: EraOpt[] }) {
  const { article, viewerRole: role } = data;
  const [doc, setDoc] = useState<Doc>(() => initialDoc(data));
  const [enStatus, setEnStatus] = useState(data.en.status);
  const [saveState, setSaveState] = useState<"clean" | "dirty" | "saving" | "saved" | "error">("clean");
  const [savedAt, setSavedAt] = useState<string>("");
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [tab, setTab] = useState("details");
  const [anchor, setAnchor] = useState<string | null>(null);

  const docRef = useRef(doc); docRef.current = doc;
  const versionRef = useRef(article.version);
  const dirtyRef = useRef(false);
  const busyRef = useRef(false);

  const editable = EDITABLE_STATUSES.includes(article.status);
  const canMl = can(role, "article.edit.ml"), canEn = can(role, "article.edit.en");
  const lock: Lock = useMemo(() => ({ ml: !editable || !canMl, en: !editable || !canEn, structure: !editable || !canMl, meta: !editable || !canMl }), [editable, canMl, canEn]);
  const canComment = can(role, "article.review") || canMl;
  const autoMinutes = useMemo(() => estimateMinutes(doc.body), [doc.body]);

  const change = useCallback((fn: (d: Doc) => Doc) => { dirtyRef.current = true; setSaveState("dirty"); setDoc(fn); }, []);

  const save = useCallback(async (manual: boolean, force = false): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true; setSaveState("saving");
    const d = docRef.current;
    // Key points: keep ml/en aligned by index; drop rows that are empty in both languages.
    const n = Math.max(d.ml.keyPoints.length, d.en.keyPoints.length);
    const idx = Array.from({ length: n }, (_, i) => i).filter((i) => (d.ml.keyPoints[i] ?? "").trim() || (d.en.keyPoints[i] ?? "").trim());
    const clean = (l: string[]) => idx.map((i) => (l[i] ?? "").trim());
    const en = { title: d.en.title, summary: d.en.summary, keyPoints: clean(d.en.keyPoints) };
    const payload = canMl
      ? {
          articleId: article.id, baseVersion: versionRef.current, manual, force, body: d.body, en,
          ml: { title: d.ml.title, summary: d.ml.summary, keyPoints: clean(d.ml.keyPoints) },
          meta: {
            eraId: d.meta.eraId, topicId: d.meta.topicId, sortOrder: d.meta.sortOrder, readingMinutes: d.meta.readingAuto ? estimateMinutes(d.body) : d.meta.readingMinutes,
            coverId: d.meta.cover?.id ?? null, audioId: d.meta.audio?.id ?? null, videoUrl: d.meta.videoUrl || null, dailyStory: d.meta.dailyStory,
            featuredOn: d.meta.featuredOn ? `${d.meta.featuredOn}T00:00:00.000Z` : null,
          },
          links: { referenceIds: d.links.references.map((x) => x.id), personIds: d.links.people.map((x) => x.id), eventIds: d.links.events.map((x) => x.id), placeIds: d.links.places.map((x) => x.id), glossaryIds: d.links.glossary.map((x) => x.id) },
        }
      : { articleId: article.id, baseVersion: versionRef.current, manual, force, body: d.body, en };
    dirtyRef.current = false;
    const r = await saveArticleAction(payload);
    busyRef.current = false;
    if (!r.ok) {
      dirtyRef.current = true; setSaveState("error"); setError({ code: r.code, message: r.error });
      if (manual) toast.error(r.error);
      return false;
    }
    versionRef.current = r.version; setError(null);
    setSavedAt(new Date(r.savedAt).toLocaleTimeString());
    setSaveState(dirtyRef.current ? "dirty" : "saved");
    if (manual) toast.success(`Saved as v${r.version}`);
    return true;
  }, [article.id, canMl]);

  // Debounced autosave of drafts (editable statuses only). The server merges autosaves into one version per minute.
  useEffect(() => {
    if (!editable || saveState !== "dirty") return;
    const t = setTimeout(() => { void save(false); }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [doc, editable, saveState, save]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirtyRef.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const flush = useCallback(async () => (dirtyRef.current && editable ? save(true) : true), [editable, save]);
  const addReference = useCallback((r: Item) => change((d) => (d.links.references.some((x) => x.id === r.id) ? d : { ...d, links: { ...d.links, references: [...d.links.references, r] } })), [change]);

  const commentCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of data.reviews) if (r.anchor && !r.resolved && r.verdict !== "APPROVED") m[r.anchor] = (m[r.anchor] ?? 0) + 1;
    return m;
  }, [data.reviews]);

  const roleNote = !editable ? `Read-only: articles in “${article.status.replace("_", " ").toLowerCase()}” cannot be edited. Move it back to Draft to edit.`
    : !canMl && canEn ? "Translator mode: Malayalam text is read-only. You can edit English text only, and cannot add, remove or reorder blocks."
    : !canMl ? "Your role has read-only access to article content. You can comment from the Review tab." : "";
  const statusText = { clean: "No changes", dirty: "Unsaved changes", saving: "Saving…", saved: `Saved ${savedAt}`, error: "Not saved" }[saveState];

  return (
    <EditorProvider value={{ lock, addReference }}>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Link href="/admin/articles" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brown-500 underline-offset-4 hover:underline"><ArrowLeft size={15} aria-hidden />All articles</Link>
        <h1 className="min-w-0 flex-1 truncate text-2xl font-bold text-brown" lang="ml">{doc.ml.title || "(untitled)"}</h1>
        {article.isDemo && <Badge tone="amber" title="Sample content, not verified history">DEMO</Badge>}
        <span role="status" className="text-sm text-brown-600">{statusText}</span>
        <Button type="button" size="sm" disabled={!editable || saveState === "saving" || (!canMl && !canEn)} onClick={() => save(true)}><Save size={15} aria-hidden />Save</Button>
      </div>

      <WorkflowBar articleId={article.id} status={article.status} role={role} scheduledAt={article.scheduledAt} publishedAt={article.publishedAt} flush={flush} previewUrl={`/admin/articles/${article.id}/preview`} />

      {roleNote && <p className="mb-3 rounded-xl border border-amber bg-amber/15 px-4 py-2 text-sm font-semibold text-brown">{roleNote}</p>}
      {error && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#E4B0A6] bg-[#FBEAE6] px-4 py-2 text-sm font-semibold text-[#7A1F13]">
          <span className="min-w-0 flex-1">{error.message}</span>
          {error.code === "CONFLICT" && (
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => window.location.reload()}>Reload</Button>
              <Button type="button" variant="danger" size="sm" onClick={async () => { const r = await save(true, true); if (r) setError(null); }}>Overwrite with my version</Button>
            </>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <LangFields ml={doc.ml} en={doc.en} onMl={(p) => change((d) => ({ ...d, ml: { ...d.ml, ...p } }))} onEn={(p) => change((d) => ({ ...d, en: { ...d.en, ...p } }))} />
          <BlockList blocks={doc.body} onChange={(body) => change((d) => ({ ...d, body }))} commentCounts={commentCounts} canComment={canComment} onComment={(id) => { setAnchor(id); setTab("review"); }} />
        </div>

        <aside aria-label="Article settings" className="min-w-0 self-start rounded-card border border-cream-300 bg-cream-50 p-4 lg:sticky lg:top-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="mb-4 grid w-full grid-cols-2 gap-1 rounded-2xl [&>button]:w-full">
              <TabsTrigger value="details">Details</TabsTrigger><TabsTrigger value="links">Sources &amp; links</TabsTrigger>
              <TabsTrigger value="review">Review{data.reviews.some((r) => !r.resolved && r.verdict === "COMMENT") ? " •" : ""}</TabsTrigger><TabsTrigger value="history">History</TabsTrigger>
            </TabsList>
            <TabsContent value="details">
              <MetadataPanel articleId={article.id} meta={doc.meta} onMeta={(p) => change((d) => ({ ...d, meta: { ...d.meta, ...p } }))} eras={eras} autoMinutes={autoMinutes} enStatus={enStatus} onEnStatus={setEnStatus} />
            </TabsContent>
            <TabsContent value="links"><LinksPanel links={doc.links} onLinks={(links) => change((d) => ({ ...d, links }))} /></TabsContent>
            <TabsContent value="review">
              <ReviewPanel articleId={article.id} reviews={data.reviews} reviewedBy={data.reviewedBy} blocks={doc.body} canComment={canComment} anchor={anchor} onAnchor={setAnchor} />
            </TabsContent>
            <TabsContent value="history">
              <VersionPanel articleId={article.id} versions={data.versions} current={data.article.version} canRestore={editable && canMl} restoreHint="Restore is available to editors while the article is a draft." />
            </TabsContent>
          </Tabs>
        </aside>
      </div>
    </EditorProvider>
  );
}
