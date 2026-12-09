// Runs once when the server starts: validates the environment so a missing or malformed variable stops the boot with a clear
// message, instead of failing on the first request that happens to need it.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./lib/env");
}
