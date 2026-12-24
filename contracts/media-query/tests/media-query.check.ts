// Checks for the mediaQuery contract. Expected values come from SPEC.md.

import { useLayoutEffect } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type UseMediaQuery = (query: string) => boolean;
const useMediaQuery = implementation<UseMediaQuery>("useMediaQuery");
const check = defineContract("media-query");

type Listener = (event: { matches: boolean; media: string }) => void;

/** A fake window.matchMedia: the check sets matches per query and counts listeners. */
function fakeMatchMedia() {
  const matches = new Map<string, boolean>();
  const listeners = new Map<string, Set<Listener>>();
  const of = (query: string) => listeners.get(query) ?? listeners.set(query, new Set()).get(query)!;
  const matchMedia = (query: string) => ({
    media: query,
    get matches() {
      return matches.get(query) ?? false;
    },
    onchange: null,
    addEventListener: (type: string, listener: Listener) => type === "change" && of(query).add(listener),
    removeEventListener: (type: string, listener: Listener) => type === "change" && of(query).delete(listener),
    addListener: (listener: Listener) => of(query).add(listener),
    removeListener: (listener: Listener) => of(query).delete(listener),
    dispatchEvent: () => true,
  });
  return {
    install() {
      const original = window.matchMedia;
      Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: matchMedia });
      return () => Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: original });
    },
    set(query: string, value: boolean) {
      matches.set(query, value);
      for (const listener of [...of(query)]) listener({ matches: value, media: query });
    },
    listeners: (query: string) => of(query).size,
    total: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
  };
}

const Q1 = "(min-width: 768px)";
const Q2 = "(prefers-color-scheme: dark)";

// Records the value each commit renders, under the component's name, skipping repeats.
function Consumer({ name, query, t }: { name: string; query: string; t: Trace }) {
  const value = useMediaQuery(query);
  useLayoutEffect(() => {
    const seen = t.of(name);
    if (seen.at(-1) !== `${name}: ${value}`) t.record(name, `${name}: ${value}`);
  });
  return null;
}

const tree = (t: Trace, consumers: Array<{ name: string; query: string }>) => () =>
  createElement("div", null, ...consumers.map((c) => createElement(Consumer, { key: c.name, t, ...c })));

/** Runs a check body with the fake matchMedia installed. */
function withMedia(body: (t: Trace, media: ReturnType<typeof fakeMatchMedia>) => Promise<void>) {
  return async (t: Trace) => {
    const media = fakeMatchMedia();
    const restore = media.install();
    try {
      await body(t, media);
    } finally {
      restore();
    }
  };
}

const change = (t: Trace, media: ReturnType<typeof fakeMatchMedia>, query: string, value: boolean) =>
  t.act(`${query} changes to ${value ? "matching" : "not matching"}`, () => media.set(query, value));

check(
  "MQ-1.a",
  "a query that matches before mount reads true",
  withMedia(async (t, media) => {
    media.set(Q1, true);
    t.step(`${Q1} matches before mount`);
    const mounted = await t.mount(`<Consumer query="${Q1}">`, tree(t, [{ name: "A", query: Q1 }]));
    t.expect("A's last committed value", ["A: true"], t.of("A").slice(-1));
    await mounted.unmount();
  }),
);

check(
  "MQ-1.b",
  "a query that does not match before mount reads false",
  withMedia(async (t) => {
    const mounted = await t.mount(`<Consumer query="${Q1}">`, tree(t, [{ name: "A", query: Q1 }]));
    t.expect("A's last committed value", ["A: false"], t.of("A").slice(-1));
    await mounted.unmount();
  }),
);

check(
  "MQ-2.a",
  "the component rerenders when the match changes",
  withMedia(async (t, media) => {
    const mounted = await t.mount(`<Consumer query="${Q1}">`, tree(t, [{ name: "A", query: Q1 }]));
    await change(t, media, Q1, true);
    await change(t, media, Q1, false);
    t.expectProbe("A", ["A: false", "A: true", "A: false"]);
    await mounted.unmount();
  }),
);

check(
  "MQ-3.a",
  "unmounting one consumer does not stop another",
  withMedia(async (t, media) => {
    const both = [
      { name: "A", query: Q1 },
      { name: "B", query: Q1 },
    ];
    const mounted = await t.mount(`<Consumer name="A" query="${Q1}"> and <Consumer name="B" query="${Q1}">`, tree(t, both));
    await change(t, media, Q1, true);
    await mounted.rerender("remove A", tree(t, [both[1]]));
    await change(t, media, Q1, false);
    t.expectProbe("A", ["A: false", "A: true"]);
    t.expectProbe("B", ["B: false", "B: true", "B: false"]);
    await mounted.rerender("remove B", tree(t, []));
    t.expect("listeners left after both unmounted", ["0"], [String(media.total())]);
    await mounted.unmount();
  }),
);

check(
  "MQ-4.a",
  "no listener remains after unmount",
  withMedia(async (t, media) => {
    const mounted = await t.mount(`<Consumer query="${Q1}">`, tree(t, [{ name: "A", query: Q1 }]));
    await mounted.unmount();
    t.expect("listeners left after unmount", ["0"], [String(media.total())]);
  }),
);

check(
  "MQ-5.a",
  "a new query string replaces the old one",
  withMedia(async (t, media) => {
    const mounted = await t.mount(`<Consumer query="${Q1}">`, tree(t, [{ name: "A", query: Q1 }]));
    await mounted.rerender(`query="${Q2}"`, tree(t, [{ name: "A", query: Q2 }]));
    await change(t, media, Q1, true);
    t.expect(`listeners on ${Q1} after switching`, ["0"], [String(media.listeners(Q1))]);
    await change(t, media, Q2, true);
    t.expectProbe("A", ["A: false", "A: true"]);
    await mounted.unmount();
  }),
);

check(
  "MQ-5.b",
  "switching to a query that already matches reads true without a change event",
  withMedia(async (t, media) => {
    media.set(Q2, true);
    t.step(`${Q2} matches before mount; ${Q1} does not`);
    const mounted = await t.mount(`<Consumer query="${Q1}">`, tree(t, [{ name: "A", query: Q1 }]));
    await mounted.rerender(`query="${Q2}"`, tree(t, [{ name: "A", query: Q2 }]));
    t.expect("A's last committed value after switching", ["A: true"], t.of("A").slice(-1));
    await change(t, media, Q2, false);
    t.expect("A's last committed value after the new query stops matching", ["A: false"], t.of("A").slice(-1));
    await mounted.unmount();
  }),
);
