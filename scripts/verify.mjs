#!/usr/bin/env node
// Runs a pinned contract against a local implementation.
//
//   node scripts/verify.mjs <implementation-dir>                  checks at the pinned revision
//   node scripts/verify.mjs <implementation-dir> --revision <rev>  a different release, same source
//   node scripts/verify.mjs <implementation-dir> --latest          the newest release on the pinned major
//   node scripts/verify.mjs <implementation-dir> --worktree        the uncommitted contract (authors only)
//
// <implementation-dir> holds liquid.json, the tracking record. The verifier extracts
// the contract directory and the shared harness exactly as they were at the revision,
// so later edits to either cannot change what a pin means. It works offline and never
// writes to the implementation directory.
//
// The checks run on the application's own copies of the packages the SPEC's `Requires:`
// line names (react and react-dom when it has none, as every React contract does): the
// verifier resolves them from the implementation directory the way Node would for the
// app's code, and sends every import of them, from the harness and the implementation
// alike, to that one copy. A contract that requires nothing needs nothing installed.
// The verifier brings only Vitest and a DOM (happy-dom).

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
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
const latest = args.includes("--latest");
if ([worktree, latest, args.includes("--revision")].filter(Boolean).length > 1) usage();

function usage() {
  console.error("usage: node scripts/verify.mjs <implementation-dir> [--revision <rev> | --latest | --worktree]");
  process.exit(2);
}

const git = (...gitArgs) => execFileSync("git", gitArgs, { cwd: liquidRoot, encoding: "utf8" }).trim();

const record = JSON.parse(readFileSync(join(implDir, "liquid.json"), "utf8"));
const { contract } = record;
const impl = record.implementation;
const target = resolve(implDir, impl.adapter ?? impl.file);
if (!existsSync(target)) throw new Error(`Implementation not found: ${target}`);

// Teams pull coverage updates and conflict fixes and ignore majors (CONTRIBUTING.md,
// Releases). --latest finds the newest release with the pin's major in any branch of
// the contract history; a release's revision is the first commit whose SPEC.md
// carries that Release line.
const parseVersion = (v) => v.split(".").map(Number);
const newer = (a, b) => {
  const [x, y] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};
let latestRelease;
if (latest) {
  const major = parseVersion(record.release)[0];
  const specPath = `contracts/${contract}/SPEC.md`;
  const commits = git("log", "--all", "--reverse", "--format=%H", "--", specPath).split("\n").filter(Boolean);
  for (const sha of commits) {
    const release = git("show", `${sha}:./${specPath}`).match(/^Release: (\S+)/m)?.[1];
    if (!release || parseVersion(release)[0] !== major) continue;
    if (!latestRelease || newer(release, latestRelease.release)) latestRelease = { release, sha };
  }
  if (!latestRelease) {
    console.error(`FAIL: no ${major}.x release of ${contract} in the contract history.`);
    process.exit(1);
  }
}

