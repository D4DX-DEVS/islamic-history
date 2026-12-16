import type { EntityDef } from "./types";
import { dynasties, eras, events, people, places, topics } from "./entities-a";
import { banners, glossary, maps, notifications, references, timeline } from "./entities-b";
import { books } from "../books-fields";

export * from "./types";
export { markerFields, routeFields } from "./entities-b";
export { RELATION_KINDS } from "./entities-a";

export const ENTITY_LIST: readonly EntityDef[] = [eras, topics, people, events, places, dynasties, references, glossary, timeline, maps, banners, notifications, books];
const BY_KEY = new Map(ENTITY_LIST.map((e) => [e.key, e]));
/** Registry lookup; unknown keys return undefined (pages must call notFound()). */
export const getEntityDef = (key: string): EntityDef | undefined => BY_KEY.get(key);
