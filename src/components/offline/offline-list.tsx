"use client";
import { useEffect, useState } from "react";
import { S } from "@/i18n/strings-offline";

/** Lists pages readable offline (visited-and-cached plus downloaded) for the /offline fallback. Shows both languages: locale cookie is not read here. */
export function OfflineList() {
  const [urls, setUrls] = useState<string[] | null>(null);
  useEffect(() => {
    (async () => {
      try {
        const names = (await caches.keys()).filter((n) => n.startsWith("ih-pages-") || n === "ih-saved-v1");
        const set = new Set<string>();
        for (const n of names) for (const r of await (await caches.open(n)).keys()) {
          const u = new URL(r.url);
          if (u.pathname.startsWith("/articles/") || u.pathname.startsWith("/eras/") || u.pathname.startsWith("/paths/")) set.add(u.pathname);
        }
        setUrls([...set].sort());
      } catch { setUrls([]); }
    })();
  }, []);
  if (urls === null) return null;
  return (
    <section aria-label="Readable offline" className="mt-6">
      <h2 className="font-head text-xl">{S.ml.offlineList} · {S.en.offlineList}</h2>
      {urls.length === 0 ? <p className="mt-2 text-sm">{S.ml.offlineListEmpty} · {S.en.offlineListEmpty}</p> : (
        <ul className="mt-2 grid list-none gap-2 p-0">
          {urls.map((u) => (
            <li key={u}><a href={u} className="inline-flex min-h-11 items-center underline underline-offset-4">{decodeURIComponent(u)}</a></li>
          ))}
        </ul>
      )}
    </section>
  );
}
