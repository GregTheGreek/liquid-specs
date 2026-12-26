# asyncResult

Release: 1.0.0

`useAsyncResult(load, deps)` calls `load` when the component mounts and whenever `deps` change, and reports the result of the promise for the current `deps`: pending, the value, or the error. Wallets use it to show a balance, a quote or a token's metadata for the token or account currently selected.

## Public operation

```ts
useAsyncResult<T>(load: () => Promise<T>, deps: readonly unknown[]):
  { status: "pending" } | { status: "success"; value: T } | { status: "error"; error: unknown }
```

- **Input.** A function returning a promise, usually a new inline function on every render, and the values it reads, compared like effect dependencies.
- **Output.** The state of the request for the `deps` the component last rendered with.

Your code may return a tuple or other field names, keep the previous value while a new request is pending, or offer a manual `execute`. Point the tracking record at an adapter that translates names and shapes only.

## Rules

| ID | Rule |
| --- | --- |
| AR-1 | Until the promise for the current `deps` settles, the status is `pending`. When it resolves the status is `success` with its value; when it rejects, `error` with its reason. |
| AR-2 | After `deps` change, the promise for earlier `deps` never changes the result, whatever order the promises settle in. |
| AR-3 | Once a render with new `deps` has been processed, including the effects it runs, the status is `pending` until the new promise settles. |
| AR-4 | Rerendering with the same `deps` and a new inline `load` keeps the result and does not call `load` again. |

Left open on purpose: what the single render that first receives new `deps` returns, before effects run; whether the previous value stays readable while `pending` (stale-while-revalidate is allowed, as long as the status says `pending`); whether `load` runs twice on mount under Strict Mode; whether an obsolete request is aborted; retries and caching; the result after unmount.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked with a fake loader: each call of `load` returns a promise that the check resolves or rejects by the `deps` it was made for, in any order |
| Suspense-based data hooks, server rendering, React 18 | Not checked |

## What the checks cover

Every check renders one component that passes a token symbol as the only dependency and a new inline `load` on every render, and records the result each commit reports, such as `USDC: success 1.00`.

| Check | Rule | Input |
| --- | --- | --- |
| AR-1.a | AR-1 | Render `ETH`; its request resolves with `3200` |
| AR-1.b | AR-1 | Render `ETH`; its request rejects |
| AR-2.a | AR-2 | Render `ETH`, then `USDC`; `USDC` resolves with `1.00`; then `ETH` resolves with `3200` |
| AR-2.b | AR-2 | Render `ETH`, then `USDC`; `ETH` resolves while `USDC` is pending; then `USDC` resolves |
| AR-2.c | AR-2 | Render `ETH`, then `USDC`; `USDC` resolves; then `ETH` rejects |
| AR-3.a | AR-3 | Render `ETH`; it resolves; render `USDC`; then `USDC` resolves |
| AR-4.a | AR-4 | Render `ETH`; it resolves; rerender with `ETH`, a new inline `load` and another prop changed |
