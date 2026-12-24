// Checks for the latestCallback contract. Expected values come from SPEC.md.

import { Suspense, useEffect, useLayoutEffect } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type Fn = (...args: any[]) => any;
type UseLatestCallback = (fn: Fn) => Fn;
const useLatestCallback = implementation<UseLatestCallback>("useLatestCallback");
const check = defineContract("latest-callback");

const never = new Promise<never>(() => {});

interface HostProps {
  fn: Fn;
  committed: Fn[];
  suspend?: boolean;
  callInEffect?: string;
}

// Records the returned function after every commit, optionally calls it from useEffect,
// and can suspend so that its render never commits.
function Host({ fn, committed, suspend, callInEffect }: HostProps) {
  const latest = useLatestCallback(fn);
  useLayoutEffect(() => {
    committed.push(latest);
  });
  useEffect(() => {
    if (callInEffect) latest(callInEffect);
  });
  if (suspend) throw never;
  return null;
}

const host = (props: HostProps) => () =>
  createElement(Suspense, { fallback: createElement("p", null, "loading") }, createElement(Host, props));

// A callback that records each call and returns a value naming itself.
const named = (t: Trace, name: string): Fn => (...args) => {
  t.record("calls", `${name}(${args.map(String).join(", ")})`);
  return `${name}:${args.map(String).join(",")}`;
};

check("LC-1.a", "the identity stays the same across committed renders", async (t) => {
  const committed: Fn[] = [];
  const mounted = await t.mount("<Host fn={A}>", host({ fn: named(t, "A"), committed }));
  await mounted.rerender("fn={B}", host({ fn: named(t, "B"), committed }));
  await mounted.rerender("fn={C}", host({ fn: named(t, "C"), committed }));
  t.expect("distinct functions committed", ["1"], [String(new Set(committed).size)]);
  await mounted.unmount();
});

check("LC-2.a", "a call after a commit runs that render's fn", async (t) => {
  const committed: Fn[] = [];
  const mounted = await t.mount("<Host fn={A}>", host({ fn: named(t, "A"), committed }));
  await mounted.rerender("fn={B}", host({ fn: named(t, "B"), committed }));
  await t.act("call the returned function with 1", () => committed.at(-1)!(1));
  t.expectProbe("calls", ["B(1)"]);
  await mounted.unmount();
});

check("LC-2.b", "a call from the same commit's useEffect runs that render's fn", async (t) => {
  const committed: Fn[] = [];
  const mounted = await t.mount("<Host fn={A}>", host({ fn: named(t, "A"), committed }));
  await mounted.rerender(`fn={B} callInEffect="effect"`, host({ fn: named(t, "B"), committed, callInEffect: "effect" }));
  t.expectProbe("calls", ["B(effect)"]);
  await mounted.unmount();
});

check("LC-3.a", "arguments and the return value pass through", async (t) => {
  const committed: Fn[] = [];
  const mounted = await t.mount("<Host fn={A}>", host({ fn: named(t, "A"), committed }));
  const returned = await t.act(`call the returned function with "x", 2`, () => committed.at(-1)!("x", 2));
  t.expectProbe("calls", ["A(x, 2)"]);
  t.expect("return value", ["A:x,2"], [String(returned)]);
  await mounted.unmount();
});

check("LC-4.a", "a render that suspends does not change which fn runs", async (t) => {
  const committed: Fn[] = [];
  const mounted = await t.mount("<Host fn={A}>", host({ fn: named(t, "A"), committed }));
  const latest = committed.at(-1)!;
  await mounted.rerender("fn={B}, and the render suspends (never commits)", host({ fn: named(t, "B"), committed, suspend: true }));
  await t.act("call the returned function with 1", () => latest(1));
  await mounted.rerender("fn={B}, no suspension (commits)", host({ fn: named(t, "B"), committed }));
  await t.act("call the returned function with 2", () => latest(2));
  t.expectProbe("calls", ["A(1)", "B(2)"]);
  await mounted.unmount();
});
