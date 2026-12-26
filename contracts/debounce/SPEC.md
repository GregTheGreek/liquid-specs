# debounce

Release: 1.0.0
Requires: nothing

`debounce(fn, wait)` returns a function that delays calling `fn` until `wait` milliseconds have passed without another call. It calls `fn` once, on the trailing edge, with the arguments and `this` of the last call. The returned function also has a `cancel()` method. It is plain JavaScript: no framework, no DOM.

## Public operation

```ts
debounce<T, A extends unknown[]>(fn: (this: T, ...args: A) => void, wait: number): ((this: T, ...args: A) => void) & { cancel(): void }
```

- **Input.** A function and a wait in milliseconds, greater than 0.
- **Output.** A debounced function with `cancel()`. Callers call it directly, pass it as an event listener, or store it as a method.

## Rules

| ID | Rule |
| --- | --- |
| DE-1 | Calls that each come less than `wait` ms after the previous call form one burst. A burst calls `fn` exactly once, `wait` ms after its last call, with exactly that call's arguments. Nothing is called during the burst. |
| DE-2 | Calls more than `wait` ms apart call `fn` once each, each `wait` ms after its own call. |
| DE-3 | `fn` is called with the `this` value of the last call in its burst, so a debounced function works as a method or a `function` event listener. |
| DE-4 | `cancel()` discards a pending call. A later call starts a new burst. Calling `cancel()` when nothing is pending does nothing. |
| DE-5 | Each call to `debounce` returns an independent function. Calls to one never delay, replace or cancel calls to another, even when both wrap the same `fn`. |

DE-3 is a product decision. Many copies are arrow functions that drop `this`; that is harmless when every caller passes a closure, and wrong as soon as someone debounces a method.

Left open on purpose: leading-edge calls, `maxWait`, `flush()`, `pending()`, what the debounced function returns, what happens when `fn` throws, calls exactly `wait` ms apart, a `wait` of 0, and whether time is measured with `setTimeout` alone or with `Date.now()`.

## Examples

```ts
const save = debounce((text: string) => api.save(text), 300)
save("h"); save("he"); save("hel")   // one api.save("hel"), 300 ms after the last call
save.cancel()                         // nothing pending: does nothing

const view = { width: 0, onResize: debounce(function (this: View, w: number) { this.width = w }, 100) }
view.onResize(640)                    // after 100 ms, view.width === 640
```

## Supported environments

| Environment | Status |
| --- | --- |
| Node 20 or later, no DOM (record `environment.dom` is `"none"`) | Checked with fake `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`, `Date` and `performance`, installed before the implementation loads |
| happy-dom, for copies that call `window.setTimeout` (any other `environment.dom`) | Checked the same way |
| Real browsers, Deno, Bun, real timers | Not checked |

## What the checks cover

Every check uses `wait` = 100 ms, fake timers starting at 0 ms, and records each call to `fn` with its arguments, its `this` and the time.

| Check | Rule | Input |
| --- | --- | --- |
| DE-1.a | DE-1 | Calls at 0, 50 and 100 ms; nothing by 199 ms, one call at 200 ms |
| DE-1.b | DE-1 | Calls at 0, 90, 180 and 270 ms, a burst longer than `wait`; one call at 370 ms |
| DE-1.c | DE-1 | One call with three arguments (a string, a number, an object); `fn` receives exactly those three |
| DE-2.a | DE-2 | Calls at 0 and 150 ms |
| DE-3.a | DE-3 | The debounced function stored as a method and called as `view.onResize(640)` |
| DE-3.b | DE-3 | One debounced function called as a method of `first` at 0 ms and of `second` at 50 ms |
| DE-4.a | DE-4 | Call at 0 ms, `cancel()` at 50 ms, call again at 250 ms |
| DE-4.b | DE-4 | `cancel()` before any call and after `fn` ran, then a call |
| DE-5.a | DE-5 | Two debounced functions wrapping two functions: A called at 0 ms, B at 50 ms |
| DE-5.b | DE-5 | Two debounced functions wrapping the same function: A called at 0 ms, B at 50 ms, A cancelled at 60 ms |

Not covered: a call made from inside `fn`, a `fn` that throws, and real timers. Implementations that save `Date.now` or `setTimeout` when they load (underscore does) are covered, because the fake timers are installed first.
