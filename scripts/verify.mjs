#!/usr/bin/env node
// Runs a pinned contract against a local implementation.
//
//   node scripts/verify.mjs <implementation-dir>                  checks at the pinned revision
//   node scripts/verify.mjs <implementation-dir> --revision <rev>  a different release, same source
//   node scripts/verify.mjs <implementation-dir> --worktree        the uncommitted contract (authors only)
//
// <implementation-dir> holds liquid.json, the tracking record. The verifier extracts
// the contract directory and the shared harness exactly as they were at the revision,
// so later edits to either cannot change what a pin means. It works offline and never
// writes to the implementation directory.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const liquidRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const implDir = args[0] && !args[0].startsWith("--") ? resolve(args[0]) : usage();
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1] ?? usage();
};
const worktree = args.includes("--worktree");

function usage() {
  console.error("usage: node scripts/verify.mjs <implementation-dir> [--revision <rev> | --worktree]");
  process.exit(2);
}

const git = (...gitArgs) => execFileSync("git", gitArgs, { cwd: liquidRoot, encoding: "utf8" }).trim();

const record = JSON.parse(readFileSync(join(implDir, "liquid.json"), "utf8"));
const { contract } = record;
const impl = record.implementation;
const target = resolve(implDir, impl.adapter ?? impl.file);
if (!existsSync(target)) throw new Error(`Implementation not found: ${target}`);

let snapshot;
let revisionLabel;
if (worktree) {
  snapshot = liquidRoot;
  revisionLabel = "working tree";
} else {
  const rev = flag("--revision") ?? record.source.revision;
  const sha = git("rev-parse", "--verify", `${rev}^{commit}`);
  const prefix = git("rev-parse", "--show-prefix").replace(/\/$/, "");
  snapshot = join(liquidRoot, ".liquid", `${contract}@${sha.slice(0, 12)}`);
  if (!existsSync(snapshot)) {
    // Extract beside the final path, then rename, so a failed extraction leaves nothing to reuse.
    const partial = `${snapshot}.partial`;
    rmSync(partial, { recursive: true, force: true });
    mkdirSync(partial, { recursive: true });
    const tree = prefix ? `${sha}:${prefix}` : sha;
    const tar = execFileSync("git", ["archive", tree, "harness", `contracts/${contract}`], {
      cwd: git("rev-parse", "--show-toplevel"),
    });
    execFileSync("tar", ["-x", "-C", partial], { input: tar });
    renameSync(partial, snapshot);
  }
  revisionLabel = sha.slice(0, 12);
}

const spec = readFileSync(join(snapshot, "contracts", contract, "SPEC.md"), "utf8");
const release = spec.match(/^Release: (\S+)/m)?.[1] ?? "unknown";

const out = mkdtempSync(join(tmpdir(), "liquid-"));
const jsonFile = join(out, "result.json");
const env = { ...process.env, LIQUID_IMPLEMENTATION: target };
if (!impl.adapter && impl.export) env.LIQUID_EXPORT = impl.export;
else delete env.LIQUID_EXPORT;

console.log(`Contract:       ${contract} ${release} (${revisionLabel})`);
console.log(`Pinned:         ${record.release} (${String(record.source.revision).slice(0, 12)})`);
console.log(`Implementation: ${relative(liquidRoot, target)}${impl.adapter ? ` (adapter for ${impl.file} ${impl.export})` : ` export ${impl.export}`}`);
console.log("");

const vitest = join(liquidRoot, "node_modules", ".bin", "vitest");
const run = spawnSync(
  vitest,
  [
    "run",
    "--root", snapshot,
    "--config", join(snapshot, "harness", "vitest.config.ts"),
    "--reporter=verbose",
    "--reporter=json",
    `--outputFile.json=${jsonFile}`,
  ],
  { cwd: liquidRoot, env, stdio: "inherit" },
);

let result;
try {
  result = JSON.parse(readFileSync(jsonFile, "utf8"));
} catch {
  console.error(`\nFAIL: the checks did not produce a result (vitest exit ${run.status}).`);
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });

const total = result.numTotalTests;
const passed = result.numPassedTests;
const notRun = total - passed - result.numFailedTests;
const ok = run.status === 0 && total > 0 && passed === total;
console.log(
  `\n${ok ? "PASS" : "FAIL"}: ${contract} ${release} (${revisionLabel}) against ${relative(liquidRoot, implDir)}: ` +
    `${passed}/${total} checks passed${notRun ? `, ${notRun} not run` : ""}.`,
);
process.exit(ok ? 0 : 1);
