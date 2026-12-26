# isMounted

Release: 1.0.0

`useIsMounted()` returns `false` on a component's first render and `true` once it has mounted. Apps use it to hold back markup that differs between the server and the browser, such as a connected wallet's address, until the component is on screen, so hydration does not mismatch.

## Public operation

```ts
useIsMounted(): boolean
```

- **Input.** None.
- **Output.** Whether this component has mounted, read during render.

Some code returns a getter instead and its callers call it during render. Point the tracking record at an adapter that calls it during render the same way. A getter meant to be called later, from callbacks, to ask "is this component still mounted?" is a different contract; see "Not this contract" below.

## Rules

| ID | Rule |
| --- | --- |
| IM-1 | A component's first render returns `false`. This holds for every component, including one that mounts after others already have, and while hydrating server markup. |
| IM-2 | Once the component has mounted and its effects have run, it rerenders with `true` without any other update. |
| IM-3 | After that, it returns `true` on every render while the component stays mounted. |

IM-1 is the point of the hook. Server rendering runs only a first render, so a first client render that also returns `false` produces the same markup and hydrates without a mismatch.

Left open on purpose: whether `true` arrives through `useEffect` or `useLayoutEffect`; what is returned after unmount (no render happens); whether the hook works in React Native or server components.

## Not this contract

- **A live getter**, such as usehooks-ts `useIsMounted`, returns a function that reads a ref and reports `false` after unmount, for guarding async callbacks. Calling it during render never causes the rerender IM-2 requires.
- **A shared "hydrated" flag**, such as `useSyncExternalStore(subscribe, () => true, () => false)`, returns `true` on the first render of any component mounted after hydration. That breaks IM-1 by design, and it is the right choice when the goal is to skip the extra render rather than to match the server.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root (`createRoot`) and hydration (`hydrateRoot`), development build, `<StrictMode>` | Checked |
| Server rendering, React 18, React Native | Not checked. The hydration check uses the markup a server render produces under IM-1 |

## What the checks cover

Every check renders `<span>{String(value)}</span>` and records each value a component commits, skipping repeats.

| Check | Rule | Input |
| --- | --- | --- |
| IM-1.a | IM-1 | Mount A with `createRoot` |
| IM-1.b | IM-1 | Mount A; later add B beside it |
| IM-1.c | IM-1 | Hydrate server markup `<span>false</span>` with `hydrateRoot` |
| IM-2.a | IM-2 | Mount A and do nothing else |
| IM-3.a | IM-3 | Mount A, then rerender it twice with new props |
