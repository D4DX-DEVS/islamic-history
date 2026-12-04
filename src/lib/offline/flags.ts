"use client";
import { useEffect, useState } from "react";

/** featureOfflineDownloads from GET /api/flags; defaults to true when the request fails (e.g. offline or route missing). */
export function useOfflineDownloadsFlag(): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    let live = true;
    fetch("/api/flags", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { featureOfflineDownloads?: unknown } | null) => { if (live && j && typeof j.featureOfflineDownloads === "boolean") setOn(j.featureOfflineDownloads); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return on;
}

/** Data saver: the browser's Save-Data hint, or the signed-in user's setting passed by the caller. */
export function browserSaveData(): boolean {
  const c = (typeof navigator !== "undefined" ? (navigator as unknown as { connection?: { saveData?: boolean } }).connection : undefined);
  return !!c?.saveData;
}
