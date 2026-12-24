# debouncedCallback

Release: 1.0.0

`useDebouncedCallback(fn, wait)` returns a function that delays calling `fn` until `wait` milliseconds have passed without another call. It calls `fn` once, on the trailing edge, with the arguments of the last call. The returned function also has a `cancel()` method.

## Public operation

```ts
useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, wait: number): ((...args: A) => void) & { cancel(): void }
```

- **Input.** A function, which may be a new function on every render, and a wait in milliseconds, which stays the same.
- **Output.** A debounced function with `cancel()`, called from event handlers and effects.

## Rules

| ID | Rule |
| --- | --- |
| DB-1 | Calls that each come less than `wait` ms after the previous call form one burst. A burst calls `fn` exactly once, `wait` ms after its last call, with that call's arguments. This holds even when the component rerenders during the burst. |
| DB-2 | Calls more than `wait` ms apart call `fn` once each. |
| DB-3 | When `fn` is called, it is the `fn` from the latest committed render. A render that does not commit never changes it. |
| DB-4 | `cancel()` discards a pending call. A later call starts a new burst. |
| DB-5 | Unmounting the component discards a pending call. |

DB-5 is a product decision: a search box should not fire after it is gone. Code that must save on unmount needs a different contract with an explicit flush.

Left open on purpose: leading-edge calls, `maxWait`, `flush()`, `isPending()`, what the debounced function returns, whether its identity is stable, and calls with `wait` of 0.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked with fake `setTimeout`, `clearTimeout` and `Date` |
| Real timers, React 18, server rendering | Not checked |

## What the checks cover

Every check uses `wait` = 100 ms, fake timers starting at 0 ms, and records each call to `fn` with its arguments and the time.

| Check | Rule | Input |
| --- | --- | --- |
| DB-1.a | DB-1 | Calls at 0, 50 and 100 ms; nothing by 199 ms, one call at 200 ms |
| DB-1.b | DB-1 | The same burst, rerendering with a new inline `fn` after each call |
| DB-2.a | DB-2 | Calls at 0 and 150 ms |
| DB-3.a | DB-3 | Call at 0 ms, commit a new `fn` at 50 ms |
| DB-3.b | DB-3 | Call at 0 ms, a render with a new `fn` suspends at 50 ms |
| DB-4.a | DB-4 | Call at 0 ms, `cancel()` at 50 ms, call again at 250 ms |
| DB-5.a | DB-5 | Call at 0 ms, unmount at 50 ms |
