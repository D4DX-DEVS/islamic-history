"use client";
// One media-library picture with its caption and credit, used for article covers and under book sub-headings.
import type { Locale } from "@/i18n/messages";
import { tr, type ImageRef } from "@/lib/content/types";
import { DataSaverProvider, LoadOnRequest } from "./data-saver";

export function Picture({ img, locale, eager }: { img: ImageRef; locale: Locale; /** Near the top of the page: load at once. */ eager?: boolean }) {
  const caption = tr(img.caption, locale);
  return (
    <figure>
      <LoadOnRequest kind="image" label={tr(img.alt, locale)} locale={locale}>
        {/* eslint-disable-next-line @next/next/no-img-element -- admin-provided media URLs */}
        <img src={img.url} alt={tr(img.alt, locale)} loading={eager ? "eager" : "lazy"} className="mx-auto max-h-[520px] w-auto max-w-full rounded-2xl border border-[color:var(--line)]" />
      </LoadOnRequest>
      {(caption || img.credit) && (
        <figcaption className="mt-2 text-center text-sm leading-relaxed text-[color:var(--muted)]">{caption}{caption && img.credit && " · "}{img.credit}</figcaption>
      )}
    </figure>
  );
}

/** The pictures of one sub-heading, one below the other. */
export function Pictures({ items, locale, dataSaver }: { items: ImageRef[]; locale: Locale; dataSaver: boolean }) {
  return (
    <DataSaverProvider on={dataSaver}>
      <div className="mb-6 mt-4 flex flex-col gap-5">{items.map((p) => <Picture key={p.mediaId} img={p} locale={locale} />)}</div>
    </DataSaverProvider>
  );
}
