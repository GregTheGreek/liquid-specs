# Repair loop: two real apps fail a coverage update and are repaired

**The repair branch closed on real code, twice.** Two open-source apps with their own customized `useMediaQuery` and their own tests adopted media-query 1.0.0 through their own Vitest, then failed 1.1.0's MQ-5.b against unchanged source. Each was repaired following AGENTS.md, kept its customizations and its whole test suite passing, and took the new pin. In one of them, zenstory, the changelog's suggested repair broke the app's lint, and the obvious lint-clean rewrite broke its tests.

Experiment 005 showed only the other branch: githuman passed 1.1.0 with a pin change. That left open whether a coverage update can be taken by real code that needs a fix. This experiment answers it, and says how long each step took, what was real and what was staged, and what got in the way.

## Two apps, one of them independent of the check

| App | What it is | Hook customization | Its tests | Tooling |
| --- | --- | --- | --- | --- |
| [Laginho/Slip](https://github.com/Laginho/Slip/blob/22b3724ef1d936b5df8197fdf7f1e29e6ed132fb/src/useMediaQuery.ts) at `22b3724`, MIT | A local-first task app, active in October 2026 | Guards a missing `matchMedia` (falls back to `false`); trusts `event.matches` so static test stubs still drive updates | 356 tests, a recording `matchMedia` stub in `src/testing.tsx`, none on the hook alone | Vitest 4.1.11, jsdom, React 19.2.8, Node 22 |
| [zenstory-ai/zenstory](https://github.com/zenstory-ai/zenstory/blob/fe3e60496da41c5dd660f759309b69d1eaff9705/apps/web/src/hooks/useMediaQuery.ts) at `fe3e604`, AGPL-3.0, 137 stars | An AI writing app, pushed the day this ran | `useIsMobile`, `useIsTablet`, `useIsDesktop` wrappers; trusts `event.matches` | 4,550 tests, 19 of them in its own `useMediaQuery.test.ts` | Vitest 4.1.12, happy-dom, a setup file, an `@/` alias, React 19.2.8 |

**Slip is not independent of MQ-5.b.** Experiment 005 found the defect in Slip and wrote the check from it. Slip shows the mechanics on the app the check came from.

**zenstory is independent.** It turned up in a fresh GitHub code search on 2026-12-26 for `useMediaQuery` copies that experiment 005 had not seen ([survey.tsv](survey.tsv)). Of 293 new files, 222 ran: 160 pass 1.1.0, and **59 fail only MQ-5.b**, which is the defect 1.0.0 missed. zenstory was picked from those 59 because it is the only active, starred app with a test file for the hook. Its own query-change test makes the second query match, then never checks the returned value.

## Both loops took about a minute of agent time

Times are wall clock for the agent in this orb (2 CPUs). A developer reading the SPEC and CHANGELOG for the first time would take longer.

| Step | Slip | zenstory |
| --- | --- | --- |
| Install and baseline | `npm ci` 7 s; 356/356 in 27 s | `npm ci` 10 s; 4,550/4,550 in 407 s |
| Adopt 1.0.0: write `liquid/media-query/liquid.json` ([records/](records/)) and run | 13 s, including a one-line verifier fix (below); 6/6 | 1 s; 6/6, first try |
| `--latest` against unchanged source | 2 s; 6/7, MQ-5.b | 2 s; 6/7, MQ-5.b |
| Repair, then 1.1.0, own tests, lint, typecheck | about 60 s, including the full suite | 80 s for the hook, including two rejected repairs; then the full suite |
| Take the pin: two record fields | one edit; 7/7 | one edit; 7/7 |

Both failures print the same report, on each app's own DOM:

```
Contract media-query, rule MQ-5, check MQ-5.b: switching to a query that already matches reads true without a change event
Environment: React 19.2.8, react-dom/client createRoot, <StrictMode>, development build, happy-dom DOM in Node 22.24.0
  1. (prefers-color-scheme: dark) matches before mount; (min-width: 768px) does not
  2. mount in <StrictMode>: <Consumer query="(min-width: 768px)">
  3. rerender: query="(prefers-color-scheme: dark)"
Mismatch in A's last committed value after switching:
  expected: A: true
  observed: A: false
```

This is a missed defect, not a missing environment and not a new obligation: MQ-5 already said the value follows the new query.

## Slip took the changelog's one-line repair

```diff
     const mq = window.matchMedia(query);
+    setMatches(mq.matches);
     const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
```

The guard for a missing `matchMedia` and the trust in `event.matches` are untouched. After the repair, 1.1.0 passes 7/7, Slip's 356 tests pass, and `tsc -b` and its lint pass ([runs/](runs/)).

## zenstory needed a lint suppression, or a different shape

The same line fails zenstory's lint. Its ESLint config enables `react-hooks/set-state-in-effect`, from eslint-plugin-react-hooks 7, which forbids a synchronous `setState` in an effect body. Slip's lint enables only `rules-of-hooks` and `exhaustive-deps`, so it never saw this. Four repairs were tried:

| Repair | 1.1.0 | zenstory's 19 hook tests | Lint |
| --- | --- | --- | --- |
| The CHANGELOG's line, as written | 7/7 | 19/19 | **fails** `set-state-in-effect` |
| Rewrite on `useSyncExternalStore` | 7/7 | **13/19** | clean |
| **The line plus `eslint-disable-next-line` with a reason (chosen)** | 7/7 | 19/19 | clean |
| Adjust state during render (track the last query in state) | 7/7 | 19/19 | clean |

The `useSyncExternalStore` rewrite is the shape React recommends. It fails six of zenstory's tests because their fake `matchMedia` fires change events without changing `.matches`, and the hook reads the list instead of the event. Trusting `event.matches` is a customization the tests depend on, so that rewrite is out under AGENTS.md step 4.

The chosen repair is two lines, and it follows zenstory's own convention: it already suppresses this rule with a reason in nine files.

```diff
     const mediaQuery = window.matchMedia(query);
+    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new query may already match; no change event will say so.
+    setMatches(mediaQuery.matches);
     const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
```

With it, the full suite passes 4,550/4,550, and typecheck and lint pass. The render-time version is the alternative for a team that won't add a suppression: five lines, no suppression, everything passes. zenstory's code is AGPL, so none of it is committed here: [apps.json](apps.json) holds the repair and the three other repairs as text replacements, which [reproduce.sh](reproduce.sh) applies at run time.

## The defect is latent in both apps

Every caller in both apps passes a constant query string: Slip's five calls and zenstory's two direct calls and three wrappers. No user of either app can hit MQ-5.b today. The hook is shared code in both, so the first component that passes a changing query would show the old query's answer until the window next crosses the new breakpoint. That is the case a contract is for: a guarantee a future edit cannot drop silently.

## Real versus staged

| Part | Real or staged |
| --- | --- |
| Both apps, their hooks, customizations, tests, lint and tooling | Real, unchanged upstream code at the pinned commits |
| The defect in both hooks | Real, found by running a released check |
| MQ-5.b's origin | Taken from Slip in experiment 005, so Slip's failure is circular. zenstory was found after the release and played no part in it |
| Adoption, the records, the repairs and the pin changes | Done by this agent, not by either app's maintainers. Nobody "accepted the diff" as AGENTS.md step 5 asks, and nothing was pushed to either app |
| Adopting 1.0.0 when 1.1.0 already existed | Staged, to recreate the moment a team sits on the old pin |
| User impact | None today: every caller uses a constant query |

## What was awkward

- **The verifier collected no checks in Slip.** Slip's config sets `test.dir: "src"`, which the verifier did not override, so Vitest looked for checks under Slip's source and the run reported `FAIL ... 0/0`. That correctly counted as a failure rather than a pass. The fix is one line in `scripts/verify.mjs`: `dir` is now set to the snapshot alongside `root`.
- **The changelog's repair conflicts with React's own lint.** The media-query 1.1.0 migration note says the usual repair is to set the value inside the effect. eslint-plugin-react-hooks 7 flags exactly that. The next coverage update that suggests a repair should name the lint-clean pattern or the suppression, instead of leaving each team to find it.
- **Keeping customizations and passing the app's lint pulled in different directions.** The idiomatic fix dropped a customization the app's tests rely on. AGENTS.md's ordering (API, local tests, customizations) settled it, but only because zenstory already had a suppression convention to follow.
- **Node versions matter before any check runs.** On Node 26, Node's own `localStorage` shadows jsdom's and 240 of Slip's 356 tests fail. Slip's `engines` field says 22.x, and nothing in Liquid reads it. All runs here use Node 22.24.0.
- **The survey needed React reachable from each copy.** A copy under `/tmp` fails as an environment error, so the scan placed copies under this repository's ignored `.liquid/`. 71 of 293 files produced no score: 23 import a sibling module, 38 have no named media export, and 10 did not load.

## Reproduce

```sh
npm ci
bash experiments/repair-loop/reproduce.sh   # Node 22, network; about 2 minutes, without the full suites
```

It clones both apps at their pinned commits into `../repair-loop`, adopts 1.0.0, runs `--latest`, tries each zenstory variant, applies each repair, reruns the release, the app's tests, lint and typecheck, takes the pin, and restores every app file. Slip's full suite runs; for zenstory it runs the 19 hook tests, and the full 4,550-test suite (about 7 minutes) is run separately with `npx vitest run` in `apps/web`.
