# Experiment: debounce, the first contract without React

**The convention carried over unchanged. Only the tooling assumed React.** `contracts/debounce` uses the same SPEC, rule IDs, check IDs, CHANGELOG, tracking record and adapters as the React contracts. To run it, the harness needed a React-free entry (`harness/plain.ts`) and the verifier needed to stop requiring React. A copy outside this repository, with no `node_modules` at all, passes 10/10 in Node with no DOM.

Across 12 published packages and 16 public copies, the contract found one real bug that ships to users: react-scrollable-anchor 0.6.1 passes the CommonJS module wrapper's arguments to your function. It found two copies that clearly meant to forward `this` and lose it. It also turned up two splits in what "debounce" means, and three wrong checks, all fixed before release.

## Why debounce

It is the utility people paste most often. lodash.debounce alone has about 70 million weekly downloads, and GitHub code search for `export function debounce` or `export const debounce` returns hundreds of hand-written copies. It is small enough to specify fully, and its behaviour depends only on time, which fake timers make deterministic. It also has a React sibling here (`debounced-callback`), so the two can be compared directly. Deep equality has no time dimension but argues endlessly about edge cases (NaN, -0, prototypes). Retry-with-backoff is less often copied verbatim.

## The contract

Five rules ([SPEC](../../contracts/debounce/SPEC.md)), ten checks, `wait` = 100 ms on fake timers:

| Rule | What a caller observes |
| --- | --- |
| DE-1 | A burst calls `fn` once, `wait` ms after its last call, with exactly that call's arguments |
| DE-2 | Calls more than `wait` apart each call `fn` |
| DE-3 | `fn` gets the `this` of the last call (a product decision: debounced methods and `function` listeners work) |
| DE-4 | `cancel()` discards a pending call; a later call starts a new burst; `cancel()` with nothing pending does nothing |
| DE-5 | Separate debounced functions never interfere, even over the same `fn` |

Left open: leading edge, `maxWait`, `flush`, the return value, and `wait` of 0.

A SPEC-written implementation passes 10/10. Two plausible broken ones fail only what they break: the common arrow-function snippet fails DE-3, and a module-level timer fails DE-5.

## Published packages

| Package | Score | Failing | Reading |
| --- | --- | --- | --- |
| lodash.debounce 4.0.8, lodash 4.18.1, underscore 1.13.9, es-toolkit 1.54.0, just-debounce-it 3.2.0, debounce-fn 7.0.0, ts-debounce 5.0.1 | 10/10 each | | Conform |
| debounce 4.0.0 (sindresorhus) | 10/10 | | Conforms; its `clear()` is the contract's `cancel()`, renamed in the adapter |
| throttle-debounce 5.0.2 | 8/10 | DE-4.a, DE-4.b | Different meaning: plain `cancel()` turns the function off for good (documented). Its `cancel({ upcomingOnly: true })` passes 10/10 |
| @github/mini-throttle 2.2.1 | 8/10 | DE-4.a, DE-4.b | Same: `cancel()` is permanent |
| radash 12.1.1 | 6/10 | DE-3.a, DE-3.b, DE-4.a, DE-4.b | `cancel()` is permanent and afterwards calls run immediately (documented). It also drops `this`, which its docs do not mention |
| **react-scrollable-anchor 0.6.1** | **0/10** | all | **Real bug**, below |

## Public copies

The 68 most-starred non-fork repositories in the search results are listed in [sample.tsv](sample.tsv), with commit, path and license. I ran 16 MIT or Apache-2.0 copies covering every pattern I saw when reading them. `scripts/fetch-wild.mjs` downloads them at pinned commits; none are committed. Patches only remove imports `debounce` never uses.

| Copy | Score | Failing | Reading |
| --- | --- | --- | --- |
| react-native-google-places-autocomplete, Vue2Leaflet | 10/10 | | Conform |
| pigeon-maps, react-base-table (Autodesk), vue-form, vue-happy-scroll | 7/10 | DE-4.a, DE-4.b, DE-5.b | Correct, but no `cancel()`: out of scope, not a bug |
| hass-browser_mod | 8/10 | DE-3.a, DE-3.b | Has `cancel()`, drops `this` (an arrow function calling `func(...args)`) |
| **formsy-react, layoutit-grid** | 5/10 | DE-3, DE-4, DE-5.b | **Meant to forward `this` and cannot**: `callback.apply(this, args)` sits inside an arrow function, so `this` is the module's `undefined` |
| litedom, smooth-dnd, vue-json-viewer, waveforms | 5/10 | DE-3, DE-4, DE-5.b | Drop `this` deliberately and have no `cancel()` |
| cloud-game | 0/10 | all | Different meaning: runs the first call immediately, then ignores calls for `wait` ms. Its callers (save, load, reload buttons) want exactly that |
| foy | 3/10 | DE-1, DE-3, DE-4, DE-5.b | Different meaning: debounces per distinct argument list, so `"a"`, `"b"`, `"c"` are three bursts |
| **react-scrollable-anchor** (source) | 0/10 | all | **Real bug**, below |

