// Checks for the asyncResult contract. Expected values come from SPEC.md.

import { useLayoutEffect } from "react";
import { createElement, defineContract, implementation, type Trace } from "../../../harness/index.ts";

type Result = { status: "pending" } | { status: "success"; value: unknown } | { status: "error"; error: unknown };
type UseAsyncResult = (load: () => Promise<unknown>, deps: readonly unknown[]) => Result;
const useAsyncResult = implementation<UseAsyncResult>("useAsyncResult");
const check = defineContract("async-result");

/** A fake loader: every call returns a promise the check settles by the token it was made for. */
function fakeLoader() {
  const pending: Array<{ token: string; resolve: (v: string) => void; reject: (e: Error) => void }> = [];
  const calls: string[] = [];
  return {
    request(token: string) {
      calls.push(token);
      return new Promise<string>((resolve, reject) => pending.push({ token, resolve, reject }));
    },
    settle(token: string, outcome: { value: string } | { error: string }) {
      for (const p of pending.filter((p) => p.token === token)) {
        pending.splice(pending.indexOf(p), 1);
        if ("value" in outcome) p.resolve(outcome.value);
        else p.reject(new Error(outcome.error));
      }
    },
    calls: (token: string) => calls.filter((c) => c === token).length,
  };
}

type Loader = ReturnType<typeof fakeLoader>;

const show = (r: Result) =>
  r.status === "success"
    ? `success ${String(r.value)}`
    : r.status === "error"
      ? `error ${r.error instanceof Error ? r.error.message : String(r.error)}`
      : r.status;

// Passes a new inline load on every render, as components usually do.
function Host({ token, note, t, loader }: { token: string; note: string; t: Trace; loader: Loader }) {
  const result = useAsyncResult(() => loader.request(token), [token]);
  useLayoutEffect(() => {
    const text = `${token}: ${show(result)}`;
    if (t.of("result").at(-1) !== text) t.record("result", text);
  });
  void note;
  return null;
}

const describe = (token: string, note = "") => `<Host token=${token}${note ? ` note=${note}` : ""}>`;

function withLoader(body: (t: Trace, loader: Loader, host: (token: string, note?: string) => () => ReturnType<typeof createElement>) => Promise<void>) {
  return async (t: Trace) => {
    const loader = fakeLoader();
    await body(t, loader, (token, note = "") => () => createElement(Host, { token, note, t, loader }));
  };
}

const resolve = (t: Trace, loader: Loader, token: string, value: string) =>
  t.act(`the ${token} request resolves with ${value}`, async () => {
    loader.settle(token, { value });
    await new Promise((r) => setTimeout(r, 0));
  });

const reject = (t: Trace, loader: Loader, token: string) =>
  t.act(`the ${token} request rejects with "offline"`, async () => {
    loader.settle(token, { error: "offline" });
    await new Promise((r) => setTimeout(r, 0));
  });

const last = (t: Trace) => t.of("result").slice(-1);

check(
  "AR-1.a",
  "pending until the request resolves, then its value",
  withLoader(async (t, loader, host) => {
    const mounted = await t.mount(describe("ETH"), host("ETH"));
    t.expect("last committed result before the response", ["ETH: pending"], last(t));
    await resolve(t, loader, "ETH", "3200");
    t.expect("last committed result", ["ETH: success 3200"], last(t));
    await mounted.unmount();
  }),
);

check(
  "AR-1.b",
  "pending until the request rejects, then its error",
  withLoader(async (t, loader, host) => {
    const mounted = await t.mount(describe("ETH"), host("ETH"));
    await reject(t, loader, "ETH");
    t.expect("last committed result", ["ETH: error offline"], last(t));
    await mounted.unmount();
  }),
);

check(
  "AR-2.a",
  "an old request that resolves last does not replace the current value",
  withLoader(async (t, loader, host) => {
    const mounted = await t.mount(describe("ETH"), host("ETH"));
    await mounted.rerender(describe("USDC"), host("USDC"));
    await resolve(t, loader, "USDC", "1.00");
    const mark = t.of("result").length;
    t.expect("last committed result after USDC resolves", ["USDC: success 1.00"], last(t));
    await resolve(t, loader, "ETH", "3200");
    t.expect("commits after the ETH request resolves", [], t.of("result").slice(mark));
    await mounted.unmount();
  }),
);

check(
  "AR-2.b",
  "an old request that resolves while the new one is pending is not reported",
  withLoader(async (t, loader, host) => {
    const mounted = await t.mount(describe("ETH"), host("ETH"));
    await mounted.rerender(describe("USDC"), host("USDC"));
    await resolve(t, loader, "ETH", "3200");
    t.expect("last committed result after ETH resolves", ["USDC: pending"], last(t));
    await resolve(t, loader, "USDC", "1.00");
    t.expect("last committed result after USDC resolves", ["USDC: success 1.00"], last(t));
    await mounted.unmount();
  }),
);

check(
  "AR-2.c",
  "an old request that rejects last does not replace the current value",
  withLoader(async (t, loader, host) => {
    const mounted = await t.mount(describe("ETH"), host("ETH"));
    await mounted.rerender(describe("USDC"), host("USDC"));
    await resolve(t, loader, "USDC", "1.00");
    const mark = t.of("result").length;
    await reject(t, loader, "ETH");
    t.expect("commits after the ETH request rejects", [], t.of("result").slice(mark));
    await mounted.unmount();
  }),
);

check(
  "AR-3.a",
  "new deps are pending once their render settles, even after the old request succeeded",
  withLoader(async (t, loader, host) => {
    const mounted = await t.mount(describe("ETH"), host("ETH"));
    await resolve(t, loader, "ETH", "3200");
    await mounted.rerender(describe("USDC"), host("USDC"));
    t.expect("last committed result after the change", ["USDC: pending"], last(t));
    await resolve(t, loader, "USDC", "1.00");
    t.expect("last committed result after USDC resolves", ["USDC: success 1.00"], last(t));
    await mounted.unmount();
  }),
);

check(
  "AR-4.a",
  "rerendering with the same deps keeps the result and does not call load",
  withLoader(async (t, loader, host) => {
    const mounted = await t.mount(describe("ETH"), host("ETH"));
    await resolve(t, loader, "ETH", "3200");
    const before = loader.calls("ETH");
    await mounted.rerender(describe("ETH", "x"), host("ETH", "x"));
    t.expect("last committed result", ["ETH: success 3200"], last(t));
    t.expect("new calls of load", ["0"], [String(loader.calls("ETH") - before)]);
    await mounted.unmount();
  }),
);
