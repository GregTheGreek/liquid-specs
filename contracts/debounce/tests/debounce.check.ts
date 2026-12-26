// Checks for the debounce contract. Expected values come from SPEC.md.
// They use no DOM API. The tracking record's environment.dom picks where they run:
// "none" runs them in Node with no DOM, anything else in happy-dom.

import { vi } from "vitest";

// Fake timers go in before the implementation module loads, because some libraries
// (underscore) save `Date.now` at import time. They stay installed for the whole file;
// each check resets the clock to 0 ms and drops leftover timers.
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
});
import { defineContract, implementation, type Trace } from "../../../harness/plain.ts";

type Debounced = ((...args: unknown[]) => unknown) & { cancel(): void };
type Debounce = (fn: (...args: any[]) => void, wait: number) => Debounced;
const debounce = implementation<Debounce>("debounce");
const check = defineContract("debounce");

const WAIT = 100;

/** Names a receiver in the log: one of the check's objects, `undefined` or `globalThis`. */
function receiver(value: unknown, named: Record<string, object>): string {
  for (const [name, object] of Object.entries(named)) if (value === object) return name;
  if (value === undefined) return "undefined";
  if (value === globalThis) return "globalThis";
  return typeof value;
}

const describeArg = (value: unknown) =>
  typeof value === "string"
    ? JSON.stringify(value)
    : typeof value === "function"
      ? `function ${value.name || "(anonymous)"}`
      : typeof value === "object" && value !== null
        ? "{object}"
        : String(value);

/** A recording fn: each call is logged as `name(args) at <time> ms`. */
function recorder(t: Trace, name: string) {
  return (...args: unknown[]) => {
    t.record("calls", `${name}(${args.map(describeArg).join(", ")}) at ${Date.now()} ms`);
  };
}

/** Runs a check body on the fake clock, starting at 0 ms with no timers pending. */
function withTimers(body: (t: Trace) => Promise<void>) {
  return async (t: Trace) => {
    vi.clearAllTimers();
    vi.setSystemTime(0);
    await body(t);
  };
}

/**
 * The SPEC leaves the return value open. Some libraries return a promise, which may
 * reject when cancel() discards its call; the checks never wait on it or let it go unhandled.
 */
function ignore(result: unknown): void {
  if (result && typeof (result as Promise<unknown>).then === "function") (result as Promise<unknown>).then(undefined, () => {});
}

const call = (t: Trace, name: string, debounced: Debounced, ...args: unknown[]) =>
  t.act(`call ${name}(${args.map(describeArg).join(", ")}) at ${Date.now()} ms`, () => {
    ignore(debounced(...args));
  });
const advance = (t: Trace, ms: number) =>
  t.act(`advance timers by ${ms} ms`, () => {
    vi.advanceTimersByTime(ms);
  });
const cancel = (t: Trace, name: string, debounced: Debounced) =>
  t.act(`call ${name}.cancel() at ${Date.now()} ms`, () => {
    debounced.cancel();
  });

check(
  "DE-1.a",
  "a burst calls fn once, wait ms after the last call, with its arguments",
  withTimers(async (t) => {
    const a = debounce(recorder(t, "fn"), WAIT);
    await call(t, "a", a, "a");
    await advance(t, 50);
    await call(t, "a", a, "b");
    await advance(t, 50);
    await call(t, "a", a, "c");
    await advance(t, 99);
    t.expect("calls by 199 ms", [], t.of("calls"));
    await advance(t, 1);
    await advance(t, 500);
    t.expectProbe("calls", ['fn("c") at 200 ms']);
  }),
);

check(
  "DE-1.b",
  "a burst longer than wait still gives one call",
  withTimers(async (t) => {
    const a = debounce(recorder(t, "fn"), WAIT);
    for (const arg of ["a", "b", "c"]) {
      await call(t, "a", a, arg);
      await advance(t, 90);
    }
    await call(t, "a", a, "d");
    await advance(t, 99);
    t.expect("calls by 369 ms", [], t.of("calls"));
    await advance(t, 501);
    t.expectProbe("calls", ['fn("d") at 370 ms']);
  }),
);