Full verifier output for every run is in [runs/](runs/).

## The real bug: `arguments` inside an arrow function

react-scrollable-anchor's `debounce` returns `() => { const args = arguments; ... }`. An arrow function has no `arguments` of its own. As an ES module the source throws `ReferenceError: arguments is not defined`. The published 0.6.1 package (about 4,000 weekly downloads) is Babel's CommonJS build, where `arguments` is the module wrapper's:

```text
Contract debounce, rule DE-1, check DE-1.c: fn receives exactly the last call's arguments
Mismatch in calls:
  expected: fn("x", 1, {object}) at 100 ms
  observed: fn({object}, function require, {object}, ".../react-scrollable-anchor/lib/utils/func.js", ".../lib/utils") at 100 ms
```

So `fn` always receives `exports, require, module, __filename, __dirname`, and `this` is `undefined`. The package's own two callers (`handleScroll` and `handleHashChange` in `Manager.js`) ignore their arguments, so its users never see it. Anyone who copied the helper does. The package was last published in 2022.

## Three wrong checks, caught before release

None of these needed a harness change. Each was fixed in the check file.

- **underscore failed all 10.** It saves `Date.now` when the module loads, and the checks installed fake timers inside each check, after the import. Its timer kept rescheduling against the real clock. The checks now install fake timers with `vi.hoisted`, before the implementation loads, and reset the clock per check. React contracts that fake timers per check could hit the same problem with a library that saves timer functions on load.
- **ts-debounce timed out on DE-3.b.** That check returned the debounced call's promise from `t.act`, which waited for a promise that only resolves after timers advance.
- **ts-debounce failed with 10/10 passing.** Its `cancel()` rejects the pending promise, nothing handled it, and Vitest's unhandled-rejection error failed the run. The SPEC leaves the return value open, so the checks now ignore a returned promise and its rejection.

My own first throttle-debounce adapter wrapped the call in an arrow function, which dropped `this`, and DE-3 caught it.

## What assumed React, and what changed

| Assumption | Where | Change |
| --- | --- | --- |
| Every contract needs `react` and `react-dom` installed in the app, and every import of them is redirected | `scripts/verify.mjs` | A SPEC may declare `Requires: nothing` (or a package list). The verifier resolves and redirects only those. A SPEC without the line means `react, react-dom`, so every existing pin behaves as before |
| The harness imports React, and `defineContract` refuses anything but React 19 | `harness/index.ts` | New `harness/plain.ts`: the same `defineContract`, `check`, `implementation`, `Trace`, `t.act`, `t.expect` and report format, with no React. `index.ts` is unchanged |
| Checks always run in happy-dom | `harness/vitest.config.ts` | A record with `"environment": { "dom": "none" }` runs in Node with no DOM. Copies that call `window.setTimeout` (hass-browser_mod, waveforms) declare happy-dom and run there |
| Reports print "React x, react-dom/client, StrictMode" | `harness/index.ts` | `plain.ts` prints `Node 26.15.1, no DOM, no React` |
| "A small React utility" | CONTRIBUTING.md, AGENTS.md | Four sentences |

Nothing else needed to change: rule and check IDs, the release table, `--latest`, pins, adapters, `fetch-wild.mjs` and the record format all worked as written. All 91 existing React records give the same verdict line before and after the verifier change, and a React contract against a directory with no React still fails as an environment error.

`harness/plain.ts` duplicates about 100 lines of `index.ts` (Trace, report, `implementation`). `index.ts` could import them from `plain.ts`, but that edits the harness every React pin extracts, so I left it for a separate change.

## What this says about the convention

- **The same name hides different contracts, again.** `cancel()` means "discard the pending call" in lodash, underscore and es-toolkit, and "turn this off for good" in throttle-debounce, mini-throttle and radash. Both are documented and both are reasonable. Like `useIsMounted` (experiment 007), that is two contracts, and DE-4 picks the first.
- **Scope gaps look like failures.** 13 of 16 copies have no `cancel()`. They fail DE-4 and DE-5.b with `debounced.cancel is not a function`, which a reader can recognise, but the verdict is still FAIL. A contract with optional operations, or a separate `cancel` contract, would separate "wrong" from "smaller".
- **`this` is where copies differ most.** 11 of 28 drop it. DE-3 is a product decision, and only formsy-react and layoutit-grid show by their own code that they wanted it.

## Reproduce

Nothing here is committed, so records pin `"revision": "UNRELEASED"` and run with `--worktree`. Committing the release means replacing that with the release commit.

```sh
npm ci
(cd implementations/debounce/npm && npm ci --ignore-scripts --legacy-peer-deps)
node scripts/fetch-wild.mjs debounce/
for d in implementations/debounce/{fresh,naive-arrow,naive-shared-timer} implementations/debounce/npm/*/ implementations/debounce/wild/*/; do
  [ -f $d/liquid.json ] && node scripts/verify.mjs $d --worktree 2>&1 | tail -1
done
```

Not covered: real browsers, real timers, Deno and Bun, and the 52 sampled copies that were only read.
