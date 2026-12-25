// Independent check of the IV-3.b / IV-4.b failures, outside the contract harness:
// Uniswap's real useInterval file, real timers, no Strict Mode, driven the way the web
// app's heartbeat drives it (an async tick; delay switches to null while the tab is hidden).
//
//   node scripts/fetch-wild.mjs uniswap-interface
//   npx vitest run --root experiments/006-crypto/verify --environment happy-dom
import { createElement, act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { useInterval as original } from "../../../implementations/interval/wild/uniswap-interface/src/useInterval.ts";
import { useInterval as repaired } from "../../../implementations/interval/wild/uniswap-interface-repaired/src/useInterval.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const DELAY = 50; // stands in for the 30 s price tick
const FETCH = 80; // stands in for a refresh request that is still in flight

function setup(useInterval = original) {
  const calls: number[] = [];
  const start = Date.now();
  // Like the heartbeat's stableTick: a stable async callback awaiting a refresh.
  const tick = async () => {
    calls.push(Date.now() - start);
    await sleep(FETCH);
  };
  function Heartbeat({ visible }: { visible: boolean }) {
    useInterval(tick, visible ? DELAY : null, false);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const render = (visible: boolean) => act(async () => root.render(createElement(Heartbeat, { visible })));
  return { calls, render, root };
}

test("hiding the tab during a refresh does not stop polling", async () => {
  const { calls, render, root } = setup();
  await render(true);
  await sleep(DELAY + 20); // first tick is in flight
  await render(false); // tab hidden: delay = null
  const hiddenAt = calls.length;
  await sleep(600);
  const whileHidden = calls.length - hiddenAt;
  await act(async () => root.unmount());
  console.log(`ticks while hidden for 600 ms: ${whileHidden}`);
  expect(whileHidden).toBeGreaterThan(0); // the bug: polling continued while hidden
});

test("unmounting during a refresh leaves a polling loop behind", async () => {
  const { calls, render, root } = setup();
  await render(true);
  await sleep(DELAY + 20);
  await act(async () => root.unmount());
  const at = calls.length;
  await sleep(600);
  console.log(`ticks after unmount in 600 ms: ${calls.length - at}`);
  expect(calls.length - at).toBeGreaterThan(0);
});

test("each hide-during-refresh and show adds another loop", async () => {
  const { calls, render, root } = setup();
  await render(true);
  for (let i = 0; i < 3; i++) {
    await sleep(DELAY + 20);
    await render(false);
    await sleep(10);
    await render(true);
  }
  const at = calls.length;
  await sleep(1300);
  const rate = (calls.length - at) / 1.3;
  await act(async () => root.unmount());
  // One loop ticks about once per DELAY + FETCH = 130 ms, so about 7.7 per second.
  console.log(`ticks per second after 3 hide/show cycles: ${rate.toFixed(1)} (one loop: ${(1000 / (DELAY + FETCH)).toFixed(1)})`);
  expect(rate).toBeGreaterThan(1.5 * (1000 / (DELAY + FETCH)));
});

test("control: the repaired copy stops while hidden and after unmount", async () => {
  const hidden = setup(repaired);
  await hidden.render(true);
  await sleep(DELAY + 20);
  await hidden.render(false);
  const at = hidden.calls.length;
  await sleep(600);
  await act(async () => hidden.root.unmount());
  const gone = setup(repaired);
  await gone.render(true);
  await sleep(DELAY + 20);
  await act(async () => gone.root.unmount());
  const at2 = gone.calls.length;
  await sleep(600);
  console.log(`repaired: ticks while hidden ${hidden.calls.length - at}, after unmount ${gone.calls.length - at2}`);
  expect([hidden.calls.length - at, gone.calls.length - at2]).toEqual([0, 0]);
});
