# mergeRefs

Release: 1.1.1

`mergeRefs` lets one element feed several refs. You pass it a list of refs and put the result on an element's `ref` prop. While the element is mounted, every ref in the list points at it. When React detaches the element, each ref is released the way that kind of ref expects under React 19.

React 19 lets a callback ref return a cleanup function, which React calls on detach instead of calling the ref with `null`. A callback ref that returns nothing still gets `null` on detach. A merged ref has to give each entry in its list the behaviour that entry asked for, even when the list mixes both kinds. See the [React callback ref reference](https://react.dev/reference/react-dom/components/common#ref-callback).

## Public operation

```ts
mergeRefs<T>(refs: ReadonlyArray<Ref<T> | null | undefined>): RefCallback<T>
```

- **Input.** A list of entries. Each entry is an object ref (`{ current }`), a callback ref, `null` or `undefined`. A callback ref returns either a cleanup function or nothing.
- **Output.** A callback ref to pass to a host element's `ref` prop. What it returns to React is up to the implementation, as long as the rules below hold.

Your code may use another name or argument shape. Point the tracking record at an adapter that translates to this signature (see the repository's CONTRIBUTING.md).

## Rules

Each rule describes what a caller can observe through its own refs. "Attach" means React gives the merged ref an element. "Detach" means React takes it away again, on unmount, on Strict Mode's simulated unmount, or when the merged ref is replaced.

| ID | Rule |
| --- | --- |
| MR-1 | On attach, every non-null entry receives the element exactly once: an object ref's `current` is set to it and a callback ref is called with it. Entries receive it in list order. |
| MR-2 | On detach, every object ref entry has `current` set to `null` exactly once. |
| MR-3 | On detach, every callback entry that returned a function when it was attached has that function called exactly once, and is not called with `null` for that attachment. |
| MR-4 | On detach, every callback entry that returned nothing when it was attached is called with `null` exactly once. |
| MR-5 | MR-2, MR-3 and MR-4 apply to each entry on its own. What one entry is, or returns, never changes how another entry in the same list is detached. |
| MR-6 | `null` and `undefined` entries are ignored. They do not throw and do not change how the other entries behave. |
| MR-7 | When a render replaces the merged ref with a new one built from the same entries, each entry is detached from the old merged ref under MR-2 to MR-4 before the new one attaches it again. When a render passes the same merged ref (for example from a memoized hook), the entries stay attached. |

Left open on purpose: the order in which entries are detached, what the merged ref returns to React, whether the result is memoized and how the implementation stores state.

## Examples

```tsx
const local = useRef<HTMLDivElement>(null)
const measure = useCallback((node: HTMLDivElement) => {
  const observer = new ResizeObserver(onResize)
  observer.observe(node)
  return () => observer.disconnect()   // MR-3: called once on detach
}, [])

<div ref={mergeRefs([local, measure, forwardedRef])} />
// mount:   local.current = div, measure(div), forwardedRef(div) or forwardedRef.current = div
// unmount: local.current = null, the observer disconnects, forwardedRef(null) or .current = null
```

Under Strict Mode in development, React attaches, detaches and attaches again on mount. Each attachment is complete, so a cleanup runs once per attachment: twice in total after mount and unmount.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x with a `react-dom/client` root, development build, `<StrictMode>` | Checked with React 19.3.1 and happy-dom 21.0.4 in Node |
| React 19.x production build | Expected to hold (Strict Mode only adds attachments); not checked |
| Real browsers | Not checked. The rules do not depend on layout or browser events. |
| React 18 and earlier | Not supported. Callback refs cannot return cleanups there. |
| Server rendering | Not applicable. React does not attach refs on the server. |

## What the checks cover

Every check mounts a component in a fresh client root under `<StrictMode>`, then rerenders or unmounts it, and records each ref assignment, callback call and cleanup call. A check passes when each ref's own sequence matches exactly.

The checks do not cover: refs on class components, the same ref listed twice, a list whose entries change between renders, callbacks that throw, cleanup functions that throw, or calling the merged ref by hand outside React.

| Check | Rule | Input |
| --- | --- | --- |
| MR-1.a | MR-1 | Object ref and two callbacks returning nothing; the first three events are in list order |
| MR-2.a | MR-2 | One object ref |
| MR-3.a | MR-3 | One callback returning a cleanup |
| MR-4.a | MR-4 | One callback returning nothing |
| MR-5.a | MR-5 | Object ref and a callback returning nothing on one element |
| MR-5.b | MR-5 | Object ref, a callback returning a cleanup and a callback returning nothing on one element |
| MR-6.a | MR-6 | `null`, object ref, `undefined`, callback returning nothing |
| MR-7.a | MR-7 | Rerender with the same entries: object ref and a callback returning nothing. Expects a detach and reattach only if the committed merged ref changed |
| MR-7.b | MR-7 | Rerender with the same entries: one callback returning a cleanup. Expects a cleanup and reattach only if the committed merged ref changed |