check(
  "DE-1.c",
  "fn receives exactly the last call's arguments",
  withTimers(async (t) => {
    const a = debounce(recorder(t, "fn"), WAIT);
    await call(t, "a", a, "x", 1, { id: 1 });
    await advance(t, 600);
    t.expectProbe("calls", ['fn("x", 1, {object}) at 100 ms']);
  }),
);

check(
  "DE-2.a",
  "calls more than wait apart call fn once each",
  withTimers(async (t) => {
    const a = debounce(recorder(t, "fn"), WAIT);
    await call(t, "a", a, "a");
    await advance(t, 150);
    await call(t, "a", a, "b");
    await advance(t, 600);
    t.expectProbe("calls", ['fn("a") at 100 ms', 'fn("b") at 250 ms']);
  }),
);

check(
  "DE-3.a",
  "a debounced method is called with its object as this",
  withTimers(async (t) => {
    const view = { width: 0, onResize: undefined as unknown as Debounced };
    view.onResize = debounce(function (this: unknown, width: number) {
      t.record("calls", `fn(${width}) with this = ${receiver(this, { view })} at ${Date.now()} ms`);
    }, WAIT);
    await t.act("call view.onResize(640) at 0 ms", () => {
      ignore(view.onResize(640));
    });
    await advance(t, 600);
    t.expectProbe("calls", ["fn(640) with this = view at 100 ms"]);
  }),
);

check(
  "DE-3.b",
  "fn is called with the this of the last call in the burst",
  withTimers(async (t) => {
    const first = {} as { m?: Debounced };
    const second = {} as { m?: Debounced };
    first.m = second.m = debounce(function (this: unknown, arg: string) {
      t.record("calls", `fn("${arg}") with this = ${receiver(this, { first, second })} at ${Date.now()} ms`);
    }, WAIT);
    await t.act('call first.m("a") at 0 ms', () => {
      ignore(first.m!("a"));
    });
    await advance(t, 50);
    await t.act('call second.m("b") at 50 ms', () => {
      ignore(second.m!("b"));
    });
    await advance(t, 600);
    t.expectProbe("calls", ['fn("b") with this = second at 150 ms']);
  }),
);

check(
  "DE-4.a",
  "cancel() discards a pending call, and a later call starts a new burst",
  withTimers(async (t) => {
    const a = debounce(recorder(t, "fn"), WAIT);
    await call(t, "a", a, "a");
    await advance(t, 50);
    await cancel(t, "a", a);
    await advance(t, 200);
    t.expect("calls by 250 ms", [], t.of("calls"));
    await call(t, "a", a, "b");
    await advance(t, 600);
    t.expectProbe("calls", ['fn("b") at 350 ms']);
  }),
);

check(
  "DE-4.b",
  "cancel() with nothing pending does nothing",
  withTimers(async (t) => {
    const a = debounce(recorder(t, "fn"), WAIT);
    await cancel(t, "a", a);
    await call(t, "a", a, "a");
    await advance(t, 150);
    await cancel(t, "a", a);
    await call(t, "a", a, "b");
    await advance(t, 600);
    t.expectProbe("calls", ['fn("a") at 100 ms', 'fn("b") at 250 ms']);
  }),
);

check(
  "DE-5.a",
  "two debounced functions keep separate bursts",
  withTimers(async (t) => {
    const a = debounce(recorder(t, "A"), WAIT);
    const b = debounce(recorder(t, "B"), WAIT);
    await call(t, "a", a, "a");
    await advance(t, 50);
    await call(t, "b", b, "b");
    await advance(t, 600);
    t.expectProbe("calls", ['A("a") at 100 ms', 'B("b") at 150 ms']);
  }),
);

check(
  "DE-5.b",
  "two debounced functions over the same fn: cancelling one leaves the other",
  withTimers(async (t) => {
    const fn = recorder(t, "fn");
    const a = debounce(fn, WAIT);
    const b = debounce(fn, WAIT);
    await call(t, "a", a, "a");
    await advance(t, 50);
    await call(t, "b", b, "b");
    await advance(t, 10);
    await cancel(t, "a", a);
    await advance(t, 600);
    t.expectProbe("calls", ['fn("b") at 150 ms']);
  }),
);
