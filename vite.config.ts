/// <reference types="vitest/config" />
import { defineConfig, type UserConfig } from "vite";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["**/*.test.ts"],
    includeSource: ["service/**/*.ts"],
  },
  define: {
    "import.meta.vitest": "undefined",
  },
}) satisfies UserConfig;
