# Experiment 002: mergeRefs against public code

**Result: the contract found the same React 19 bug in 5 of 16 public implementations, and it reaches users in 3 of them.** Seven pass every release unchanged. Five ignore the cleanup a callback ref returns, so under React 19 the cleanup never runs and the ref receives `null` instead. Through each library's published package and public API, the bug reproduces in vaul, @blocknote/react and @coinbase/cds-web. It cannot be reached in ckeditor5-react, and it is latent in the Fluxer app.

The first run also produced 4 false failures. Memoized hooks failed MR-7 because its checks assumed a new merged ref every render, which the SPEC leaves open. Release 1.1.1 resolves that contract conflict, and all four now pass.

The mixed-ref check added in 1.1.0 (MR-5.b) found nothing new here. Every implementation that fails it also fails MR-3.a in 1.0.0. None of the 16 had Team Legacy's bug from experiment 001, where only the mixed case breaks.

## How the sample was chosen

GitHub code search for `export function mergeRefs`, `export const mergeRefs`, `function mergeRefs`, `export function composeRefs` and `export function useMergeRefs` returned about 15,000 files. I took the first 50 results of each query, removed `node_modules`, `dist` and type declarations, and kept the 45 most-starred repositories. That gave 48 files at their default branch's latest commit on 24 December 2026, listed in [sample.tsv](sample.tsv).

Reading the source, 44 of the 48 are React ref helpers. **20 honour cleanups returned by callback refs and 24 ignore them.** That count comes from reading the code, not from running it. I ran 16 of the files, one or more for each distinct pattern, choosing the most-starred example and covering both plain functions and hooks.

## Results

Every run used the verifier in a React 19.3.1 client root under `<StrictMode>` with happy-dom. Each implementation ran unchanged behind a one-line adapter that only changes the argument shape (variadic to array, or hook to function).

| Implementation | Kind | 1.0.0 | 1.1.0 | 1.1.1 | Failing checks at 1.1.1 | Reading |
| --- | --- | --- | --- | --- | --- | --- |
| Infisical `composeRefs` (Radix copy) | function | 8/8 | 9/9 | 9/9 | | Conforms |
| omnigent `composeRefs` | function | 8/8 | 9/9 | 9/9 | | Conforms |
| intlayer `composeRefs` | function | 8/8 | 9/9 | 9/9 | | Conforms |
| lottie-react `mergeRefs` | function | 8/8 | 9/9 | 9/9 | | Conforms |
| fluentui-react-native `composeRefs` | function | 8/8 | 9/9 | 9/9 | | Conforms |
| react-native-fast-image `composeRefs` | function | 8/8 | 9/9 | 9/9 | | Conforms |
| DefGuard client `mergeRefs` (react-merge-refs 3 copy) | function | 8/8 | 9/9 | 9/9 | | Conforms |
| vaul `composeRefs` (old Radix copy) | function | 6/8 | 6/9 | 6/9 | MR-3.a, MR-5.b, MR-7.b | **Defect, reaches users** (unmaintained) |
| BlockNote `mergeRefs` (react-merge-refs 2 copy) | function | 6/8 | 6/9 | 6/9 | MR-3.a, MR-5.b, MR-7.b | **Defect, reaches users** |
| Coinbase CDS `mergeRefs` | function | 6/8 | 6/9 | 6/9 | MR-3.a, MR-5.b, MR-7.b | **Defect, reaches users** |
| ckeditor5-react `mergeRefs` | function | 6/8 | 6/9 | 6/9 | MR-3.a, MR-5.b, MR-7.b | Defect, unreachable |
| fluxer `useMergeRefs` | hook | 5/8 | 5/9 | 6/9 | MR-3.a, MR-5.b, MR-7.b | Defect, latent |
| floating-ui `useMergeRefs` | hook | 6/8 | 7/9 | 9/9 | | Conforms (false failure before 1.1.1) |
| Gutenberg `useMergeRefs` | hook | 6/8 | 7/9 | 9/9 | | Conforms (false failure before 1.1.1) |
| smarthr-ui `useMergeRefs` | hook | 6/8 | 7/9 | 9/9 | | Conforms (false failure before 1.1.1) |
| Expo UI `useMergeRefs` | hook | 6/8 | 7/9 | 9/9 | | Conforms (false failure before 1.1.1) |

Each record in `implementations/wild/<name>/liquid.json` gives the repository, path, commit, license and star count. Full verifier output for each run is in [evidence/](evidence/); records now pin 1.1.1.

## The defect: returned cleanups never run

