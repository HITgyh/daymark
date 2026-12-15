import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    // The default threads pool is unstable on this Windows/Node build; the VM
    // pool runs both pure-logic and jsdom component tests reliably.
    pool: "vmThreads",
    // Pure logic tests run in node; component tests opt into jsdom with a
    // per-file `// @vitest-environment jsdom` pragma.
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
