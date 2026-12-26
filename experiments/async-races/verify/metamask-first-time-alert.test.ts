// Independent check of the AR-2 failure, outside the contract harness: MetaMask
// extension's real useAsync.ts, real timers, no Strict Mode, called the way
// useFirstTimeInteractionSendAlert calls it. The recipient changes from A, an address
// the sender has used before, to B, a new one, while A's lookup is still in flight.
//
//   node scripts/fetch-wild.mjs async-result/
//   npx vitest run --root experiments/async-races/verify --environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { useAsyncResult as extension } from "../../../implementations/async-result/wild/metamask-extension/src/useAsync.ts";
import { useAsyncResult as mobile } from "../../../implementations/async-result/wild/metamask-mobile/src/useAsyncResult.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// A was used before (not first time) but answers slowly; B is new and answers quickly.
const checkFirstTimeInteraction = async (to: string) => (to === "0xA" ? (await sleep(300), false) : (await sleep(50), true));

async function run(useAsyncResult: typeof extension) {
  const seen: string[] = [];
  function SendAlert({ to }: { to: string }) {
    const { value: isFirstTime } = useAsyncResult(() => checkFirstTimeInteraction(to), [to]);
    seen.push(`${to}: ${isFirstTime === true ? "first-time alert shown" : "no alert"}`);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(SendAlert, { to: "0xA" })));
  await act(async () => sleep(10));
  await act(async () => root.render(createElement(SendAlert, { to: "0xB" })));
  await act(async () => sleep(100));
  const afterB = seen.at(-1);
  await act(async () => sleep(400));
  await act(async () => root.unmount());
  return { afterB, final: seen.at(-1) };
}

test("extension: A's late answer removes the first-time alert for B", async () => {
  const r = await run(extension);
  console.log(`extension: after B's answer "${r.afterB}", after A's late answer "${r.final}"`);
  expect(r.afterB).toBe("0xB: first-time alert shown");
  expect(r.final).toBe("0xB: no alert");
});

test("control: the mobile copy keeps the alert", async () => {
  const r = await run(mobile as typeof extension);
  console.log(`mobile: after B's answer "${r.afterB}", after A's late answer "${r.final}"`);
  expect(r.final).toBe("0xB: first-time alert shown");
});
