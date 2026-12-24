// Team Legacy's own test: every merged ref logs one attach and one detach.
import { act, createElement, type Ref } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { mergeRefs } from "../src/mergeRefs.ts";
import { setRefLogSink, type RefLogEntry } from "../src/refLog.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let entries: string[] = [];
setRefLogSink((e: RefLogEntry) => entries.push(`${e.label} ${e.event} ${e.refs}`));
afterEach(() => {
  entries = [];
});

async function mountAndUnmount(refs: Array<Ref<HTMLDivElement> | null>, label: string) {
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement("div", { ref: mergeRefs(refs, label) })));
  await act(async () => root.unmount());
}

test("logs attach and detach for refs that expect null", async () => {
  await mountAndUnmount([{ current: null }, () => {}], "card");
  expect(entries).toEqual(["card attach 2", "card detach 2"]);
});

test("logs attach and detach for a ref that returns a cleanup", async () => {
  await mountAndUnmount([() => () => {}], "measure");
  expect(entries).toEqual(["measure attach 1", "measure detach 1"]);
});
