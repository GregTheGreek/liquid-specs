// Independent check of the OC-6 failures, outside the contract harness: the real files from
// sushiswap, argent-x and Uniswap's packages/utilities, no Strict Mode. The component is shaped
// like Uniswap's RecentlyConnectedModal on mobile web: it renders nothing while closed but keeps
// passing its close handler. Each press is a plain mousedown on the page.
//
//   node scripts/fetch-wild.mjs click-outside/
//   npx vitest run --root experiments/009-click-outside/verify --environment happy-dom
import { act, createElement, useRef, type RefObject } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { useOnClickOutside as sushi } from "../../../implementations/click-outside/wild/sushiswap/src/use-on-click-outside.ts";
import { useOnClickOutside as argent } from "../../../implementations/click-outside/wild/argent-x/src/useOnClickOutside.ts";
import { useOnClickOutside as uniswap } from "../../../implementations/click-outside/wild/uniswap-utilities/src/hooks.ts";
import { useOnClickOutside as metabase } from "../../../implementations/click-outside/wild/metabase/src/use-on-click-outside.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Hook = (ref: RefObject<HTMLDivElement | null>, onClose: () => void) => void;
const hooks: Record<string, Hook> = {
  sushiswap: (ref, onClose) => sushi(ref, onClose),
  "argent-x": (ref, onClose) => argent(ref as RefObject<HTMLDivElement>, onClose),
  "uniswap-utilities": (ref, onClose) => uniswap({ node: ref, handler: onClose }),
  "metabase (control)": (ref, onClose) => metabase(ref, onClose),
};

function closedModalCalls(hook: Hook) {
  let calls = 0;
  function Modal({ isOpen }: { isOpen: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    hook(ref, () => calls++);
    return isOpen ? createElement("div", { ref }) : null;
  }
  const page = document.body.appendChild(document.createElement("main"));
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const press = () => act(() => page.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
  act(() => root.render(createElement(Modal, { isOpen: false })));
  press(); // never opened
  act(() => root.render(createElement(Modal, { isOpen: true })));
  act(() => root.render(createElement(Modal, { isOpen: false })));
  press(); // opened, then closed
  act(() => root.unmount());
  page.remove();
  container.remove();
  return calls;
}

for (const [name, hook] of Object.entries(hooks)) {
  const expected = name.includes("control") ? 0 : 2;
  test(`${name}: two presses while the modal renders nothing call onClose ${expected} times`, () => {
    const calls = closedModalCalls(hook);
    console.log(`${name}: ${calls} calls`);
    expect(calls).toBe(expected);
  });
}
