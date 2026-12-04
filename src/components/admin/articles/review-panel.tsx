"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { BLOCK_LABEL } from "@/i18n/strings-admin-articles";
import type { Block } from "@/lib/content/types";
import { addCommentAction, resolveCommentAction } from "@/server/actions/cms-articles";
import type { EditorData } from "@/server/cms/articles";

const VERDICT = { COMMENT: "Comment", CHANGES_REQUESTED: "Changes requested", APPROVED: "Approved" } as const;

export function ReviewPanel({ articleId, reviews, reviewedBy, blocks, canComment, anchor, onAnchor }: {
  articleId: string; reviews: EditorData["reviews"]; reviewedBy: EditorData["reviewedBy"]; blocks: Block[]; canComment: boolean; anchor: string | null; onAnchor: (id: string | null) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (anchor) box.current?.focus(); }, [anchor]);
  const label = (id: string | null) => {
    if (!id) return "General";
    const i = blocks.findIndex((b) => b.id === id);
    return i < 0 ? "Block removed" : `Block ${i + 1} (${BLOCK_LABEL[blocks[i].type]})`;
  };

  const add = () => start(async () => {
    setError("");
    const r = await addCommentAction({ articleId, anchor, body: text });
    if (!r.ok) { setError(r.error); return; }
    setText(""); onAnchor(null); toast.success("Comment added"); router.refresh();
  });
  const resolve = (commentId: string, resolved: boolean) => start(async () => {
    const r = await resolveCommentAction({ commentId, resolved });
    if (!r.ok) { toast.error(r.error); return; }
    router.refresh();
  });

  const comments = reviews.filter((r) => r.verdict !== "APPROVED" && (r.verdict === "COMMENT" || r.body));
  const verdicts = reviews.filter((r) => r.verdict !== "COMMENT");

  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-xl bg-cream-100 px-3 py-2 text-sm">
        {reviewedBy ? <>Reviewed by <b>{reviewedBy.name}</b> on {new Date(reviewedBy.date).toLocaleDateString()}</> : "Not yet approved by a scholarly reviewer."}
      </p>

      {canComment ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="review-comment" className="text-sm font-semibold">
            New comment on: <span className="font-bold">{label(anchor)}</span>
            {anchor && <button type="button" onClick={() => onAnchor(null)} className="ms-2 text-xs underline">Make general</button>}
          </label>
          <Textarea id="review-comment" ref={box} rows={3} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Use the Comment button on a block to anchor it" />
          {error && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{error}</p>}
          <div><Button type="button" size="sm" disabled={pending || !text.trim()} onClick={add}>Add comment</Button></div>
        </div>
      ) : <p className="text-sm text-brown-600">Your role can read review comments but not add them.</p>}

      <div>
        <h3 className="mb-2 text-sm font-bold text-brown">Comments ({comments.length})</h3>
        {comments.length === 0 && <p className="text-sm text-brown-600">No comments yet.</p>}
        <ul className="flex flex-col gap-2">
          {comments.map((c) => (
            <li key={c.id} className={`rounded-xl border p-3 text-sm ${c.resolved ? "border-cream-300 bg-cream-100/60 opacity-70" : "border-amber bg-cream-50"}`}>
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-brown-600">
                <b className="text-ink">{c.reviewer}</b><span>{new Date(c.createdAt).toLocaleString()}</span><span>v{c.version}</span>
                {c.anchor ? <a href={`#block-${c.anchor}`} className="font-semibold underline">{label(c.anchor)}</a> : <span>General</span>}
                {c.verdict === "CHANGES_REQUESTED" && <Badge tone="danger">Changes requested</Badge>}
                {c.resolved && <Badge tone="success">Resolved</Badge>}
              </div>
              <p className="whitespace-pre-wrap">{c.body}</p>
              {canComment && <Button type="button" variant="ghost" size="sm" className="mt-1" disabled={pending} onClick={() => resolve(c.id, !c.resolved)}>{c.resolved ? "Reopen" : "Mark resolved"}</Button>}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-bold text-brown">Verdict history</h3>
        {verdicts.length === 0 && <p className="text-sm text-brown-600">No verdicts yet.</p>}
        <ul className="flex flex-col gap-1.5 text-sm">
          {verdicts.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-2"><Badge tone={v.verdict === "APPROVED" ? "success" : "danger"}>{VERDICT[v.verdict]}</Badge>{v.reviewer} · v{v.version} · {new Date(v.createdAt).toLocaleDateString()}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
