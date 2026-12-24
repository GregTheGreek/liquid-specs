# Changelog: mergeRefs

## 1.1.1

Contract conflict resolved in favour of the SPEC text. No obligation changed.

- **Changed checks MR-7.a and MR-7.b.** The SPEC leaves memoization open, but both checks expected every rerender to replace the merged ref. A memoized hook returns the same ref, React correctly keeps it attached, and the checks reported a failure. They now record which merged ref React committed and expect a detach and reattach only when it changed. MR-7's text now says the same-ref case out loud.
- **Harness:** a failure report now lists each error inside an `AggregateError`, which React uses when a render throws more than once.
- **Who is affected:** implementations that memoize their result. Found by running 1.1.0 against floating-ui, Gutenberg, smarthr-ui and Expo UI (experiment 002). Implementations that return a new ref each render see the same expectations as before.
- **Environments:** unchanged.
- **Migration:** none. Update the pin; a failure in MR-7 that disappears was a false failure.

## 1.1.0

Coverage update. No obligation changed.

- **New check MR-5.b** for the existing rule MR-5. It puts all three kinds of entry on one element: an object ref, a callback that returns a cleanup and a callback that returns nothing. Each must be detached its own way. 1.0.0 checked cleanup callbacks only on their own, so an implementation could pass by handing React the cleanups and forgetting the other entries.
- **Environments:** unchanged.
- **Migration:** run 1.1.0 against unchanged source. A failure in MR-5.b is a defect that 1.0.0 missed, not a new requirement. Typical symptom: after unmount the object ref still points at the element and the callback that returns nothing never receives `null`.

## 1.0.0

First release.

- **Obligations:** MR-1 to MR-7, using React 19 callback ref semantics.
- **Checks:** MR-1.a, MR-2.a, MR-3.a, MR-4.a, MR-5.a, MR-6.a, MR-7.a, MR-7.b.
- **Environments:** React 19.x client root under `<StrictMode>`, development build. Checked with React 19.3.1 and happy-dom 21.0.4.
- **Migration:** Code written for React 18 that ignores what callback refs return fails MR-3. Adopting this contract means adopting React 19 semantics; projects still on React 18 should not track it.
