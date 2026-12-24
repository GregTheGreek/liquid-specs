import { defineConfig } from "vitest/config";
export default defineConfig({ test: { environment: "happy-dom", include: ["*.e2e.tsx"] }, esbuild: { jsx: "automatic" } });
