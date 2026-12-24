# Experiment 002: mergeRefs against public code

**Result: the contract found a real React 19 defect in 5 of 16 public implementations, and produced a false failure in 4 others.** Seven implementations pass both releases without changes. Five ignore cleanups that callback refs return, even though four of them are libraries that declare React 19 support. The other four are memoized hooks, which fail check MR-7 only because that check assumes a new merged ref every render. The SPEC explicitly leaves that open, so those failures are a contract conflict to resolve, not defects.

The mixed-ref check added in 1.1.0 (MR-5.b) found nothing new here. Every implementation that fails it already fails MR-3.a in 1.0.0. None of the 16 had Team Legacy's bug from experiment 001, where only the mixed case breaks.

## How the sample was chosen

GitHub code search for `export function mergeRefs`, `export const mergeRefs`, `function mergeRefs`, `export function composeRefs` and `export function useMergeRefs` returned about 15,000 files. I took the first 50 results of each query, removed `node_modules`, `dist` and type declarations, and kept the 45 most-starred repositories. That gave 48 files at their default branch's latest commit on 24 December 2026, listed in [sample.tsv](sample.tsv).

Reading the source, 44 of the 48 are React ref helpers. **20 honour cleanups returned by callback refs and 24 ignore them.** That count comes from reading the code, not from running it. I ran 16 of the files, one or more for each distinct pattern, choosing the most-starred example and covering both plain functions and hooks.

## Results

Every run used the verifier in a React 19.3.1 client root under `<StrictMode>` with happy-dom. Each implementation ran unchanged behind a one-line adapter that only changes the argument shape (variadic to array, or hook to function).

| Implementation | Kind | 1.0.0 | 1.1.0 | Failing checks | Reading |
| --- | --- | --- | --- | --- | --- |
| Infisical `composeRefs` (Radix copy) | function | 8/8 | 9/9 | | Conforms |
| omnigent `composeRefs` | function | 8/8 | 9/9 | | Conforms |
| intlayer `composeRefs` | function | 8/8 | 9/9 | | Conforms |
| lottie-react `mergeRefs` | function | 8/8 | 9/9 | | Conforms |
| fluentui-react-native `composeRefs` | function | 8/8 | 9/9 | | Conforms |
| react-native-fast-image `composeRefs` | function | 8/8 | 9/9 | | Conforms |
| DefGuard client `mergeRefs` (react-merge-refs 3 copy) | function | 8/8 | 9/9 | | Conforms |
| vaul `composeRefs` (old Radix copy) | function | 6/8 | 6/9 | MR-3.a, MR-5.b, MR-7.b | **Defect** |
| BlockNote `mergeRefs` (react-merge-refs 2 copy) | function | 6/8 | 6/9 | MR-3.a, MR-5.b, MR-7.b | **Defect** |
| Coinbase CDS `mergeRefs` | function | 6/8 | 6/9 | MR-3.a, MR-5.b, MR-7.b | **Defect** |
| ckeditor5-react `mergeRefs` | function | 6/8 | 6/9 | MR-3.a, MR-5.b, MR-7.b | **Defect** |
| fluxer `useMergeRefs` | hook | 5/8 | 5/9 | MR-3.a, MR-5.b, MR-7.a, MR-7.b | **Defect** + false failure |
| floating-ui `useMergeRefs` | hook | 6/8 | 7/9 | MR-7.a, MR-7.b | False failure |
| Gutenberg `useMergeRefs` | hook | 6/8 | 7/9 | MR-7.a, MR-7.b | False failure |
| smarthr-ui `useMergeRefs` | hook | 6/8 | 7/9 | MR-7.a, MR-7.b | False failure |
| Expo UI `useMergeRefs` | hook | 6/8 | 7/9 | MR-7.a, MR-7.b | False failure |

Each record in `implementations/wild/<name>/liquid.json` gives the repository, path, commit, license and star count. Full verifier output for each run is in [evidence/](evidence/).

## The defect: returned cleanups never run

vaul, BlockNote, Coinbase CDS and ckeditor5-react assign every ref and return nothing, like react-merge-refs 2.1.1. React 19 then calls the merged ref with `null` on detach. A callback ref that returned a cleanup gets `null` instead, and its cleanup never runs. This is vaul's failure on MR-5.b:

```text
Mismatch in A:
  expected: A(<div#target>), A cleanup(), A(<div#target>), A cleanup()
  observed: A(<div#target>), A(null), A(<div#target>), A(null)
```

For a caller this means an observer or listener set up in a cleanup-style ref callback is never torn down. All four libraries list React 19 in `peerDependencies` (vaul 1.1.2, @blocknote/react 0.59.0, @coinbase/cds-common 9.34.0, @ckeditor/ckeditor5-react 12.0.0), so this is a divergence from React 19 behaviour they claim to support. I did not check whether each library passes a caller's ref through these helpers in practice. A caller can hit the bug only where it does.

## The false failure: MR-7 assumes no memoization

MR-7 says: *when a render replaces the merged ref with a new one*, each entry is detached before it is attached again. Checks MR-7.a and MR-7.b rerender with the same entries and expect a detach and a reattach. A memoized hook returns the same callback for the same entries, so React keeps the ref attached. That behaviour is correct, and the SPEC lists memoization as "left open on purpose". The check's input line even states "returns a new merged ref" without verifying it.

Under the product spec this is a **contract conflict**: the text and the checks disagree, so a maintainer must resolve it before anyone changes code. The obvious resolution is to have MR-7's checks confirm the ref prop actually changed and, when it did not, expect the attachment to stay in place. That changes an outcome, so it needs a release decision. I have not made that change.

## What was awkward

- **The adapter shadowed the function it wrapped.** The first run failed every check for five implementations: where the original export is also called `mergeRefs`, the adapter's `export const mergeRefs` called itself. The adapters now import the original under another name. CONTRIBUTING should show that pattern, and the verifier could reject an adapter that imports the contract's export name.
- **Hooks need an adapter that cheats slightly.** The contract's operation is a plain function. A hook works only because the checks happen to call `mergeRefs` exactly once per render. That is an accident of how the checks are written, so the SPEC should say whether hooks are in scope.
- **Licenses rule out vendoring.** Three sampled repositories are GPL or AGPL, and several have no license GitHub can read. The sources are therefore not committed. `scripts/fetch-wild.mjs` downloads each file at its pinned commit into a gitignored `src/` folder, and checks run offline after that.
- **One file needed a patch.** Gutenberg imports React through `@wordpress/element`. The record lists a one-line import rewrite, which the fetch script applies and reports. The harness cannot resolve other packages an implementation imports.

## Reproduce it

```sh
npm ci
node scripts/fetch-wild.mjs                                                    # downloads 16 files at pinned commits
for d in implementations/wild/*/; do node scripts/verify.mjs $d 2>&1 | tail -1; done  # 1.1.0, the pin
for d in implementations/wild/*/; do node scripts/verify.mjs $d --revision dbbd5d3 2>&1 | tail -1; done  # 1.0.0
```

Not covered: real browsers, React's production build, how each project calls its helper, and the 28 sampled files that were only read, not run.
