import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "src/test/server-only-stub.ts"), // the real package throws outside React Server Components
    },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"], fileParallelism: false },
});
