// Independent check of the LS-4 failure, outside the contract harness: Solana
// wallet-adapter's real useLocalStorage file, no Strict Mode, a key that changes from
// one cluster to another, as a per-cluster WalletProvider localStorageKey would.
//
//   node scripts/fetch-wild.mjs solana-wallet-adapter
//   npx vitest run --root experiments/006-crypto/verify --environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { useLocalStorage } from "../../../implementations/local-storage-state/wild/solana-wallet-adapter/src/useLocalStorage.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test("switching the key copies the old wallet name over the new key's", async () => {
  localStorage.clear();
  localStorage.setItem("walletName:mainnet", JSON.stringify("Phantom"));
  localStorage.setItem("walletName:devnet", JSON.stringify("Solflare"));
  const seen: Array<string | null> = [];
  function Provider({ cluster }: { cluster: string }) {
    const [walletName] = useLocalStorage<string | null>(`walletName:${cluster}`, null);
    seen.push(walletName);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Provider, { cluster: "mainnet" })));
  await act(async () => root.render(createElement(Provider, { cluster: "devnet" })));
  await act(async () => root.unmount());
  console.log(`rendered: ${seen.join(", ")}; devnet now holds ${localStorage.getItem("walletName:devnet")}`);
  expect(seen.at(-1)).toBe("Phantom");
  expect(localStorage.getItem("walletName:devnet")).toBe('"Phantom"');
});
