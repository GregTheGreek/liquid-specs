// RainbowKit's useIsMounted returns a getter, but the getter closes over render-time state:
// called after unmount it still says true. usehooks-ts's getter reads a ref and says false.
// Harmless for RainbowKit, whose callers only call it during render, but the two same-named
// hooks answer different questions.
//
//   node scripts/fetch-wild.mjs is-mounted/wild/rainbowkit
//   npx vitest run --root experiments/007-is-mounted/verify --environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { useIsMounted as usehooks } from "usehooks-ts";
import { expect, test } from "vitest";
import { useIsMounted as rainbowkit } from "../../../implementations/is-mounted/wild/rainbowkit/src/useIsMounted.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function askAfterUnmount(hook: () => () => boolean) {
  let getter!: () => boolean;
  function Probe() {
    getter = hook();
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Probe)));
  const before = getter();
  await act(async () => root.unmount());
  return { before, after: getter() };
}

test("after unmount, RainbowKit's getter says true and usehooks-ts's says false", async () => {
  const r = await askAfterUnmount(rainbowkit);
  const u = await askAfterUnmount(usehooks);
  console.log(`rainbowkit: mounted ${r.before}, after unmount ${r.after}; usehooks-ts: mounted ${u.before}, after unmount ${u.after}`);
  expect([r, u]).toEqual([{ before: true, after: true }, { before: true, after: false }]);
});
