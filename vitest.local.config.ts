// Runs the implementations' own tests, the way each team's app would.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "happy-dom", include: ["implementations/*/tests/**/*.local.ts"] },
});
