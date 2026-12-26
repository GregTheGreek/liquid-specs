# imageStatus

Release: 1.0.0

`useImageStatus(src)` loads an image off screen and reports whether it is still loading, has loaded or has failed. Components use it to show a placeholder until a token logo, avatar or NFT image is ready, and a fallback when it fails.

## Public operation

```ts
useImageStatus(src: string): "loading" | "loaded" | "failed"
```

- **Input.** A non-empty image URL. The caller may pass a different URL on a later render.
- **Output.** The status of the URL the component last rendered with.

Your code may return the image element, more fields or other status names, or take options such as `crossOrigin`. Point the tracking record at an adapter that translates names and argument shapes, without passing options that change timing.

## Rules

| ID | Rule |
| --- | --- |
| IS-1 | Until the browser finishes loading the current `src`, the status is `loading`. When the image's `load` event fires it becomes `loaded`; when its `error` event fires it becomes `failed`. |
| IS-2 | After `src` changes, the `load` or `error` of an earlier `src` never changes the status, whatever order the results arrive in. |
| IS-3 | Once a render with a new `src` has been processed, including the effects it runs, the status is `loading` until the new `src` settles. The result of an earlier `src` is not reported for the new one. |
| IS-4 | Rerendering with the same `src` keeps the status and does not request the image again. |

Left open on purpose: what the single render that first receives a new `src` returns, before effects have run (see below); whether the hook uses `new Image()` or `document.createElement("img")`; whether it waits for `decode()` before reporting `loaded`; whether it cancels the old request by clearing handlers, removing listeners or removing the `src` attribute; status names for an empty `src`; caching across components.

**Why the first render with a new `src` is open.** A hook that resets its status in an effect returns the old status for one commit, then `loading`. Every implementation in experiment `async-races` that resets in an effect does this, and so does every effect-based fetch hook. A rule against it would say that state must be derived during render, which is a design choice and not something most callers rely on. IS-3 checks the status once that render has settled, which separates a one-commit lag from a status that stays wrong.

## Not this contract

**A hook that binds to a rendered `<img>`** through `onLoad` props, such as react-hanger's `useImage`, never starts its own request. Its status depends on when the caller renders the element, so these checks do not apply.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked with a fake image loader: `HTMLImageElement` records each `src` it is given, and the check fires `load` or `error` on the images that still have that `src`, in any order |
| Real network, `srcset` and `sizes`, server rendering, React 18 | Not checked |

## What the checks cover

Every check renders one component that calls the hook with a URL and records the status each commit reports. A step such as "b.png loads" fires `load` on every image whose `src` is still that URL, then lets promise callbacks run. An image whose `src` was changed or removed receives nothing, as in a browser.

| Check | Rule | Input |
| --- | --- | --- |
| IS-1.a | IS-1 | Render `a.png`; `a.png` loads |
| IS-1.b | IS-1 | Render `a.png`; `a.png` fails |
| IS-2.a | IS-2 | Render `a.png`, then `b.png`; `b.png` loads; then `a.png` fails |
| IS-2.b | IS-2 | Render `a.png`, then `b.png`; `a.png` loads while `b.png` is pending; then `b.png` fails |
| IS-2.c | IS-2 | Render `a.png`; `a.png` loads but its `decode()` has not finished; render `b.png`; `a.png`'s `decode()` finishes; then `b.png` loads |
| IS-3.a | IS-3 | Render `a.png`; it loads; render `b.png`; then `b.png` loads |
| IS-3.b | IS-3 | Render `a.png`; it fails; render `b.png`; then `b.png` loads |
| IS-4.a | IS-4 | Render `a.png`; it loads; rerender with `a.png` and another prop changed |
