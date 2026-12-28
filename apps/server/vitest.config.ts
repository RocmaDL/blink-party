import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    // Les parties de bots se jouent dans `beforeAll` : sur un PC chargé, 30 s ne suffisaient pas et leurs essais étaient
    // sautés sans bruit.
    hookTimeout: 120_000,
  },
});
