# Experiment 005: the full loop on a real application

**The loop closed, on the pass-with-a-pin-change branch.** A real open-source app, [mcollina/githuman](https://github.com/mcollina/githuman) at `f88b67a`, adopted media-query 1.0.0 against its own `useMediaQuery` through its own Vitest. A later release, 1.1.0, added a check taken from a defect found in two other repositories. githuman passed it with no source change. A control showed that the new check guards one line in githuman that its own tests do not cover.

This experiment asked whether a contract survives contact with code this repository did not write: a real hook with its own customization and tests, a real divergence found elsewhere, and the app's own test tooling. The sections below say what ran, what was real and what was staged, how long each step took, and what still stops an outside developer from doing this alone.

## The app was chosen before the new check existed

githuman was picked from a GitHub code search for small React 19 apps that keep their own media query, debounce, event-callback or merge-refs hook next to a test file. It fit best: one package rather than a monorepo, React 19.2.3, Vitest 4.0.17 with jsdom, an `@/` path alias, 187 passing web tests, and a hook with its own customization. The [hook](https://github.com/mcollina/githuman/blob/f88b67a224ebdd4f3c942dea1dff7f83c38befcc/src/web/hooks/useMediaQuery.ts) guards against a missing `window.matchMedia` and exports a `useIsMobile` wrapper. Four components use it.

At that point no check MQ-5.b existed, and nothing in the search favoured an app that would pass one.

## Adoption took one file, and the checks run on the app's own Vitest

| Step | App-side change | Time |
| --- | --- | --- |
| Baseline: `npm ci`, `vitest run` | none | 9 s install, 18 s tests: 187/187 |
| Adopt media-query 1.0.0 | new `liquid/media-query/liquid.json` ([as adopted](app/liquid.1.0.0.json)) | about a minute to write; 1 s to run: 6/6 |
| Wire into the app's scripts | one `test:contracts` line in package.json ([diff](app/package.json.diff)) | under a minute |
| Take release 1.1.0 | two fields in the record ([after](app/liquid.1.1.0.json)) | 1 s to run: 7/7 |

The first adoption ran on Liquid's own Vitest 5 and happy-dom, as experiments 001 to 004 did. That left two gaps: the checks did not run on the app's tooling, and an implementation that imports through `@/` could not load. Both are now closed in commit 7524ced (`scripts/verify.mjs`). A record can name the app's Vitest config, and the verifier then starts the app's Vitest with the app's plugins, aliases, DOM environment and setup files. The run prints `Runner: the application's Vitest 4.0.17`, and failure reports print `React 19.2.3 ... jsdom DOM`. As a probe, an implementation file that re-exports the hook through `@/hooks/useMediaQuery` failed to load on the old runner and passed 6/6 on the new one.

## The new check came from iTwin and Slip, not from githuman

The candidate check was run against 68 public `useMediaQuery` copies downloaded from GitHub at their default branch on 2026-12-24 ([full table](public-copies.tsv)). Three fail only MQ-5.b, and all three pass 1.0.0:

| Repository | Pattern | 1.0.0 | 1.1.0 |
| --- | --- | --- | --- |
| [iTwin/react-hooks](https://github.com/iTwin/react-hooks/blob/00e2fc8387bfd6e92c2b2a141a848468f6e5e7df/src/html-hooks.ts) (Bentley) | `useState(mediaMatch.matches)` once, then only `addListener` | 6/6 | 6/7, MQ-5.b |
| [Laginho/Slip](https://github.com/Laginho/Slip/blob/22b3724ef1d936b5df8197fdf7f1e29e6ed132fb/src/useMediaQuery.ts) | githuman's hook minus one line | 6/6 | 6/7, MQ-5.b |
| vincenzo-afk/KingstonConnect | same pattern; no license, so no record kept | 6/6 | 6/7, MQ-5.b |

All three read `matches` only in the `useState` initializer. When the query prop changes to one that already matches, they keep the old query's answer until the window next crosses the new breakpoint. Rule MQ-5 already forbade this ("the value follows the new query"). Check MQ-5.a missed it because both of its queries read `false` at the switch. So 1.1.0 is a coverage update: new check MQ-5.b, no rule change ([CHANGELOG](../../contracts/media-query/CHANGELOG.md), commit 5ad873c). iTwin and Slip are kept as pinned public implementations in `implementations/media-query/wild/`. Their runs are in [runs/](runs/).

## githuman passed 1.1.0 unchanged, and the control shows why

```
PASS: media-query 1.1.0 (5ad873c2bff2) against githuman: 7/7 checks passed.
```

githuman's effect calls `setMatches(mediaQuery.matches)` before it subscribes. That one line is the whole difference from Slip. Removing it ([control diff](control/useMediaQuery.control.diff)) gives:

| With the line removed | Result |
| --- | --- |
| githuman's own 6 media-query tests | pass |
| media-query 1.0.0 | 6/6 pass ([output](control/1.0.0-passes.txt)) |
| media-query 1.1.0 | 6/7, MQ-5.b fails ([trace](control/1.1.0-fails.txt)) |

```
Contract media-query, rule MQ-5, check MQ-5.b: switching to a query that already matches reads true without a change event
Environment: React 19.2.3, react-dom/client createRoot, <StrictMode>, development build, jsdom DOM in Node 26.15.1
  1. (prefers-color-scheme: dark) matches before mount; (min-width: 768px) does not
  2. mount in <StrictMode>: <Consumer query="(min-width: 768px)">
  3. rerender: query="(prefers-color-scheme: dark)"
Mismatch in A's last committed value after switching:
  expected: A: true
  observed: A: false
```

So githuman now has a check that a future edit cannot drop that line silently, and the check came from someone else's bug. With the line in place, githuman's full suite still passes 187/187, and typecheck and lint pass.

To rerun everything from a fresh clone (about 40 s):

```sh
bash experiments/005-loop/reproduce.sh
```

## Real versus staged

| Part | Real or staged |
| --- | --- |
| The app, its hook, its customization, its tests and its tooling | Real, unchanged upstream code at `f88b67a` |
| The divergence behind MQ-5.b | Real, in iTwin/react-hooks, Slip and KingstonConnect, found by running the check |
| Adoption, the record and the `test:contracts` script | Written by this agent, not by a githuman maintainer; never pushed |
| The release and its contract repository | This local repository, with no remote; the record's `source.repository` says so |
| The repair branch | Not exercised on githuman, which needed no repair. The control diff stands in for a broken version. A repair of a real app with real customization was last shown in experiment 001, on staged code |

## Older checks misread some public copies

The 68-copy run also surfaced problems in the contract itself. They do not affect githuman, but the next release should handle them:

- **A contract conflict in MQ-2.a.** princeampofo's hook starts at `undefined` and then reads `false`. The SPEC leaves the first-render value open, but MQ-2.a compares every committed value, including that first one, so the hook fails. This is the same kind of conflict as MR-7 in merge-refs 1.1.1.
- **The fake `matchMedia` is too thin for some real code.** Its change events are plain objects, so johndoe6345789/hooks, which tests `e instanceof MediaQueryListEvent`, fails MQ-2.a, MQ-3.a and MQ-5.a. That may be a false failure.
- **Three hooks listen to `window` resize instead of the query list** (UMAprotocol, gubo97000, mrclay). The fake cannot fire resize. They really would miss changes to non-width queries such as `prefers-color-scheme`, but their failures on width queries are not proof of a bug.
- **Two copies take a different argument** (a number, or `{ min, max }`) and would need an adapter. One copy has only a default export and did not load.
- **pillarwallet/x never removes its listener.** This is a real failure, in MQ-3.a, MQ-4.a and MQ-5.a.

## What an outside developer still cannot do alone

- **Get the contract.** It lives in a local repository with no remote. The record's `test:contracts` script assumes a sibling checkout at `../../liquid-react`. A published repository URL, or a package that ships `verify.mjs`, the harness and the contracts, is needed first.
- **Learn about a coverage update.** Nothing tells githuman that 1.1.0 exists; someone has to read the CHANGELOG. Only coverage updates and conflict fixes matter here, since teams ignore majors (CONTRIBUTING.md, Releases), so a check that runs the newest ones on the pinned major unattended would be safe.
- **Run it in CI without a second checkout.** The verifier extracts pins with `git archive`, so it needs the contract repository's history locally.
- **Trust the trace without reading the check.** The failure report is clear, but `Consumer`, `t.of` and the fake `matchMedia` live in the check file, so understanding why "A: false" is wrong takes reading 30 lines of test code.
- **Use another test runner.** The runner option covers Vitest only. Jest apps, such as Youtarr, still run on Liquid's Vitest and happy-dom.

## What was awkward

- The record sits in `liquid/media-query/` with `"file": "../../src/web/hooks/useMediaQuery.ts"`, because one directory holds one record. An app tracking four contracts gets four folders of one file each.
- Merging the app's Vite config takes special cases: `resolve.dedupe` from `@vitejs/plugin-react` pinned React to the contract snapshot's copy, and Vite's `fs.allow` blocked the app's setup file. Both are handled in the verifier now, but the next app's config will find others.
- Old pins keep their old harness, so a 1.0.0 report run on jsdom still says "happy-dom DOM". Only snapshots from 7524ced onward name the DOM correctly.
