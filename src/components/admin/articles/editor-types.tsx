"use client";
import { createContext, useContext } from "react";
import type { Block } from "@/lib/content/types";

export type LangDoc = { title: string; summary: string; keyPoints: string[] };
export type Item = { id: string; slug?: string; label: string; kind?: string; disputed?: boolean; author?: string | null };
export type MediaRef = { id: string; url: string };
export type Meta = {
  eraId: string; topicId: string | null; sortOrder: number; readingMinutes: number; readingAuto: boolean;
  cover: MediaRef | null; audio: MediaRef | null; videoUrl: string; dailyStory: boolean; featuredOn: string;
};
export type Links = { references: Item[]; people: Item[]; events: Item[]; places: Item[]; glossary: Item[] };
export type Doc = { ml: LangDoc; en: LangDoc; body: Block[]; meta: Meta; links: Links };
export type EraOpt = { id: string; name: string; topics: { id: string; name: string }[] };

/** What the current user may change. Computed from role + status, but ALSO enforced by the server. */
export type Lock = { ml: boolean; en: boolean; structure: boolean; meta: boolean };

type Ctx = { lock: Lock; addReference: (r: Item) => void };
const EditorCtx = createContext<Ctx>({ lock: { ml: true, en: true, structure: true, meta: true }, addReference: () => {} });
export const EditorProvider = EditorCtx.Provider;
export const useEditor = () => useContext(EditorCtx);
