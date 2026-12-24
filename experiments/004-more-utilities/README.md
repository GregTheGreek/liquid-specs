# Experiment 004: three more popular utilities

**Result: the approach carried over to three more utilities without changing its shape.** Each new contract took one directory, five to seven checks and one small harness addition. Across 29 implementations it found one clear bug in a widely used published package (usehooks-ts `useDebounceCallback`), and two cases where the contract is stricter than most of the ecosystem: render-time ref writes, and keeping calls alive after unmount. Media queries, the spec's section 4 demo, found nothing: all eight real implementations pass.

## What ran

Every check ran through the verifier in a React 19.3.1 client root under `<StrictMode>`, pinned to commit 855d131. Each contract also has a deliberately broken implementation that fails for the intended reason.

| Contract | Rules | Published packages | Public copies | Pass | Fail |
| --- | --- | --- | --- | --- | --- |
| latest-callback (`use-latest-callback`, 16.5M weekly downloads) | LC-1 to LC-4 | use-latest-callback 0.3.5, usehooks-ts `useEventCallback` | 8: Radix, MUI, rsuite, notistack, react-colorful, appwrite, Strapi, react-restart | 9 of 10 | react-colorful |
| debounced-callback (`use-debounce`, 10M) | DB-1 to DB-5 | use-debounce 10.1.3, usehooks-ts `useDebounceCallback` | 6: Mantine, Cloudscape, OpenCTI, react-photo-view, reactuse, VictoriaLogs | 1 of 8 | 7 |
| media-query (`use-media`, usehooks-ts) | MQ-1 to MQ-5 | use-media 1.5.0, usehooks-ts `useMediaQuery` | 6: react-use, Mantine, Chakra, rooks, homebox, react-spotify-web-playback | 8 of 8 | none |

## Results per implementation

| Implementation | Score | Failing checks | Reading |
| --- | --- | --- | --- |
| use-latest-callback 0.3.5 | 5/5 | | Conforms |
| usehooks-ts `useEventCallback` | 5/5 | | Conforms |
| Radix, MUI, rsuite, notistack, appwrite, Strapi, react-restart | 5/5 each | | Conform |
| react-colorful `useEventCallback` | 3/5 | LC-3.a, LC-4.a | Out of scope plus a concurrent-only divergence: it deliberately takes one value and returns nothing, and writes the ref during render |
| Mantine `useDebouncedCallback` | 7/7 | | Conforms |
| use-debounce 10.1.3 | 6/7 | DB-3.b | Concurrent-only divergence: writes the callback ref during render |
| Cloudscape, VictoriaLogs | 6/7 each | DB-3.b | Same render-time write |
| react-photo-view, reactuse | 5/7 each | DB-3.b, DB-5.a | Render-time write, and a pending call still fires after unmount |
| OpenCTI | 6/7 | DB-3.a | A pending call runs the callback from when it was called, not the latest one |
| **usehooks-ts `useDebounceCallback` 3.1.1** | **4/7** | DB-1.b, DB-3.a, DB-5.a | **Real bug**, see below |
| use-media 1.5.0, usehooks-ts `useMediaQuery` | 6/6 each | | Conform |
| react-use, Mantine, Chakra, rooks, homebox, react-spotify-web-playback | 6/6 each | | Conform |

Full verifier output for every run is in [evidence/](evidence/).

## The real bug: usehooks-ts `useDebounceCallback`

Two defects, both in the published 3.1.1 package (no patch, called through its public export):

- **Unmount does not cancel.** The hook cancels a second debouncer it creates in an effect, never the one it returns. A call made just before unmount still fires: DB-5.a observes `A(a) at 100 ms` after unmounting at 50 ms. This fails with no rerender at all.
- **An inline callback disables debouncing.** It rebuilds the debouncer whenever `fn` changes, and each old debouncer keeps its own timer. With a callback written inline, as components usually do, three calls in a 200 ms burst produce `A(a) at 100 ms, A(b) at 150 ms, A(c) at 200 ms` instead of one call. Its documentation does not say the callback must be stable. Memoizing the callback with `useCallback` works around it, and then DB-3.a still sees the stale callback.

## Where the contract is stricter than the ecosystem

- **Render-time ref writes (LC-4, DB-3.b).** Five debouncers and react-colorful assign the latest callback during render. If a render suspends, the pending call then runs a callback from a render that never committed. React's docs say not to write refs during render, so the checks are right, but the effect is visible only with Suspense or transitions. Most of the debounce ecosystem fails this, including the most popular package. A team that never suspends would see this failure as noise, so this is a candidate for an explicit option rather than a silent default.
- **Calls after unmount (DB-5).** The SPEC records cancel-on-unmount as a product decision. react-photo-view and reactuse let the call fire. That is a policy difference, not a bug, unless the app expects otherwise.
- **Argument and return pass-through (LC-3).** react-colorful's helper is internal and deliberately narrow. The contract describes a general-purpose helper, so this is a scope mismatch.

None of these were wrong checks in the experiment 002 sense: no check failed a conforming implementation. The three naive implementations each failed exactly the checks they were written to fail.

## Media queries found nothing

All eight real implementations pass MQ-1 to MQ-5, including the two-consumer scenario from the product spec's section 4 and the listener-leak check under Strict Mode. The naive version without cleanup fails MQ-3, MQ-4 and MQ-5, so the checks can catch the failure. The popular implementations simply get this right. That is useful evidence too: a contract whose update rarely finds anything is the case the spec says to narrow.

## What was awkward

- **One harness addition was needed.** `t.act(description, action)` records an action on a mounted tree (calling a function, advancing timers, firing an event). Everything else, such as fake timers, the fake `matchMedia` and Suspense, lives in each contract's own test file. That matches the product spec's advice to grow shared tooling only when several contracts need it.
- **The verifier used to run every contract.** With more than one contract in the working tree, `--worktree` ran all of them against one implementation. It now runs only the record's contract.
- **Neighbouring imports need patches.** Six of 20 public files import a sibling helper (`./use-callback-ref`, `../utils`, `preact/compat`). Each record inlines that helper from the same commit as a recorded patch, the same approach as Gutenberg in experiment 002.
- **Third-party sources are not typechecked here.** They were written for their own TypeScript settings, so the repository's typecheck now skips `wild/` folders. Vitest runs them unchanged.
- **Hooks need adapters that rely on call order.** All three operations are hooks. Their adapters call the hook once per render, the same assumption experiment 002 noted.

## Reproduce it

```sh
npm ci
node scripts/fetch-wild.mjs
for d in implementations/{latest-callback,debounced-callback,media-query}/*/ implementations/{latest-callback,debounced-callback,media-query}/wild/*/; do
  [ -f $d/liquid.json ] && node scripts/verify.mjs $d 2>&1 | tail -1
done
```
