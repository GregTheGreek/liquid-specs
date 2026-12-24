# Experiment 003: checks run on the application's React

**Result: the verifier now runs every check on the application's own React, so a pass describes the React the application ships.** Before this change, a correct hook in an application on React 19.1.2 failed all 9 checks with an error about two copies of React, and the report claimed React 19.3.1. Now the same hook passes 9/9 on 19.1.2, and every implementation from experiments 001 and 002 gives the same result as before.

## Why this came before a second contract

The library research says: "If every new repository needs a custom harness, fix portability before adding more utilities." The product spec also requires that verification needs "no additional runtime package … beyond what the application already supplies" and that a report describes the environment actually tested. Experiment 001 named the verifier's private React copy as the first thing to fix before an outside team adopts a contract. The MR-7 memoization conflict, the other candidate, was already resolved in release 1.1.1.

## The problem, reproduced

[`examples/app-react-19.1/`](../../examples/app-react-19.1/) stands in for an outside application. It installs only `react` and `react-dom` 19.1.2. Its ref helper is a memoized hook, `useForkRef`, written in the app's own style, and its `liquid.json` points at a three-line adapter. The old verifier loaded the harness's React (19.3.1) and the app's React (19.1.2) side by side. The hook called `useMemo` on a copy of React that was not rendering ([before.txt](evidence/before.txt)):

```text
The implementation threw:
  TypeError: Cannot read properties of null (reading 'useMemo')
FAIL: merge-refs 1.1.1 (35d90329178e) against examples/app-react-19.1: 0/9 checks passed.
```

A plain function, like every implementation in experiments 001 and 002, hides this problem: it only touches refs, so it works with either copy. The report would then claim React 19.3.1 while the app ships 19.1.2.

## What changed

`scripts/verify.mjs` resolves `react` and `react-dom` from the implementation directory, the way Node would for the app's code. For each run it writes a small Vitest config that wraps the pinned harness config and sends every `react`/`react-dom` import, from the harness and from the implementation, to that copy. Because the wrapper lives in the verifier rather than the pinned harness, older pins get the fix too. The contract and its checks did not change.

```text
React:          19.1.2, react-dom 19.1.2 (examples/app-react-19.1/node_modules/react)
Implementation: examples/app-react-19.1/liquid.adapter.ts (adapter for src/useForkRef.ts useForkRef)
PASS: merge-refs 1.1.1 (35d90329178e) against examples/app-react-19.1: 9/9 checks passed.
```

## The checks really ran on the app's React

A pass report does not print the environment, so three probes outside this repository confirm it:

| Probe | Result |
| --- | --- |
| [Broken copy of the app's hook](evidence/probe-broken.txt) (returned cleanup dropped) | Fails MR-3.a, MR-5.b, MR-7.b. The report from inside the harness reads `React 19.1.2`. |
| [Same app on React 18.3.1](evidence/probe-r18.txt) | Environment error, 0 checks: "This harness supports React 19 only; found React 18.3.1". The verifier also notes that the record says 19.1.2. |
| [No React installed](evidence/probe-none.txt) | Stops before running: "react is not installed where … can import it". |

All 20 implementations from experiments 001 and 002 (the two teams, two npm controls and 16 public implementations) give the same scores as before. A cold run against the example app, including extracting the pinned snapshot, took about 1 second; `npm install` was served from the local cache, so this does not measure first-time setup.

## What is still awkward

- **The checks still run on this repository's Vitest, not the application's test tooling.** The spec asks for the project's existing tooling "where practical". This setup only needs the application to have React installed, but a team that wants the checks inside its own Jest or Vitest run cannot do that yet.
- **Only React is shared.** If an implementation imports something else the application resolves through its own config, such as a path alias like `@/lib` or a CSS module, the verifier cannot load it. Gutenberg's `@wordpress/element` in experiment 002 is an example.
- **The record's `environment.react` is informational.** The verifier prints a mismatch but does not fail on it, because a run on the installed React is still a true statement about that React.

## Reproduce it

```sh
npm ci
(cd examples/app-react-19.1 && npm install)
node scripts/verify.mjs examples/app-react-19.1                # PASS 9/9 on React 19.1.2

# The "before" case: the verifier as of cc132ae, run from scripts/ so it finds this repository
git show cc132ae:scripts/verify.mjs > scripts/verify.before.mjs
node scripts/verify.before.mjs examples/app-react-19.1         # FAIL 0/9, two copies of React
rm scripts/verify.before.mjs
```
