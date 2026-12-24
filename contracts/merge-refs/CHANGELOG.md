# Changelog: mergeRefs

## 1.0.0

First release.

- **Obligations:** MR-1 to MR-7, using React 19 callback ref semantics.
- **Checks:** MR-1.a, MR-2.a, MR-3.a, MR-4.a, MR-5.a, MR-6.a, MR-7.a, MR-7.b.
- **Environments:** React 19.x client root under `<StrictMode>`, development build. Checked with React 19.3.1 and happy-dom 21.0.4.
- **Migration:** Code written for React 18 that ignores what callback refs return fails MR-3. Adopting this contract means adopting React 19 semantics; projects still on React 18 should not track it.
