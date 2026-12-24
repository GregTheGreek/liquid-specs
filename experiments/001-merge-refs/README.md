# Experiment 001: mergeRefs coverage update

**Result: the update worked as the product spec describes.** Two teams wrote mergeRefs independently and both passed contract 1.0.0. Release 1.1.0 added one withheld check under an existing rule. Team Fresh passed it with no source change. Team Legacy failed with an exact trace, repaired its copied helper with a small change to its own file, and kept its logging. Its own logging tests passed before and after.

## What ran

Every check mounts `<div ref={mergeRefs([...])}>` in a React 19.3.1 `react-dom/client` root under `<StrictMode>` (development build, happy-dom 21.0.4, Node 26), then rerenders or unmounts it. Each check records every ref assignment, callback call and cleanup call, and compares each ref's sequence with the one SPEC.md predicts.

| Implementation | How it was made | 1.0.0 (8 checks) | 1.1.0, unchanged source (9 checks) | 1.1.0 after repair |
| --- | --- | --- | --- | --- |
| [Team Fresh](../../implementations/fresh/src/composeRefs.ts) | Written from SPEC.md; variadic `composeRefs(...refs)` behind an adapter | Pass 8/8 | **Pass 9/9**, pin update only | n/a |
| [Team Legacy](../../implementations/legacy/src/mergeRefs.ts) | Copy of react-merge-refs 2.1.1 with ref logging and a local React 19 patch | Pass 8/8 | **Fail 8/9 (MR-5.b)** | Pass 9/9 |
| react-merge-refs 2.1.1 (control, npm) | Published package, unmodified | Fail 6/8 (MR-3.a, MR-7.b) | Fail 6/9 | n/a |
| react-merge-refs 3.0.2 (control, npm) | Published package, unmodified | Pass 8/8 | Pass 9/9 | n/a |

The controls agree with the library research: 2.1.1 never runs a returned cleanup and calls cleanup callbacks with `null`, while 3.0.2 handles both.

## The failure 1.0.0 missed

Team Legacy's React 19 patch collected the cleanups that callback refs returned and handed them to React. When no callback returned one, it returned nothing, so React still called it with `null` and every ref was released. Each 1.0.0 check used only one kind of releasing entry, so the helper passed all of them.

MR-5.b puts all three kinds on one element. Once a cleanup exists, React calls the merged cleanup instead of passing `null`, and the helper's cleanup released only `A`. This is the trace 1.1.0 printed ([full output](evidence/legacy-1.1.0-failing-trace.txt)):

```text
Contract merge-refs, rule MR-5, check MR-5.b: an object ref, a callback returning a cleanup and a callback returning nothing on one element
Environment: React 19.3.1, react-dom/client createRoot, <StrictMode>, development build, happy-dom DOM in Node 26.15.1

Input sequence:
  1. mount in <StrictMode>: <div id="target" ref={mergeRefs([object, A (returns cleanup), B (returns nothing)])}>
  2. unmount the root

Mismatch in object:
  expected: object.current = <div#target>, object.current = null, object.current = <div#target>, object.current = null
  observed: object.current = <div#target>, object.current = <div#target>

Mismatch in B:
  expected: B(<div#target>), B(null), B(<div#target>), B(null)
  observed: B(<div#target>), B(<div#target>)
```

After unmount the object ref still points at a detached element and `B` never learns the element is gone.

## The repair kept the logging

The [repair](evidence/legacy-repair.diff) queues a release for every entry (the returned cleanup, a `null` call, or clearing `current`) and always returns the merged cleanup, which still logs `detach`. The public API, the `label` argument and `refLog.ts` did not change. Team Legacy's [logging tests](../../implementations/legacy/tests/logging.local.ts) pass 2/2 after the repair ([output](evidence/legacy-local-tests-after-repair.txt)).

The shortcut of replacing the helper with react-merge-refs 3.0.2 also passes 1.1.0, but both logging tests then fail with no log entries ([output](evidence/counterfactual-upstream-replacement.txt)). The local tests, not the contract, protect the customization.

## Reproduce it

From the repository root after `npm ci`. Commits: 1.0.0 is `dbbd5d3`, the adoptions are `d6bbab0`, 1.1.0 is `a6b6a3b`, and the repair with both new pins is `6e30f1a`.

```sh
git diff dbbd5d3 a6b6a3b -- contracts/merge-refs harness           # what the release changed
git checkout d6bbab0 -- implementations                            # source as it was at 1.0.0
node scripts/verify.mjs implementations/legacy --revision a6b6a3b  # FAIL 8/9, the trace above
node scripts/verify.mjs implementations/fresh --revision a6b6a3b   # PASS 9/9
git checkout HEAD -- implementations                               # repaired source and new pins
node scripts/verify.mjs implementations/legacy                     # PASS 9/9 at the pin
npm run test:local                                                 # logging tests, 2/2
```

| File | Contents |
| --- | --- |
| [legacy-before/](legacy-before/), [legacy-after/](legacy-after/) | Team Legacy's source, local tests and tracking record before and after |
| [evidence/contract-1.0.0-to-1.1.0.diff](evidence/contract-1.0.0-to-1.1.0.diff) | The release: one new check, one SPEC row, one CHANGELOG entry |
| [evidence/legacy-repair.diff](evidence/legacy-repair.diff), [evidence/fresh-pin-update.diff](evidence/fresh-pin-update.diff) | Each team's change for 1.1.0 |
| `evidence/1.0.0-*.txt`, `evidence/1.1.0-*.txt` | Full verifier output for every run in the table |

## What was awkward about the convention

- **Pins are commit SHAs, so they break when history is rewritten.** This experiment started inside another repository and was moved out; every pin, commit ID and evidence label had to be remapped to the new commits. Publishing should start from this history, not a rebuilt one. The verifier also handles a contract that lives in a subdirectory of a larger repository.
- **The verifier uses its own React.** Checks resolve React, Vitest and happy-dom from this repository's `node_modules`. That works here because the implementations live beside it. A real application would need the checks to use the application's React, or it could test a different copy from the one it ships. This is the first thing to solve before an outside team adopts a contract.
- **Strict Mode doubles every expected sequence.** Each mount and unmount produces four events per ref. The checks build these from small helpers, but a reader has to know Strict Mode's attach, detach, attach pattern to read a failure. The harness refuses to run when Strict Mode does not double-invoke, and a production build fails as an environment error with 0 checks, never a pass.
- **The release number lives in three places**: the SPEC `Release:` line, the CHANGELOG heading and each tracking record. The revision is the real pin. The verifier prints the record's release next to the contract's but does not check that they match.
- **An adapter makes the record's `export` field informational.** Team Fresh needed a 3-line adapter because its function is variadic. The verifier reads only the adapter, so nothing confirms that `export` still names the real function.
- **One rule, many checks.** MR-5 existed in 1.0.0 and its single check was honest, yet it missed the defect. The spec should say which input combinations each check covers, as the "What the checks cover" table now does, so readers can see such gaps.
- **Vitest prints each failure twice** (once inline, once in the summary). The evidence files keep both.

Not covered: real browsers, the React production build, React 18, memoized `useMergeRefs`, refs that change between renders, and callbacks or cleanups that throw.