let snapshot;
let revisionLabel;
if (worktree) {
  snapshot = liquidRoot;
  revisionLabel = "working tree";
} else {
  const rev = latestRelease?.sha ?? flag("--revision") ?? record.source.revision;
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
// The packages the application must supply, from the SPEC's `Requires:` line. Contracts
// written before that line existed are React contracts.
const requiresLine = spec.match(/^Requires: (.+)$/m)?.[1].trim() ?? "react, react-dom";
const required = requiresLine === "nothing" ? [] : requiresLine.split(",").map((name) => name.trim());

// Resolve each required package the way the application's own code would, starting at the implementation.
const appRequire = createRequire(join(implDir, "liquid-resolve.js"));
const appPackage = (name) => {
  try {
    const file = appRequire.resolve(`${name}/package.json`);
    return { dir: dirname(file), version: JSON.parse(readFileSync(file, "utf8")).version };
  } catch {
    return undefined;
  }
};
const appPackages = Object.fromEntries(required.map((name) => [name, appPackage(name)]));
const missing = required.find((name) => !appPackages[name]);
if (missing) {
  console.error(
    `FAIL: environment: ${missing} is not installed where ${relative(liquidRoot, implDir) || "."} can import it. ` +
      `Install the application's dependencies first; the checks run on the application's ${missing} and never bring their own.`,
  );
  process.exit(1);
}
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const sharedPattern = (extra) => {
  const names = [...required, ...extra].map(escapeRegExp);
  return names.length ? `^(${names.join("|")})(\\/.*)?$` : undefined;
};

// A per-run config wraps the pinned harness config, so older pins also run on the app's React
// (or whatever packages the SPEC requires).
// It lives under .liquid/ so its own imports resolve from this repository.
mkdirSync(join(liquidRoot, ".liquid"), { recursive: true });
const out = mkdtempSync(join(liquidRoot, ".liquid", "run-"));
const jsonFile = join(out, "result.json");
const runConfig = join(out, "vitest.config.mjs");
const appConfig = record.runner?.vitestConfig && resolve(implDir, record.runner.vitestConfig);
if (appConfig) {
  // The application's own runner: its Vitest, its config (plugins, path aliases, DOM
  // environment, setup files), with only the root, the included files and the
  // implementation alias replaced. Bare imports from the contract and harness, such as
  // react and vitest, resolve as if the application had imported them.
  if (!existsSync(appConfig)) throw new Error(`Vitest config not found: ${appConfig}`);
  writeFileSync(
    runConfig,
    `import { createRequire } from "node:module";
import { isAbsolute, resolve } from "node:path";
import loaded from ${JSON.stringify(appConfig)};

const appDir = ${JSON.stringify(dirname(appConfig))};
const appImporter = ${JSON.stringify(join(implDir, "liquid-resolve.js"))};
const appRequire = createRequire(appImporter);
const app = typeof loaded === "function" ? await loaded({ command: "serve", mode: "test" }) : await loaded;
const appTest = app.test ?? {};
const aliases = Array.isArray(app.resolve?.alias)
  ? app.resolve.alias
  : Object.entries(app.resolve?.alias ?? {}).map(([find, replacement]) => ({ find, replacement }));
const setupFiles = [appTest.setupFiles ?? []].flat().map((f) => (isAbsolute(f) ? f : resolve(appTest.root ?? appDir, f)));

export default {
  ...app,
  root: ${JSON.stringify(snapshot)},
  server: { ...app.server, fs: { ...app.server?.fs, allow: [...(app.server?.fs?.allow ?? []), ${JSON.stringify(snapshot)}, appDir, ${JSON.stringify(implDir)}] } },
  resolve: {
    ...app.resolve,
    alias: [{ find: "liquid:implementation", replacement: ${JSON.stringify(target)} }, ...aliases],
  },
  plugins: [
    ...(app.plugins ?? []),
    {
      name: "liquid-app-imports",
      enforce: "pre",
      async resolveId(id, importer) {
        if (!new RegExp(${JSON.stringify(sharedPattern(["vitest"]))}).test(id)) return;
        if (importer && !importer.startsWith(${JSON.stringify(snapshot + "/")})) return;
        // Not this.resolve for react: the app's React plugin dedupes it from the root, which is the contract snapshot here.
        if (!id.startsWith("vitest")) return appRequire.resolve(id);
        return this.resolve(id, appImporter, { skipSelf: true });
      },
    },
  ],
  test: {
    ...appTest,
    root: ${JSON.stringify(snapshot)},
    dir: ${JSON.stringify(snapshot)},
    include: [${JSON.stringify(`contracts/${contract}/tests/**/*.check.ts`)}],
    exclude: [],
    setupFiles: [...setupFiles, ${JSON.stringify(join(snapshot, "harness", "setup.ts"))}],
    coverage: { enabled: false },
    passWithNoTests: false,
    allowOnly: false,
  },
};
`,
  );
} else writeFileSync(
  runConfig,
  `import { createRequire } from "node:module";
import base from ${JSON.stringify(join(snapshot, "harness", "vitest.config.ts"))};

const appRequire = createRequire(${JSON.stringify(join(implDir, "liquid-resolve.js"))});

export default {
  ...base,
  test: {
    ...base.test,
    include: [${JSON.stringify(`contracts/${contract}/tests/**/*.check.ts`)}],
    // A record whose environment.dom is "none" runs the checks in Node with no DOM.
    ${record.environment?.dom === "none" ? 'environment: "node",' : ""}
  },
  plugins: [
    ...(base.plugins ?? []),
    {
      name: "liquid-app-react",
      enforce: "pre",
      resolveId(id) {
        if (new RegExp(${JSON.stringify(sharedPattern([]) ?? "(?!)")}).test(id)) return appRequire.resolve(id);
      },
    },
  ],
};
`,
);
const env = { ...process.env, LIQUID_IMPLEMENTATION: target };
if (!impl.adapter && impl.export) env.LIQUID_EXPORT = impl.export;
else delete env.LIQUID_EXPORT;

console.log(`Contract:       ${contract} ${release} (${revisionLabel})`);
console.log(`Pinned:         ${record.release} (${String(record.source.revision).slice(0, 12)})`);
if (latestRelease) {
  const major = parseVersion(record.release)[0];
  console.log(
    `Latest:         ${latestRelease.release} is the newest ${major}.x release` +
      (newer(latestRelease.release, record.release) ? "" : `; the pin is already current`),
  );
}
const recorded = record.environment?.react;
const { react: appReact, "react-dom": appReactDom } = appPackages;
if (appReact && appReactDom) {
  console.log(
    `React:          ${appReact.version}, react-dom ${appReactDom.version} (${relative(liquidRoot, appReact.dir)})` +
      (recorded && recorded !== appReact.version ? `; the record says ${recorded}` : ""),
  );
}
const others = required.filter((name) => name !== "react" && name !== "react-dom");
if (!required.length) console.log("Requires:       nothing from the application");
else if (others.length) console.log(`Requires:       ${others.map((name) => `${name} ${appPackages[name].version}`).join(", ")}`);
console.log(`Implementation: ${relative(liquidRoot, target)}${impl.adapter ? ` (adapter for ${impl.file} ${impl.export})` : ` export ${impl.export}`}`);
console.log("");

let runner = [join(liquidRoot, "node_modules", ".bin", "vitest")];
if (appConfig) {
  const appVitest = appPackage("vitest");
  if (!appVitest) {
    console.error("FAIL: environment: the record names the application's Vitest config, but vitest is not installed where the implementation can import it.");
    process.exit(1);
  }
  const bin = JSON.parse(readFileSync(join(appVitest.dir, "package.json"), "utf8")).bin;
  runner = [process.execPath, join(appVitest.dir, typeof bin === "string" ? bin : bin.vitest)];
  console.log(`Runner:         the application's Vitest ${appVitest.version} with ${relative(liquidRoot, appConfig)}\n`);
}
const run = spawnSync(
  runner[0],
  [
    ...runner.slice(1),
    "run",
    "--root", snapshot,
    "--config", runConfig,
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
} finally {
  rmSync(out, { recursive: true, force: true });
}

const total = result.numTotalTests;
const passed = result.numPassedTests;
const notRun = total - passed - result.numFailedTests;
const ok = run.status === 0 && total > 0 && passed === total;
console.log(
  `\n${ok ? "PASS" : "FAIL"}: ${contract} ${release} (${revisionLabel}) against ${relative(liquidRoot, implDir)}: ` +
    `${passed}/${total} checks passed${notRun ? `, ${notRun} not run` : ""}.`,
);
if (ok && latestRelease && newer(latestRelease.release, record.release)) {
  console.log(`To take it, set "release": "${latestRelease.release}" and "source.revision": "${latestRelease.sha}" in liquid.json.`);
}
process.exit(ok ? 0 : 1);
