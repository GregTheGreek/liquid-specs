// Runs one contract's checks against one implementation. Use scripts/verify.mjs,
// which sets LIQUID_IMPLEMENTATION from the tracking record.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const implementation = process.env.LIQUID_IMPLEMENTATION;
if (!implementation) {
  throw new Error("LIQUID_IMPLEMENTATION is not set. Run checks through scripts/verify.mjs.");
}

export default defineConfig({
  resolve: { alias: { "liquid:implementation": implementation } },
  test: {
    environment: "happy-dom",
    include: ["contracts/*/tests/**/*.check.ts"],
    setupFiles: [fileURLToPath(new URL("./setup.ts", import.meta.url))],
    // Every check is mandatory. An empty run or a skipped check must not read as a pass.
    passWithNoTests: false,
    allowOnly: false,
  },
});
