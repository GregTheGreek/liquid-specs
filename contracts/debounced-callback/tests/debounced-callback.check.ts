// Checks for the debouncedCallback contract. Expected values come from SPEC.md.

import { Suspense, useLayoutEffect } from "react";
import { vi } from "vitest";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type Debounced = ((...args: unknown[]) => unknown) & { cancel(): void };
type UseDebouncedCallback = (fn: (...args: any[]) => void, wait: number) => Debounced;
const useDebouncedCallback = implementation<UseDebouncedCallback>("useDebouncedCallback");
const check = defineContract("debounced-callback");

const WAIT = 100;
const never = new Promise<never>(() => {});

interface HostProps {
  name: string;
  t: Trace;
  committed: Debounced[];
  suspend?: boolean;
}

// Passes a new inline fn on every render, as components usually do.
function Host({ name, t, committed, suspend }: HostProps) {
  const debounced = useDebouncedCallback((...args: unknown[]) => {
    t.record("calls", `${name}(${args.map(String).join(", ")}) at ${Date.now()} ms`);
  }, WAIT);
  useLayoutEffect(() => {
    committed.push(debounced);
  });
  if (suspend) throw never;
  return null;
}

const host = (props: HostProps) => () =>
  createElement(Suspense, { fallback: createElement("p", null, "loading") }, createElement(Host, props));

/** Runs a check body with fake timers starting at 0 ms. */
function withTimers(body: (t: Trace, committed: Debounced[]) => Promise<void>) {
  return async (t: Trace) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(0);
    try {
      await body(t, []);
    } finally {
      vi.useRealTimers();
    }
  };
}

const call = (t: Trace, committed: Debounced[], arg: string) =>
  t.act(`call the debounced function with "${arg}" at ${Date.now()} ms`, () => {
    committed.at(-1)!(arg);
  });
const advance = (t: Trace, ms: number) =>
  t.act(`advance timers by ${ms} ms`, () => {
    vi.advanceTimersByTime(ms);
  });

check(
  "DB-1.a",
  "a burst calls fn once, wait ms after the last call, with its arguments",
  withTimers(async (t, committed) => {
    const mounted = await t.mount("<Host fn={A}>", host({ name: "A", t, committed }));
    await call(t, committed, "a");
    await advance(t, 50);
    await call(t, committed, "b");
    await advance(t, 50);
    await call(t, committed, "c");
    await advance(t, 99);
    t.expect("calls by 199 ms", [], t.of("calls"));
    await advance(t, 1);
    t.expectProbe("calls", ["A(c) at 200 ms"]);
    await mounted.unmount();
  }),
);

check(
  "DB-1.b",
  "rerendering during a burst still gives one call",
  withTimers(async (t, committed) => {
    const mounted = await t.mount("<Host fn={A}>", host({ name: "A", t, committed }));
    for (const [i, arg] of ["a", "b", "c"].entries()) {
      if (i > 0) await advance(t, 50);
      await call(t, committed, arg);
      await mounted.rerender("a new inline fn, as after a state update", host({ name: "A", t, committed }));
    }
    await advance(t, 300);
    t.expectProbe("calls", ["A(c) at 200 ms"]);
    await mounted.unmount();
  }),
);

check(
  "DB-2.a",
  "calls more than wait apart each call fn",
  withTimers(async (t, committed) => {
    const mounted = await t.mount("<Host fn={A}>", host({ name: "A", t, committed }));
    await call(t, committed, "a");
    await advance(t, 150);
    await call(t, committed, "b");
    await advance(t, 150);
    t.expectProbe("calls", ["A(a) at 100 ms", "A(b) at 250 ms"]);
    await mounted.unmount();
  }),
);

check(
  "DB-3.a",
  "the pending call runs the latest committed fn",
  withTimers(async (t, committed) => {
    const mounted = await t.mount("<Host fn={A}>", host({ name: "A", t, committed }));
    await call(t, committed, "a");
    await advance(t, 50);
    await mounted.rerender("fn={B} (commits)", host({ name: "B", t, committed }));
    await advance(t, 100);
    t.expectProbe("calls", ["B(a) at 100 ms"]);
    await mounted.unmount();
  }),
);

check(
  "DB-3.b",
  "a render that suspends does not change which fn runs",
  withTimers(async (t, committed) => {
    const mounted = await t.mount("<Host fn={A}>", host({ name: "A", t, committed }));
    await call(t, committed, "a");
    await advance(t, 50);
    await mounted.rerender("fn={B}, and the render suspends (never commits)", host({ name: "B", t, committed, suspend: true }));
    await advance(t, 100);
    t.expectProbe("calls", ["A(a) at 100 ms"]);
    await mounted.unmount();
  }),
);

check(
  "DB-4.a",
  "cancel discards the pending call",
  withTimers(async (t, committed) => {
    const mounted = await t.mount("<Host fn={A}>", host({ name: "A", t, committed }));
    await call(t, committed, "a");
    await advance(t, 50);
    await t.act("cancel()", () => committed.at(-1)!.cancel());
    await advance(t, 200);
    await call(t, committed, "b");
    await advance(t, 100);
    t.expectProbe("calls", ["A(b) at 350 ms"]);
    await mounted.unmount();
  }),
);

check(
  "DB-5.a",
  "unmounting discards the pending call",
  withTimers(async (t, committed) => {
    const mounted = await t.mount("<Host fn={A}>", host({ name: "A", t, committed }));
    await call(t, committed, "a");
    await advance(t, 50);
    await mounted.unmount();
    await advance(t, 200);
    t.expectProbe("calls", []);
  }),
);