vaul, BlockNote, Coinbase CDS, ckeditor5-react and Fluxer assign every ref and return nothing, like react-merge-refs 2.1.1. React 19 then calls the merged ref with `null` on detach. A callback ref that returned a cleanup gets `null` instead, and its cleanup never runs. This is vaul's failure on MR-5.b:

```text
Mismatch in A:
  expected: A(<div#target>), A cleanup(), A(<div#target>), A cleanup()
  observed: A(<div#target>), A(null), A(<div#target>), A(null)
```

## Verified against the published packages

A contract failure says the helper is wrong. It does not say a user can hit it. For each library, I installed the published package and mounted its public component with a cleanup-returning ref, in a real React 19 root with a plain-`<div>` control. The tests are in [upstream/](upstream/README.md).

| Library | Public path to the bug | Result | Already reported? |
| --- | --- | --- | --- |
| vaul 1.1.2 | `Drawer.Content` forwards your ref | **Reproduces** | No. The README says the project is unmaintained, and the last code change was July 2025. |
| @blocknote/react 0.59.0 | `mergeRefs` is a public export | **Reproduces** | No |
| @coinbase/cds-web 9.34.0 | `Link`, `TextInput` (also `Select`, `Popover`, `Tabs`) | **Reproduces** on React 19.1.2, its supported version | No. #650 made the hook stable but left cleanups alone. |
| @ckeditor/ckeditor5-react 12.0.0 | None: `EditorEditable` is not exported and receives no user ref | Not reachable | n/a |
| Fluxer (app) | Its own refs, such as `useHover`, use null-on-detach | Latent | n/a |

All four libraries list React 19 in `peerDependencies`. They also still support React 18, which warns when a ref callback returns a function (checked with React 18.3.1). So the fix that fits both is Radix's pattern: return a cleanup only when an entry returned one. That is the pattern of the Infisical copy, which passes 9/9.

Issue drafts for BlockNote and Coinbase CDS are in [upstream/issues/](upstream/issues/), with pre-filled GitHub links. Each draft's snippet and suggested fix were run: the snippets print the buggy output, and the fixes pass 1.1.1 at 9/9.

## The false failure: MR-7 assumed no memoization

MR-7 covers *a render that replaces the merged ref*. In 1.1.0, checks MR-7.a and MR-7.b assumed every rerender does that. A memoized hook returns the same callback, React correctly keeps it attached, and the checks failed floating-ui, Gutenberg, smarthr-ui and Expo UI. The SPEC lists memoization as "left open on purpose", so this was a contract conflict. Release 1.1.1 resolves it in favour of the text. The checks now record which merged ref React committed and expect a detach and reattach only when it changed. Every implementation that passed before still passes, and Fluxer, which is memoized, still fails MR-7.b for its real defect.

## What was awkward

- **The adapter shadowed the function it wrapped.** The first run failed every check for five implementations: where the original export is also called `mergeRefs`, the adapter's `export const mergeRefs` called itself. The adapters now import the original under another name. CONTRIBUTING should show that pattern, and the verifier could reject an adapter that imports the contract's export name.
- **The first MR-7 fix broke every implementation.** An effect in the check returned a number, React threw an `AggregateError`, and the report printed it with an empty message. The harness now lists the errors inside it.
- **Hooks need an adapter that cheats slightly.** The contract's operation is a plain function. A hook works only because the checks happen to call `mergeRefs` exactly once per render. That is an accident of how the checks are written, so the SPEC should say whether hooks are in scope.
- **Licenses rule out vendoring.** Three sampled repositories are GPL or AGPL, and several have no license GitHub can read. The sources are therefore not committed. `scripts/fetch-wild.mjs` downloads each file at its pinned commit into a gitignored `src/` folder, and checks run offline after that.
- **One file needed a patch.** Gutenberg imports React through `@wordpress/element`. The record lists a one-line import rewrite, which the fetch script applies and reports. The harness cannot resolve other packages an implementation imports.

## Reproduce it

```sh
npm ci
node scripts/fetch-wild.mjs                                                    # downloads 16 files at pinned commits
for d in implementations/wild/*/; do node scripts/verify.mjs $d 2>&1 | tail -1; done  # 1.1.1, the pin
for d in implementations/wild/*/; do node scripts/verify.mjs $d --revision a6b6a3b 2>&1 | tail -1; done  # 1.1.0
for d in implementations/wild/*/; do node scripts/verify.mjs $d --revision dbbd5d3 2>&1 | tail -1; done  # 1.0.0
```

Not covered: real browsers, React's production build, and the 28 sampled files that were only read, not run.
