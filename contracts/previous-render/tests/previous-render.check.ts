// Checks for the previousRender contract. Expected values come from SPEC.md.

import { Suspense, useLayoutEffect } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type UsePrevious = (value: string) => string | undefined;
const usePrevious = implementation<UsePrevious>("usePrevious");
const check = defineContract("previous-render");

const never = new Promise<never>(() => {});

interface HostProps {
  value: string;
  step: string;
  t: Trace;
  suspend?: boolean;
}

// Records what each commit returned, labelled by the step that rendered it, skipping repeats.
function Host({ value, step, t, suspend }: HostProps) {
  const previous = usePrevious(value);
  useLayoutEffect(() => {
    const text = `${step} (value ${value}): previous ${String(previous)}`;
    if (t.of("commits").at(-1) !== text) t.record("commits", text);
  });
  if (suspend) throw never;
  return null;
}

const host = (props: HostProps) => () =>
  createElement(Suspense, { fallback: createElement("p", null, "loading") }, createElement(Host, props));

// The first commit's value is left open, so expectations skip it.
const afterFirst = (t: Trace) => t.of("commits").filter((line) => !line.startsWith("render 1 "));

check("PR-1.a", "a changed value returns the previous committed value", async (t) => {
  const mounted = await t.mount(`<Host value="mainnet">`, host({ value: "mainnet", step: "render 1", t }));
  await mounted.rerender(`value="base"`, host({ value: "base", step: "render 2", t }));
  await mounted.rerender(`value="arbitrum"`, host({ value: "arbitrum", step: "render 3", t }));
  t.expect("commits after the first", ["render 2 (value base): previous mainnet", "render 3 (value arbitrum): previous base"], afterFirst(t));
  await mounted.unmount();
});

check("PR-2.a", "an unchanged value returns itself", async (t) => {
  const mounted = await t.mount(`<Host value="mainnet">`, host({ value: "mainnet", step: "render 1", t }));
  await mounted.rerender(`value="base"`, host({ value: "base", step: "render 2", t }));
  await mounted.rerender(`value="base", another prop changed`, host({ value: "base", step: "render 3", t }));
  t.expect("commits after the first", ["render 2 (value base): previous mainnet", "render 3 (value base): previous base"], afterFirst(t));
  await mounted.unmount();
});

check("PR-3.a", "a render that suspends does not count", async (t) => {
  const mounted = await t.mount(`<Host value="mainnet">`, host({ value: "mainnet", step: "render 1", t }));
  await mounted.rerender(`value="base"`, host({ value: "base", step: "render 2", t }));
  await mounted.rerender(`value="arbitrum", and the render suspends`, host({ value: "arbitrum", step: "render 3", t, suspend: true }));
  await mounted.rerender(`value="base", no longer suspending`, host({ value: "base", step: "render 4", t }));
  t.expect("the last commit", ["render 4 (value base): previous base"], t.of("commits").slice(-1));
  await mounted.unmount();
});
