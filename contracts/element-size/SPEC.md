# elementSize

Release: 1.0.0

`useElementSize()` returns a ref to attach to an element and that element's current width and height, and rerenders the component when the browser reports a new size. Wallet modals and buttons use it to animate between content sizes.

## Public operation

```ts
useElementSize(): [ref: Ref<Element>, size: { width: number | undefined; height: number | undefined }]
```

- **Input.** None.
- **Output.** A ref for one host element and its size in CSS pixels.

Your code may return an object or more fields, or take options. Point the tracking record at an adapter that translates to this signature without passing options that change timing, such as a debounce.

## Rules

| ID | Rule |
| --- | --- |
| ES-1 | Once the browser reports a size for the attached element, the component rerenders with that width and height. |
| ES-2 | Each later size the browser reports for that element replaces the previous one. |
| ES-3 | When the ref moves to a different element, the size follows the new element, and sizes reported for the old element no longer change it. |
| ES-4 | When the component unmounts, no element is left observed. |

Left open on purpose: the size before the first report (`0`, `undefined` or a synchronous measurement); which box is measured (content box or border box); rounding of fractional sizes; whether one `ResizeObserver` is shared; what happens after the element is removed while the component stays mounted; scroll and orientation handling.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>` | Checked with a fake `ResizeObserver` that records observed elements, and a fake `getBoundingClientRect` on the measured elements, both reporting the same whole-pixel size with no padding or border |
| Real layout, React 18, server rendering | Not checked |

## What the checks cover

Every check replaces `ResizeObserver`, renders one `<div>` with the hook's ref and records each committed size as `width×height`.

| Check | Rule | Input |
| --- | --- | --- |
| ES-1.a | ES-1 | The element is reported at 120×40 |
| ES-2.a | ES-2 | Reported at 120×40, then 360×80 |
| ES-3.a | ES-3 | Reported at 120×40; the ref moves to a new element reported at 300×50; the old element is then reported at 999×999 |
| ES-4.a | ES-4 | Mount, report a size, unmount |
