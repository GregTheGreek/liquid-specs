// Checks for the mergeRefs contract. Each check ID starts with the rule it covers.
// Expected sequences come from SPEC.md, not from any implementation.

import { useLayoutEffect, type Ref, type RefCallback } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type MergeRefs = <T>(refs: ReadonlyArray<Ref<T> | null | undefined>) => RefCallback<T>;
const mergeRefs = implementation<MergeRefs>("mergeRefs");
const check = defineContract("merge-refs");

const NODE = "<div#target>";

type Entries = ReadonlyArray<Ref<Element> | null | undefined>;

// Calls mergeRefs during every render with a fresh list. onCommit receives the merged
// ref React committed, so a check can tell whether a rerender replaced it.
function Target({ entries, onCommit }: { entries: Entries; onCommit?: (ref: unknown) => void }) {
  const merged = mergeRefs([...entries]);
  useLayoutEffect(() => {
    onCommit?.(merged);
  });
  return createElement("div", { id: "target", ref: merged });
}

const render = (entries: Entries, onCommit?: (ref: unknown) => void) => () => createElement(Target, { entries, onCommit });

/**
 * Mounts, rerenders with the same entries and unmounts. Returns whether the rerender
 * committed a different merged ref. MR-7 applies only when it did; a memoized result
 * stays attached, which the SPEC allows.
 */
async function mountRerenderUnmount(t: Trace, description: string, entries: Entries): Promise<boolean> {
  const committed: unknown[] = [];
  const onCommit = (ref: unknown) => committed.push(ref);
  const mounted = await t.mount(`<div id="target" ref={mergeRefs([${description}])}>`, render(entries, onCommit));
  const beforeRerender = committed.at(-1);
  await mounted.rerender("same entries, so mergeRefs runs again", render(entries, onCommit));
  const replaced = committed.at(-1) !== beforeRerender;
  t.step(replaced ? "observed: the rerender committed a new merged ref" : "observed: the rerender committed the same merged ref (memoized)");
  await mounted.unmount();
  return replaced;
}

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

check("MR-7.a", "a rerender with the same entries: object ref and a callback returning nothing", async (t) => {
  const object = t.objectRef("object");
  const b = t.legacyCallback("B");
  const replaced = await mountRerenderUnmount(t, "object, B (returns nothing)", [object, b]);
  // A replaced merged ref adds one detach and one attach between mount and unmount.
  const extraObject = replaced ? ["object.current = null", `object.current = ${NODE}`] : [];
  const extraB = replaced ? ["B(null)", `B(${NODE})`] : [];
  const [o1, o2, o3, o4] = objectAfterMountAndUnmount("object");
  const [b1, b2, b3, b4] = legacyAfterMountAndUnmount("B");
  t.expectProbe("object", [o1, o2, o3, ...extraObject, o4]);
  t.expectProbe("B", [b1, b2, b3, ...extraB, b4]);
});

check("MR-7.b", "a rerender with the same entries: one callback returning a cleanup", async (t) => {
  const a = t.cleanupCallback("A");
  const replaced = await mountRerenderUnmount(t, "A (returns cleanup)", [a]);
  const extra = replaced ? ["A cleanup()", `A(${NODE})`] : [];
  const [a1, a2, a3, a4] = cleanupAfterMountAndUnmount("A");
  t.expectProbe("A", [a1, a2, a3, ...extra, a4]);
});
