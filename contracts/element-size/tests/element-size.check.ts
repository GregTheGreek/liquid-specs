// Checks for the elementSize contract. Expected values come from SPEC.md.

import { useLayoutEffect, type Ref } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type Size = { width: number | undefined; height: number | undefined };
type UseElementSize = () => [Ref<Element>, Size];
const useElementSize = implementation<UseElementSize>("useElementSize");
const check = defineContract("element-size");

/** A fake ResizeObserver: the check reports sizes; it counts what each observer watches. */
function fakeResizeObserver() {
  const observers = new Set<{ callback: ResizeObserverCallback; targets: Set<Element>; self: ResizeObserver }>();
  class FakeResizeObserver {
    #record;
    constructor(callback: ResizeObserverCallback) {
      this.#record = { callback, targets: new Set<Element>(), self: this as unknown as ResizeObserver };
      observers.add(this.#record);
    }
    observe(target: Element) {
      this.#record.targets.add(target);
    }
    unobserve(target: Element) {
      this.#record.targets.delete(target);
    }
    disconnect() {
      this.#record.targets.clear();
    }
  }
  return {
    install() {
      const original = globalThis.ResizeObserver;
      Object.defineProperty(globalThis, "ResizeObserver", { configurable: true, writable: true, value: FakeResizeObserver });
      return () => Object.defineProperty(globalThis, "ResizeObserver", { configurable: true, writable: true, value: original });
    },
    report(target: Element, width: number, height: number) {
      const rect = { x: 0, y: 0, left: 0, top: 0, width, height, right: width, bottom: height };
      target.getBoundingClientRect = () => ({ ...rect, toJSON: () => rect }) as DOMRect;
      const box = [{ inlineSize: width, blockSize: height }];
      const entry = { target, contentRect: rect, contentBoxSize: box, borderBoxSize: box, devicePixelContentBoxSize: box };
      for (const o of [...observers]) {
        if (o.targets.has(target)) o.callback([entry as unknown as ResizeObserverEntry], o.self);
      }
    },
    observed: () => [...observers].flatMap((o) => [...o.targets]).map((el) => `#${el.id}`).sort(),
  };
}

const show = (n: number | undefined) => (n === undefined ? "?" : String(n));

// Renders one div, keyed by id so a new id mounts a new element, and records each committed size.
function Host({ id, t }: { id: string; t: Trace }) {
  const [ref, size] = useElementSize();
  useLayoutEffect(() => {
    const text = `${show(size.width)}×${show(size.height)}`;
    if (t.of("size").at(-1) !== text) t.record("size", text);
  });
  return createElement("div", { id, key: id, ref });
}

const host = (t: Trace, id: string) => () => createElement(Host, { id, t });

function withObserver(body: (t: Trace, ro: ReturnType<typeof fakeResizeObserver>) => Promise<void>) {
  return async (t: Trace) => {
    const ro = fakeResizeObserver();
    const restore = ro.install();
    try {
      await body(t, ro);
    } finally {
      restore();
    }
  };
}

const report = (t: Trace, ro: ReturnType<typeof fakeResizeObserver>, id: string, w: number, h: number) =>
  t.act(`the browser reports #${id} at ${w}×${h}`, () => {
    const el = document.getElementById(id) ?? detached.get(id);
    if (!el) throw new Error(`#${id} is not in the document`);
    ro.report(el, w, h);
  });

// Elements removed from the document, so a check can still report a size for them.
const detached = new Map<string, Element>();
const keep = (id: string) => {
  const el = document.getElementById(id);
  if (el) detached.set(id, el);
};

check(
  "ES-1.a",
  "the reported size is returned",
  withObserver(async (t, ro) => {
    const mounted = await t.mount(`<Host id="a">`, host(t, "a"));
    await report(t, ro, "a", 120, 40);
    t.expect("last committed size", ["120×40"], t.of("size").slice(-1));
    await mounted.unmount();
  }),
);

check(
  "ES-2.a",
  "a later size replaces the earlier one",
  withObserver(async (t, ro) => {
    const mounted = await t.mount(`<Host id="a">`, host(t, "a"));
    await report(t, ro, "a", 120, 40);
    await report(t, ro, "a", 360, 80);
    t.expect("last committed size", ["360×80"], t.of("size").slice(-1));
    await mounted.unmount();
  }),
);

check(
  "ES-3.a",
  "the size follows the ref to a new element",
  withObserver(async (t, ro) => {
    const mounted = await t.mount(`<Host id="a">`, host(t, "a"));
    await report(t, ro, "a", 120, 40);
    keep("a");
    await mounted.rerender(`<Host id="b">, a new element`, host(t, "b"));
    await report(t, ro, "b", 300, 50);
    t.expect("last committed size after the move", ["300×50"], t.of("size").slice(-1));
    await report(t, ro, "a", 999, 999);
    t.expect("last committed size after the old element resizes", ["300×50"], t.of("size").slice(-1));
    await mounted.unmount();
  }),
);

check(
  "ES-4.a",
  "nothing stays observed after unmount",
  withObserver(async (t, ro) => {
    const mounted = await t.mount(`<Host id="a">`, host(t, "a"));
    await report(t, ro, "a", 120, 40);
    await mounted.unmount();
    t.expect("elements still observed", ["none"], [ro.observed().join(", ") || "none"]);
  }),
);
