# previousRender

Release: 1.0.0

`usePrevious(value)` returns the `value` that the component's previous committed render received. Effects compare it with the current value to act once when something changes, for example `if (previousChainId !== chainId) switchNetwork()`.

## Public operation

```ts
usePrevious<T>(value: T): T | undefined
```

- **Input.** Any value, compared with `Object.is`.
- **Output.** The value from the previous committed render, read during render and in effects.

Your code may use another name or take an initial value. Point the tracking record at an adapter that translates to this signature.

## Rules

| ID | Rule |
| --- | --- |
| PR-1 | When a render commits a value different from the previous committed render's, it returns the previous committed render's value. |
| PR-2 | When a render commits the same value as the previous committed render, it returns that value, so `previous !== value` is false and a change is seen once. |
| PR-3 | A render that does not commit, because it suspended or was discarded, never changes what later renders return. |

Left open on purpose: what the first render returns (`undefined`, the current value, or an initial value the caller passes); whether the value is updated in a passive or a layout effect.

## Not this contract

**The previous distinct value.** Some hooks named `usePrevious` keep returning the last *different* value across rerenders that pass the same value, such as ConnectKit's, whose modal uses it to pick a page transition direction. They fail PR-2 by design. Used for change detection in an effect, they report the same change on every rerender.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked |
| Server rendering, React 18, transitions interrupted by a newer update | Not checked |

## What the checks cover

Every check passes chain names as values and records, for each committed render after the first, the value it returned.

| Check | Rule | Input |
| --- | --- | --- |
| PR-1.a | PR-1 | Commit `mainnet`, then `base`, then `arbitrum` |
| PR-2.a | PR-2 | Commit `mainnet`, then `base`, then `base` again with another prop changed |
| PR-3.a | PR-3 | Commit `mainnet`, then `base`; a render with `arbitrum` suspends; then commit `base` again |
