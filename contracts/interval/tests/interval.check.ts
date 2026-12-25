// Checks for the interval contract. Expected values come from SPEC.md.

import { vi } from "vitest";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type UseInterval = (callback: () => void | Promise<void>, delay: number | null) => void;
const useInterval = implementation<UseInterval>("useInterval");
const check = defineContract("interval");

/** Controls the promise the first call returns in the slow-callback checks. */
interface Gate {
  slowFirst: boolean;
  calls: number;
  settle?: () => void;
}

interface HostProps {
  label: string;
  delay: number | null;
  t: Trace;
  gate: Gate;
}

// Passes a new inline callback on every render, as components usually do.
function Host({ label, delay, t, gate }: HostProps) {
  useInterval(() => {
    t.record("calls", `${label} at ${Date.now()} ms`);
    gate.calls++;
    if (gate.slowFirst && gate.calls === 1) {
      return new Promise<void>((resolve) => {
        gate.settle = resolve;
      });
    }
    return Promise.resolve();
  }, delay);
  return null;
}

const host = (props: HostProps) => () => createElement(Host, props);

/** Runs a check body with fake timers starting at 0 ms. */
function withTimers(slowFirst: boolean, body: (t: Trace, gate: Gate) => Promise<void>) {
  return async (t: Trace) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(0);
    try {
      await body(t, { slowFirst, calls: 0 });
    } finally {
      vi.useRealTimers();
    }
  };
}

// The async variant also runs promise callbacks between timers, so code that awaits the callback can schedule its next timer.
const advanceTo = (t: Trace, ms: number) =>
  t.act(`advance timers to ${ms} ms`, async () => {
    await vi.advanceTimersByTimeAsync(ms - Date.now());
  });

const settle = (t: Trace, gate: Gate) =>
  t.act(`the first call's promise settles at ${Date.now()} ms`, async () => {
    gate.settle?.();
  });

const describe = (p: { label: string; delay: number | null }) => `<Host callback=${p.label} delay=${p.delay}>`;

check(
  "IV-1.a",
  "calls repeat once per delay",
  withTimers(false, async (t, gate) => {
    const props = { label: "A", delay: 100, t, gate };
    const mounted = await t.mount(describe(props), host(props));
    await advanceTo(t, 350);
    t.expectProbe("calls", ["A at 100 ms", "A at 200 ms", "A at 300 ms"]);
    await mounted.unmount();
  }),
);

check(
  "IV-2.a",
  "calls after a new callback commits use the new callback",
  withTimers(false, async (t, gate) => {
    const a = { label: "A", delay: 100, t, gate };
    const mounted = await t.mount(describe(a), host(a));
    await advanceTo(t, 150);
    const b = { ...a, label: "B" };
    await mounted.rerender(describe(b), host(b));
    await advanceTo(t, 600);
    const calls = t.of("calls");
    t.expect("calls before the change", ["A at 100 ms"], calls.filter((c) => Number(c.split(" ")[2]) < 150));
    const after = calls.filter((c) => Number(c.split(" ")[2]) >= 150).map((c) => c.split(" ")[0]);
    t.expect("callbacks used after the change", ["B"], [...new Set(after)]);
    await mounted.unmount();
  }),
);

check(
  "IV-3.a",
  "a null delay stops the calls",
  withTimers(false, async (t, gate) => {
    const props = { label: "A", delay: 100 as number | null, t, gate };
    const mounted = await t.mount(describe(props), host(props));
    await advanceTo(t, 150);
    const paused = { ...props, delay: null };
    await mounted.rerender(describe(paused), host(paused));
    await advanceTo(t, 1000);
    t.expectProbe("calls", ["A at 100 ms"]);
    await mounted.unmount();
  }),
);

check(
  "IV-3.b",
  "a null delay stops the calls even when a slow call settles afterwards",
  withTimers(true, async (t, gate) => {
    const props = { label: "A", delay: 100 as number | null, t, gate };
    const mounted = await t.mount(describe(props), host(props));
    await advanceTo(t, 150);
    const paused = { ...props, delay: null };
    await mounted.rerender(describe(paused), host(paused));
    await advanceTo(t, 200);
    await settle(t, gate);
    await advanceTo(t, 1000);
    t.expectProbe("calls", ["A at 100 ms"]);
    await mounted.unmount();
  }),
);

check(
  "IV-4.a",
  "unmounting stops the calls",
  withTimers(false, async (t, gate) => {
    const props = { label: "A", delay: 100, t, gate };
    const mounted = await t.mount(describe(props), host(props));
    await advanceTo(t, 150);
    await mounted.unmount();
    await advanceTo(t, 1000);
    t.expectProbe("calls", ["A at 100 ms"]);
  }),
);

check(
  "IV-4.b",
  "unmounting stops the calls even when a slow call settles afterwards",
  withTimers(true, async (t, gate) => {
    const props = { label: "A", delay: 100, t, gate };
    const mounted = await t.mount(describe(props), host(props));
    await advanceTo(t, 150);
    await mounted.unmount();
    await advanceTo(t, 200);
    await settle(t, gate);
    await advanceTo(t, 1000);
    t.expectProbe("calls", ["A at 100 ms"]);
  }),
);

check(
  "IV-5.a",
  "a new delay restarts the interval at the new delay",
  withTimers(false, async (t, gate) => {
    const props = { label: "A", delay: 100, t, gate };
    const mounted = await t.mount(describe(props), host(props));
    await advanceTo(t, 150);
    const slower = { ...props, delay: 300 };
    await mounted.rerender(describe(slower), host(slower));
    await advanceTo(t, 800);
    t.expectProbe("calls", ["A at 100 ms", "A at 450 ms", "A at 750 ms"]);
    await mounted.unmount();
  }),
);

check(
  "IV-5.b",
  "a new delay leaves one interval even when a slow call settles afterwards",
  withTimers(true, async (t, gate) => {
    const props = { label: "A", delay: 100, t, gate };
    const mounted = await t.mount(describe(props), host(props));
    await advanceTo(t, 150);
    const slower = { ...props, delay: 300 };
    await mounted.rerender(describe(slower), host(slower));
    await advanceTo(t, 200);
    await settle(t, gate);
    await advanceTo(t, 800);
    t.expectProbe("calls", ["A at 100 ms", "A at 450 ms", "A at 750 ms"]);
    await mounted.unmount();
  }),
);
