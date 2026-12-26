# clickOutside

Release: 1.0.1

`useOnClickOutside(ref, handler)` calls `handler` when the user presses a mouse button or touches the screen anywhere outside the element that `ref` holds. Menus, popovers, inline editors and dialogs use it to close themselves, as in `useOnClickOutside(menuRef, () => setOpen(false))`. A missed call leaves a menu open. An extra call can close a menu the user is working in, cancel an edit, or, when the handler toggles something, undo the press.

## Public operation

```ts
useOnClickOutside(ref: RefObject<Element | null>, handler: () => void): void
```

- **Input.** A ref object, usually from `useRef` and attached with `ref={...}`, which may hold no element. A handler, which may be a new function on every render.
- **Output.** None. The hook only calls `handler`.

A **press** is everything the browser dispatches for one mouse-button press or one tap, all at the same target:

- mouse: `pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click`;
- tap: `pointerdown`, `touchstart`, `pointerup`, `touchend`, then the compatibility `mousedown`, `mouseup`, `click` that browsers send after a tap.

A press is **outside** when its target is neither the element `ref` holds nor a descendant of it.

Your code may use another name, an options object, extra refs to ignore or an `enabled` flag. Point the tracking record at an adapter that translates to this signature with nothing ignored and the hook enabled.

## Rules

| ID | Rule |
| --- | --- |
| OC-1 | Each press outside the element calls `handler` exactly once, after the press starts and before the next press starts. This holds for mouse presses and for taps. |
| OC-2 | A press on the element or on any of its descendants never calls `handler`. |
| OC-3 | Each call uses the `handler` from the latest committed render. |
| OC-4 | Once the component unmounts, no press ever calls `handler`. |
| OC-5 | Each press is judged against the element `ref` holds when the press happens, including an element that was attached, replaced or moved after the hook mounted. |
| OC-6 | While `ref` holds no element, no press calls `handler`. This holds before an element is first attached and after it is removed. |

Left open on purpose: which event of a press triggers the call (`pointerdown`, `mousedown`, `touchstart`, `mouseup` or `click`), and whether the call happens inside that event's listener or in a microtask after it; whether `handler` receives the event; whether the hook listens in the capture or the bubble phase, and so whether a press whose propagation an element stops still counts; presses inside a React portal rendered from the element; presses whose target is removed from the document during the press; right and middle mouse buttons; focus moving outside by keyboard (`focusin`); presses in other documents and iframes; and whether the listener is attached in a passive or a layout effect, as long as it is in place once the mount has committed.

## Not this contract

- **Dismiss on any interaction outside, including focus.** Hooks that also listen to `focusin` call the handler when keyboard focus leaves the element. That is a different job. The checks press only targets that cannot take focus, so such a hook is judged on its presses alone.
- **Outside the component's React tree.** Dismissable layers in component libraries treat content portalled from the element as inside, because it is inside in the React tree. This contract is about the DOM element `ref` holds; portals are left open.

## Supported environments

| Environment | Status |
| --- | --- |
| React 19.x client root, development build, `<StrictMode>`, happy-dom | Checked with events the check dispatches on `document` targets |
| Real browsers, React 18, server rendering | Not checked |

## What the checks cover

Every check mounts a component that holds `ref`, renders `<div id="menu"><span id="menu-item"></span></div>` and attaches `ref` to `#menu` unless the input says otherwise. A `<span id="page">` outside React is appended to `document.body` and stands for the rest of the page. None of the targets can take focus. Each call records which press it happened during and which render's handler ran.

| Check | Rule | Input |
| --- | --- | --- |
| OC-1.a | OC-1 | Two mouse presses on `#page` |
| OC-1.b | OC-1 | One tap on `#page` |
| OC-2.a | OC-2 | A mouse press on `#menu`, then one on `#menu-item` |
| OC-2.b | OC-2 | A tap on `#menu-item` |
| OC-3.a | OC-3 | Commit handler B in place of A, then a mouse press on `#page` |
| OC-4.a | OC-4 | A mouse press on `#page`, unmount, then a mouse press and a tap on `#page` |
| OC-5.a | OC-5 | Mount with `ref` on `#menu` beside a `<div id="other">`; move `ref` to `#other`; a mouse press on `#menu`, then one on `#other` |
| OC-5.b | OC-5 | Mount with no `#menu`; render `#menu` with `ref` on it; a mouse press on `#menu-item`, then one on `#page` |
| OC-6.a | OC-6 | Mount with no `#menu`; a mouse press and a tap on `#page` |
| OC-6.b | OC-6 | Mount with `#menu`; remove it; a mouse press and a tap on `#page` |

Not covered: real browser event dispatch, a handler that throws, and two hooks on the same element.
