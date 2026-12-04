"use client";
import { useEffect, useRef } from "react";
import { recordArticleView, saveReadingProgress } from "@/server/actions/library";

const SEND_EVERY_MS = 10_000;

/** Records the view (server dedupes per 30 min), sends scroll progress at most every 10 s and when the page is hidden, and resumes with ?resume=1. Renders nothing. Guests: the server action answers SIGN_IN_REQUIRED and tracking stops. */
export function ReadingTracker({ slug, percent }: { slug: string; percent: number }) {
  const pct = useRef(0);
  const sent = useRef(0);
  const lastAt = useRef(0);
  const enabled = useRef(true);
  const timer = useRef<number | undefined>(undefined);
  pct.current = Math.max(pct.current, percent);

  useEffect(() => {
    let live = true;
    recordArticleView({ slug }).then((r) => {
      if (!live) return;
      if (!r.ok) { if (r.code === "SIGN_IN_REQUIRED") enabled.current = false; return; }
      sent.current = r.percent;
      if (new URLSearchParams(window.location.search).get("resume") === "1" && r.percent > 0 && !window.location.hash) {
        const el = document.querySelector<HTMLElement>("article");
        if (el) {
          const total = el.offsetHeight - window.innerHeight * 0.6;
          const top = el.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: top + (r.percent / 100) * total, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }
      }
    }).catch(() => {});
    return () => { live = false; };
  }, [slug]);

  const flush = () => {
    if (!enabled.current || pct.current <= sent.current) return;
    const value = pct.current;
    lastAt.current = Date.now();
    sent.current = value;
    saveReadingProgress({ slug, percent: value }).then((r) => { if (!r.ok && r.code === "SIGN_IN_REQUIRED") enabled.current = false; }).catch(() => { sent.current = Math.min(sent.current, value - 1); });
  };

  // throttle: at most one request per 10 s (trailing send)
  useEffect(() => {
    if (!enabled.current || pct.current <= sent.current) return;
    const wait = Math.max(0, SEND_EVERY_MS - (Date.now() - lastAt.current));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, wait);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [percent]);

  // On leaving: sendBeacon to a route handler (server actions cannot be sent reliably while the page unloads).
  useEffect(() => {
    const leave = () => {
      if (!enabled.current || pct.current <= sent.current) return;
      const body = JSON.stringify({ slug, percent: pct.current });
      const ok = typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/library/progress", new Blob([body], { type: "text/plain" }));
      if (ok) sent.current = pct.current; else flush();
    };
    const vis = () => { if (document.visibilityState === "hidden") leave(); };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", vis);
    return () => { window.removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", vis); leave(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  return null;
}
