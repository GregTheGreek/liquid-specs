## What changed? Why?

- `mergeRefs` (and `useMergeRefs`, which wraps it) now forward cleanup functions returned by React 19 callback refs. If any callback ref returns a cleanup, the merged ref returns one that runs it and releases the other refs. If none does, it returns nothing, as before, so React 18 still sees no return value.
- `useMergeRefs` now returns the merged callback's result instead of discarding it.
- Added a unit test that renders a real element with an object ref, a callback ref that returns a cleanup and one that doesn't, and checks all three after unmount.
- Added a patch version plan for `common`.

### Root cause (required for bugfixes)

In React 19 a callback ref may return a cleanup function, which React calls on detach instead of calling the ref with `null`. `mergeRefs` called each callback ref but dropped what it returned, and returned nothing itself. React therefore called the merged ref with `null`, so a consumer's callback got `null` and its cleanup never ran. Anything it set up (an observer, a listener) was never torn down.

This reaches consumers through every component that merges a forwarded ref, including `Link`, `TextInput`, `Select`, `Popover` and `Tabs`. With `@coinbase/cds-web` 9.34.0 and React 19.1.2, a cleanup-returning ref on `<Link>` logs `["attach", "null"]`; on a plain `<a>` it logs `["attach", "cleanup"]`. #650 made `useMergeRefs` stable across renders but did not change this.

## UI changes

None.

## Testing

### How has it been tested?

- [x] Unit tests
- [ ] Interaction tests
- [ ] Pseudo State tests
- [ ] Manual - Web
- [ ] Manual - Android (Emulator / Device)
- [ ] Manual - iOS (Emulator / Device)

### Testing instructions

`yarn nx run common:test --testNamePattern=mergeRefs`. The new test fails on `master` and passes with this change; the existing mergeRefs tests are unchanged and pass. I also patched the built `mergeRefs.js` into an installed `@coinbase/cds-web` 9.34.0 and confirmed `Link` and `TextInput` now run a consumer ref's cleanup on unmount.
