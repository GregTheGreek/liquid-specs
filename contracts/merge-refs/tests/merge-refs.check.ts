// Checks for the mergeRefs contract. Each check ID starts with the rule it covers.
// Expected sequences come from SPEC.md, not from any implementation.

import type { Ref, RefCallback } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type MergeRefs = <T>(refs: ReadonlyArray<Ref<T> | null | undefined>) => RefCallback<T>;
const mergeRefs = implementation<MergeRefs>("mergeRefs");
const check = defineContract("merge-refs");

const NODE = "<div#target>";

// Calls mergeRefs during render with a fresh list, so every render passes a new merged ref.
function Target({ entries }: { entries: ReadonlyArray<Ref<Element> | null | undefined> }) {
  return createElement("div", { id: "target", ref: mergeRefs([...entries]) });
}

const render = (entries: ReadonlyArray<Ref<Element> | null | undefined>) => () => createElement(Target, { entries });

/** Mounts <div ref={mergeRefs(entries)}> under Strict Mode, then unmounts it. */
async function mountAndUnmount(t: Trace, description: string, entries: ReadonlyArray<Ref<Element> | null | undefined>) {
  const mounted = await t.mount(`<div id="target" ref={mergeRefs([${description}])}>`, render(entries));
  await mounted.unmount();
}

// Under Strict Mode, mount attaches, detaches and attaches again; unmount detaches.
const objectAfterMountAndUnmount = (name: string) => [
  `${name}.current = ${NODE}`,
  `${name}.current = null`,
  `${name}.current = ${NODE}`,
  `${name}.current = null`,
];
const cleanupAfterMountAndUnmount = (name: string) => [`${name}(${NODE})`, `${name} cleanup()`, `${name}(${NODE})`, `${name} cleanup()`];
const legacyAfterMountAndUnmount = (name: string) => [`${name}(${NODE})`, `${name}(null)`, `${name}(${NODE})`, `${name}(null)`];

check("MR-1.a", "entries receive the element in list order", async (t) => {
  const object = t.objectRef("object");
  const b = t.legacyCallback("B");
  const c = t.legacyCallback("C");
  await mountAndUnmount(t, "object, B (returns nothing), C (returns nothing)", [object, b, c]);
  t.expect("the first three events", [`object.current = ${NODE}`, `B(${NODE})`, `C(${NODE})`], t.log().slice(0, 3));
  t.expectProbe("object", objectAfterMountAndUnmount("object"));
  t.expectProbe("B", legacyAfterMountAndUnmount("B"));
  t.expectProbe("C", legacyAfterMountAndUnmount("C"));
});

check("MR-2.a", "an object ref is cleared on detach", async (t) => {
  const object = t.objectRef("object");
  await mountAndUnmount(t, "object", [object]);
  t.expectProbe("object", objectAfterMountAndUnmount("object"));
});

check("MR-3.a", "a callback's returned cleanup runs once per attachment, without a null call", async (t) => {
  const a = t.cleanupCallback("A");
  await mountAndUnmount(t, "A (returns cleanup)", [a]);
  t.expectProbe("A", cleanupAfterMountAndUnmount("A"));
});

check("MR-4.a", "a callback that returns nothing receives null on detach", async (t) => {
  const b = t.legacyCallback("B");
  await mountAndUnmount(t, "B (returns nothing)", [b]);
  t.expectProbe("B", legacyAfterMountAndUnmount("B"));
});

check("MR-5.a", "an object ref and a callback returning nothing on one element", async (t) => {
  const object = t.objectRef("object");
  const b = t.legacyCallback("B");
  await mountAndUnmount(t, "object, B (returns nothing)", [object, b]);
  t.expectProbe("object", objectAfterMountAndUnmount("object"));
  t.expectProbe("B", legacyAfterMountAndUnmount("B"));
});

check("MR-5.b", "an object ref, a callback returning a cleanup and a callback returning nothing on one element", async (t) => {
  const object = t.objectRef("object");
  const a = t.cleanupCallback("A");
  const b = t.legacyCallback("B");
  await mountAndUnmount(t, "object, A (returns cleanup), B (returns nothing)", [object, a, b]);
  t.expectProbe("object", objectAfterMountAndUnmount("object"));
  t.expectProbe("A", cleanupAfterMountAndUnmount("A"));
  t.expectProbe("B", legacyAfterMountAndUnmount("B"));
});

check("MR-6.a", "null and undefined entries are ignored", async (t) => {
  const object = t.objectRef("object");
  const b = t.legacyCallback("B");
  await mountAndUnmount(t, "null, object, undefined, B (returns nothing)", [null, object, undefined, b]);
  t.expectProbe("object", objectAfterMountAndUnmount("object"));
  t.expectProbe("B", legacyAfterMountAndUnmount("B"));
});

check("MR-7.a", "a new merged ref each render: object ref and a callback returning nothing", async (t) => {
  const object = t.objectRef("object");
  const b = t.legacyCallback("B");
  const entries = [object, b];
  const mounted = await t.mount(`<div id="target" ref={mergeRefs([object, B (returns nothing)])}>`, render(entries));
  await mounted.rerender("same entries, so mergeRefs runs again and returns a new merged ref", render(entries));
  await mounted.unmount();
  t.expectProbe("object", [
    `object.current = ${NODE}`,
    "object.current = null",
    `object.current = ${NODE}`,
    "object.current = null",
    `object.current = ${NODE}`,
    "object.current = null",
  ]);
  t.expectProbe("B", [`B(${NODE})`, "B(null)", `B(${NODE})`, "B(null)", `B(${NODE})`, "B(null)"]);
});

check("MR-7.b", "a new merged ref each render: one callback returning a cleanup", async (t) => {
  const a = t.cleanupCallback("A");
  const entries = [a];
  const mounted = await t.mount(`<div id="target" ref={mergeRefs([A (returns cleanup)])}>`, render(entries));
  await mounted.rerender("same entries, so mergeRefs runs again and returns a new merged ref", render(entries));
  await mounted.unmount();
  t.expectProbe("A", [`A(${NODE})`, "A cleanup()", `A(${NODE})`, "A cleanup()", `A(${NODE})`, "A cleanup()"]);
});
