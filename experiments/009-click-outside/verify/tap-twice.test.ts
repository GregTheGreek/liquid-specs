// Independent check of the OC-1.b failure, outside the contract harness: Primer Brand's real
// useOnClickOutside file, no Strict Mode, driven like ActionMenu (a menu that closes on an
// outside press). One tap dispatches what a mobile browser sends: pointer events, touch
// events, then the compatibility mouse events.
//
//   node scripts/fetch-wild.mjs click-outside/
//   npx vitest run --root experiments/009-click-outside/verify --environment happy-dom
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { useOnClickOutside as primer } from "../../../implementations/click-outside/wild/primer-brand/src/useOnClickOutside.ts";
import { useOnClickOutside as usehooks } from "usehooks-ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function tap(target: Element) {
  const init = { bubbles: true, cancelable: true, composed: true };
  target.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerType: "touch" }));
  target.dispatchEvent(new TouchEvent("touchstart", init));
  target.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerType: "touch" }));
  target.dispatchEvent(new TouchEvent("touchend", init));
  target.dispatchEvent(new MouseEvent("mousedown", init));
  target.dispatchEvent(new MouseEvent("mouseup", init));
  target.dispatchEvent(new MouseEvent("click", init));
}

function callsForOneTap(useOnClickOutside: typeof primer) {
  let calls = 0;
  function Menu() {
    const ref = useRef<HTMLUListElement>(null);
    useOnClickOutside(ref, () => calls++);
    return createElement("ul", { ref });
  }
  const page = document.body.appendChild(document.createElement("main"));
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  act(() => root.render(createElement(Menu)));
  act(() => tap(page));
  act(() => root.unmount());
  page.remove();
  container.remove();
  return calls;
}

test("Primer Brand: one tap outside calls the handler twice", () => {
  const calls = callsForOneTap(primer);
  console.log(`primer-brand: ${calls} calls for one tap`);
  expect(calls).toBe(2);
});

test("control: usehooks-ts calls the handler once for the same tap", () => {
  const calls = callsForOneTap(usehooks as unknown as typeof primer);
  console.log(`usehooks-ts: ${calls} calls for one tap`);
  expect(calls).toBe(1);
});
