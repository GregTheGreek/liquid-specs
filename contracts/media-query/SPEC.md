# mediaQuery

Release: 1.1.0

`useMediaQuery(query)` returns whether a CSS media query string currently matches, and rerenders the component when that changes. Any number of components can use the same query.

## Public operation

```ts
useMediaQuery(query: string): boolean
```

- **Input.** A media query string, such as `"(min-width: 768px)"`. It may change between renders.
- **Output.** `true` when the query matches, `false` otherwise.

## Rules

| ID | Rule |
| --- | --- |
| MQ-1 | Once the component has mounted and its effects have run, the returned value equals whether the query matches. |
| MQ-2 | When whether the query matches changes, the component rerenders with the new value. |
| MQ-3 | Components using the same query are independent: unmounting one never stops the others from receiving changes. |
| MQ-4 | When every component using the hook has unmounted, no listener remains on any media query list. |
| MQ-5 | When the query string changes, the value follows the new query, changes to the old query no longer affect it, and no listener remains on the old query. |

Left open on purpose: the value during the very first render (before effects run), whether consumers share one subscription or each have their own, which listener API is used (`addEventListener("change")` or the older `addListener`), and server rendering.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked with a fake `window.matchMedia` that records listeners |
| Real browsers, server rendering, object query syntax | Not checked |

## What the checks cover

Every check replaces `window.matchMedia` with a fake whose matches the check sets, records the value each component committed, and counts the listeners attached through either API.

| Check | Rule | Input |
| --- | --- | --- |
| MQ-1.a | MQ-1 | The query matches before mount |
| MQ-1.b | MQ-1 | The query does not match before mount |
| MQ-2.a | MQ-2 | Mount, then the match changes to true, then back to false |
| MQ-3.a | MQ-3 | Mount A and B on one query; change; unmount A; change; unmount B |
| MQ-4.a | MQ-4 | Mount and unmount one component |
| MQ-5.a | MQ-5 | Mount on query 1, rerender on query 2, change each query |
| MQ-5.b | MQ-5 | Query 2 already matches; mount on query 1, rerender on query 2 with no change event, then query 2 stops matching |
