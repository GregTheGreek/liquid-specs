# latestCallback

Release: 1.0.0

`useLatestCallback(fn)` returns a function whose identity never changes while the component stays mounted, but which always runs the `fn` from the latest committed render. Use it to pass a handler to effects, subscriptions or memoized children without re-subscribing every time the handler changes.

## Public operation

```ts
useLatestCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R
```

- **Input.** A function. A new function may be passed on every render.
- **Output.** A function to call from event handlers, effects and callbacks after the component has committed.

## Rules

"Committed" means React finished a render and applied it. A render that suspends, throws or is abandoned is not committed.

| ID | Rule |
| --- | --- |
| LC-1 | The returned function has the same identity in every committed render of one mounted component. |
| LC-2 | After a render commits, calling the returned function runs the `fn` passed in that render. This holds from that commit's passive effects (`useEffect`) onward and in later event handlers. |
| LC-3 | The returned function passes all its arguments to `fn` unchanged and returns what `fn` returns. |
| LC-4 | A render that does not commit never changes which `fn` runs. Calling the returned function after a suspended render runs the `fn` from the last committed render. |

Left open on purpose: what happens when the returned function is called during render, which `fn` runs inside layout effects of the same commit, and what `this` is.

## Example

```tsx
const onMessage = useLatestCallback((m: Message) => setLog((log) => [...log, `${room}: ${m.text}`]))
useEffect(() => socket.subscribe(onMessage), [socket, onMessage])   // subscribes once
```

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked |
| React 18 | Not checked |
| Server rendering | Not applicable: the returned function must not be called during render |

## What the checks cover

Every check mounts one component in a fresh client root under `<StrictMode>` and records each call to the callbacks it passes.

| Check | Rule | Input |
| --- | --- | --- |
| LC-1.a | LC-1 | Mount with A, rerender with B, then C; compare the identity committed each time |
| LC-2.a | LC-2 | Mount with A, rerender with B, then call the returned function |
| LC-2.b | LC-2 | Mount with A, rerender with B, call the returned function from that render's `useEffect` |
| LC-3.a | LC-3 | Call with two arguments; check the arguments `fn` received and the return value |
| LC-4.a | LC-4 | Mount with A, rerender with B in a render that suspends, call; then commit B and call again |

Not covered: calls during render, layout-effect timing, `this`, callbacks that throw.
