/**
 * Sign-out / account-deletion hygiene: the service worker stores public pages whose HTML can include the signed-in header
 * (name initial, account menu). Ask the active worker to drop its page + image runtime caches and delete those Cache Storage
 * entries from the page too (covers a worker that is not controlling this page yet). User downloads (`ih-saved-*`) are kept.
 * Best-effort and fire-and-forget safe: never throws.
 */
export const PRIVATE_CACHE_PATTERN = /^ih-(pages|images)-/;

export async function clearPrivateCaches(): Promise<void> {
  try {
    if (typeof navigator !== "undefined") navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_RUNTIME" });
  } catch { /* ignore */ }
  try {
    if (typeof caches === "undefined") return;
    const names = await caches.keys();
    await Promise.all(names.filter((n) => PRIVATE_CACHE_PATTERN.test(n)).map((n) => caches.delete(n).catch(() => false)));
  } catch { /* ignore */ }
}
