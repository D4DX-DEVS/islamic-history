import "server-only";
import { parseSettings, type StoredSettings } from "@/components/account/settings-defaults";
import { getViewer } from "./session";

/** The account settings of whoever is viewing the page; the defaults for guests. */
export const getViewerSettings = async (): Promise<StoredSettings> => parseSettings((await getViewer())?.settings);
