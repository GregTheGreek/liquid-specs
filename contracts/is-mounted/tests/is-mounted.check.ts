// Checks for the isMounted contract. Expected values come from SPEC.md.

import { StrictMode, useLayoutEffect } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type UseIsMounted = () => boolean;
const useIsMounted = implementation<UseIsMounted>("useIsMounted");
const check = defineContract("is-mounted");

// Records each value this component commits under its name, skipping repeats.
function Host({ name, t }: { name: string; t: Trace; tick?: number }) {
  const mounted = useIsMounted();
  useLayoutEffect(() => {
    const text = `${name}: ${mounted}`;
    if (t.of(name).at(-1) !== text) t.record(name, text);
  });
  return createElement("span", null, String(mounted));
}

const one = (t: Trace, tick = 0) => () => createElement(Host, { name: "A", t, tick });
const first = (t: Trace, name: string) => t.of(name).slice(0, 1);

check(
  "IM-1.a",
  "the first render returns false",
  async (t) => {
    const mounted = await t.mount("<Host name=A>", one(t));
    t.expect("A's first committed value", ["A: false"], first(t, "A"));
    await mounted.unmount();
  },
);

check(
  "IM-1.b",
  "a component mounted later also starts false",
  async (t) => {
    const tree = (names: string[]) => () =>
      createElement("div", null, ...names.map((name) => createElement(Host, { key: name, name, t })));
    const mounted = await t.mount("<Host name=A>", tree(["A"]));
    await mounted.rerender("add <Host name=B> beside A", tree(["A", "B"]));
    t.expect("B's first committed value", ["B: false"], first(t, "B"));
    await mounted.unmount();
  },
);

check(
  "IM-1.c",
  "hydrating server markup starts false and does not mismatch",
  async (t) => {
    const container = document.createElement("div");
    container.innerHTML = "<span>false</span>";
    document.body.append(container);
    const errors: string[] = [];
    t.step("the server markup is <span>false</span>");
    let root!: Root;
    await t.act("hydrateRoot in <StrictMode>: <Host name=A>", () => {
      root = hydrateRoot(container, createElement(StrictMode, null, createElement(Host, { name: "A", t })), {
        onRecoverableError: (error) => errors.push(String((error as Error)?.message ?? error).split("\n")[0]),
      });
    });
    t.expect("A's first committed value", ["A: false"], first(t, "A"));
    t.expect("hydration errors", ["none"], errors.length ? errors : ["none"]);
    await t.act("unmount the root", () => root.unmount());
    container.remove();
  },
);

check(
  "IM-2.a",
  "the component rerenders with true after mounting",
  async (t) => {
    const mounted = await t.mount("<Host name=A>", one(t));
    t.expectProbe("A", ["A: false", "A: true"]);
    await mounted.unmount();
  },
);

check(
  "IM-3.a",
  "later renders stay true",
  async (t) => {
    const mounted = await t.mount("<Host name=A>", one(t));
    await mounted.rerender("<Host name=A tick=1>", one(t, 1));
    await mounted.rerender("<Host name=A tick=2>", one(t, 2));
    t.expect("A's last committed value", ["A: true"], t.of("A").slice(-1));
    t.expect("A's values after the first true", [], t.of("A").slice(t.of("A").indexOf("A: true") + 1));
    await mounted.unmount();
  },
);
