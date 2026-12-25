# interval

Release: 1.0.0

`useInterval(callback, delay)` calls `callback` every `delay` milliseconds while the component is mounted and `delay` is a number. Setting `delay` to `null` pauses it. Wallet and trading apps use it to poll balances, prices and transaction status, so a call that should not happen is a wasted network request, or several.

## Public operation

```ts
useInterval(callback: () => void | Promise<void>, delay: number | null): void
```

- **Input.** A callback, which may be a new function on every render and may return a promise, and a delay in milliseconds or `null`.
- **Output.** None. The hook only schedules calls.

Your code may use another name or argument shape, such as an options object or a `leading` flag. Point the tracking record at an adapter that translates to this signature and turns any leading-edge call off.

## Rules

| ID | Rule |
| --- | --- |
| IV-1 | While `delay` is a number, `callback` is called repeatedly, the first time `delay` ms after the interval starts and then once per `delay` ms. |
| IV-2 | Each call uses the `callback` from the latest committed render. |
| IV-3 | Once `delay` becomes `null`, no new call starts until `delay` is a number again. This holds even when a promise returned by an earlier call settles later. |
| IV-4 | Once the component unmounts, no new call ever starts. This holds even when a promise returned by an earlier call settles later. |
| IV-5 | When `delay` changes to another number, the interval restarts at the new delay: the next call comes one new `delay` after the change, and calls never also continue at the old delay. |

Left open on purpose: whether a call waits for the previous call's promise before the next one is scheduled (so with a slow callback, calls may be further apart than `delay`); whether changing `callback` restarts the timer; leading-edge calls; and a `delay` of 0.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked with fake `setTimeout`, `setInterval`, their `clear` functions and `Date` |
| Real timers, React 18, server rendering | Not checked |

## What the checks cover

Every check starts fake timers at 0 ms and records each call with its time and the render it came from. In the checks with a slow callback, the first call returns a promise the check settles later; every other call returns a promise that is already settled.

| Check | Rule | Input |
| --- | --- | --- |
| IV-1.a | IV-1 | `delay` 100, advance to 350 ms |
| IV-2.a | IV-2 | Commit a new `callback` at 150 ms, advance to 600 ms |
| IV-3.a | IV-3 | `delay` becomes `null` at 150 ms, advance to 1000 ms |
| IV-3.b | IV-3 | Slow first call at 100 ms; `delay` becomes `null` at 150 ms; the promise settles at 200 ms; advance to 1000 ms |
| IV-4.a | IV-4 | Unmount at 150 ms, advance to 1000 ms |
| IV-4.b | IV-4 | Slow first call at 100 ms; unmount at 150 ms; the promise settles at 200 ms; advance to 1000 ms |
| IV-5.a | IV-5 | `delay` changes from 100 to 300 at 150 ms, advance to 800 ms |
| IV-5.b | IV-5 | Slow first call at 100 ms; `delay` changes to 300 at 150 ms; the promise settles at 200 ms; advance to 800 ms |

Not covered: a callback that throws or rejects, and two hooks sharing a timer.
