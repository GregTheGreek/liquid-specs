// Checks for the localStorageState contract. Expected values come from SPEC.md.

import { useLayoutEffect } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type Setter = (next: string | ((previous: string) => string)) => void;
type UseLocalStorage = (key: string, initialValue: string) => [string, Setter];
const useLocalStorage = implementation<UseLocalStorage>("useLocalStorage");
const check = defineContract("local-storage-state");

const A = "wallet-name:mainnet";
const B = "wallet-name:devnet";
const INITIAL = "none";

// Records each committed value, skipping repeats, and keeps the latest committed setter.
function Host({ storageKey, t, setters }: { storageKey: string; t: Trace; setters: Setter[] }) {
  const [value, setValue] = useLocalStorage(storageKey, INITIAL);
  useLayoutEffect(() => {
    if (t.of("value").at(-1) !== `value: ${value}`) t.record("value", `value: ${value}`);
    setters.push(setValue);
  });
  return null;
}

const host = (t: Trace, setters: Setter[], storageKey: string) => () => createElement(Host, { storageKey, t, setters });

/** Runs a check body with localStorage cleared before and after. */
function withStorage(body: (t: Trace, setters: Setter[]) => Promise<void>) {
  return async (t: Trace) => {
    localStorage.clear();
    try {
      await body(t, []);
    } finally {
      localStorage.clear();
    }
  };
}

const store = (t: Trace, key: string, value: string) => {
  localStorage.setItem(key, JSON.stringify(value));
  t.step(`${key} holds ${JSON.stringify(value)} before mount`);
};
const holds = (key: string) => {
  const raw = localStorage.getItem(key);
  return raw === null ? `${key} holds nothing` : `${key} holds ${raw}`;
};
const last = (t: Trace) => t.of("value").slice(-1);

check(
  "LS-1.a",
  "a stored value is read on mount",
  withStorage(async (t, setters) => {
    store(t, A, "phantom");
    const mounted = await t.mount(`<Host key="${A}">`, host(t, setters, A));
    t.expect("last committed value", ["value: phantom"], last(t));
    await mounted.unmount();
  }),
);

check(
  "LS-1.b",
  "an empty key reads the initial value",
  withStorage(async (t, setters) => {
    const mounted = await t.mount(`<Host key="${A}" initialValue="${INITIAL}">`, host(t, setters, A));
    t.expect("last committed value", [`value: ${INITIAL}`], last(t));
    await mounted.unmount();
  }),
);

check(
  "LS-2.a",
  "setting a value rerenders and stores it",
  withStorage(async (t, setters) => {
    store(t, A, "phantom");
    const mounted = await t.mount(`<Host key="${A}">`, host(t, setters, A));
    await t.act(`set "solflare"`, () => setters.at(-1)!("solflare"));
    t.expect("last committed value", ["value: solflare"], last(t));
    t.expect("storage", [`${A} holds "solflare"`], [holds(A)]);
    await mounted.unmount();
  }),
);

check(
  "LS-3.a",
  "two updaters in one event both apply",
  withStorage(async (t, setters) => {
    store(t, A, "phantom");
    const mounted = await t.mount(`<Host key="${A}">`, host(t, setters, A));
    await t.act(`call the setter twice with (previous) => previous + "!"`, () => {
      const set = setters.at(-1)!;
      set((previous) => previous + "!");
      set((previous) => previous + "!");
    });
    t.expect("last committed value", ["value: phantom!!"], last(t));
    t.expect("storage", [`${A} holds "phantom!!"`], [holds(A)]);
    await mounted.unmount();
  }),
);

check(
  "LS-4.a",
  "a new key reads its own stored value and leaves both keys unchanged",
  withStorage(async (t, setters) => {
    store(t, A, "phantom");
    store(t, B, "solflare");
    const mounted = await t.mount(`<Host key="${A}">`, host(t, setters, A));
    await mounted.rerender(`key="${B}"`, host(t, setters, B));
    t.expect("last committed value after the key change", ["value: solflare"], last(t));
    t.expect("storage after the key change", [`${A} holds "phantom"`, `${B} holds "solflare"`], [holds(A), holds(B)]);
    await mounted.unmount();
  }),
);

check(
  "LS-4.b",
  "a new empty key reads the initial value and does not receive the old value",
  withStorage(async (t, setters) => {
    store(t, A, "phantom");
    const mounted = await t.mount(`<Host key="${A}">`, host(t, setters, A));
    await mounted.rerender(`key="${B}"`, host(t, setters, B));
    t.expect("last committed value after the key change", [`value: ${INITIAL}`], last(t));
    // SPEC leaves open whether the initial value is written, so either state of B is correct.
    const b = holds(B);
    const allowed = b === `${B} holds nothing` || b === `${B} holds "${INITIAL}"`;
    t.expect(
      "storage after the key change",
      [`${A} holds "phantom"`, `${B} holds nothing or "${INITIAL}"`],
      [holds(A), allowed ? `${B} holds nothing or "${INITIAL}"` : b],
    );
    await mounted.unmount();
  }),
);
