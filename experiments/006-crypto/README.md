# Experiment 006: crypto frontends

**Two real bugs, both in code people ship.** Uniswap's web app `useInterval` keeps polling after the price heartbeat pauses or the page unmounts, if a refresh is still in flight at that moment. Each pause and resume during a refresh adds another loop. Solana wallet-adapter's exported `useLocalStorage` copies the old key's value over the new key's when the key changes. Everything else passed, or diverged only in code paths no current caller reaches.

This experiment pointed the toolset at the most used crypto wallet and trading frontends. It asked three things: which of their small dependencies and vendored helpers fit the contract model, whether the existing contracts apply, and whether new contracts written for the best candidates find anything in real code. Below are the survey, the results, the two bugs with independent reproductions, and what the run taught about the convention.

## Most of what these repos vendor is small hooks; few of their dependencies are

[survey.tsv](survey.tsv) lists, for wagmi, RainbowKit, ConnectKit, Solana wallet-adapter, web3-react, Reown AppKit and the Uniswap interface, the small dependencies and the vendored helpers that fit. An org-wide code search across 20 crypto GitHub organizations added MetaMask Mobile, Safe, Aave, thirdweb, CoW Swap, Base, Lido and Sushi.

- **The libraries pull in almost no small React dependencies.** wagmi depends on `use-sync-external-store` only, web3-react on zustand, and AppKit is Lit, not React. The fitting ones are measurement hooks: ConnectKit's `react-use-measure` and Uniswap's `use-resize-observer`.
- **Vendored hooks are everywhere:** intervals, persisted state, media queries, ref composition, latest-callback refs, `useIsMounted`, `usePrevious`. The Uniswap monorepo alone has two different `useInterval` copies.

Three new contracts cover the most promising helpers: [interval](../../contracts/interval/SPEC.md) for polling, [local-storage-state](../../contracts/local-storage-state/SPEC.md) for persisted wallet state, and [element-size](../../contracts/element-size/SPEC.md) for the two measurement dependencies. They were released together as 1.0.0 in commit 2d86264. The four existing contracts were reused unchanged.

## Results

| Code | Contract | Result | Verdict |
| --- | --- | --- | --- |
| Uniswap web `useInterval` (apps/web) | interval 1.0.0 | 5/8: IV-3.b, IV-4.b, IV-5.b | **Real bug**, reproduced outside the harness |
| Uniswap shared `useInterval` (packages/utilities, used by mobile) | interval 1.0.0 | 8/8 | Pass |
| MetaMask Mobile, CoW Swap, Base, Sushi `useInterval` | interval 1.0.0 | 8/8 each | Pass |
| Solana wallet-adapter `useLocalStorage` | local-storage-state 1.0.0 | 4/6: LS-4.a, LS-4.b | **Real bug** in an exported hook, reproduced outside the harness |
| CoW Swap `useLocalStorageState` | local-storage-state 1.0.0 | 4/6: LS-4.a, LS-4.b | Real divergence, latent: every caller uses a constant key |
| Lido reef-knot `useLocalStorage` | local-storage-state 1.0.0 | 3/6: LS-3.a, LS-4.a, LS-4.b | Real divergences, latent: constant keys, value-only updates |
| thirdweb dashboard `useLocalStorage` | local-storage-state 1.0.0 | 5/6: LS-3.a | **Wrong check for this code**: its setter only accepts values |
| Aave `useLocalStorageState` | local-storage-state 1.0.0 | 6/6 | Pass |
| `react-use-measure` 2.1.7 (ConnectKit) | element-size 1.0.0 | 4/4 | Pass |
| `use-resize-observer` 9.1.0 (Uniswap) | element-size 1.0.0 | 4/4 | Pass, on React 19 despite a React ≤18 peer range |
| Uniswap `composeRefs` | merge-refs 1.1.1 | 9/9 | Pass, including the React 19 cleanup cases |
| Uniswap `useEvent` | latest-callback 1.0.0 | 4/5: LC-4.a | Known pattern: writes the ref during render, like six libraries in experiment 004 |
| Uniswap `useMatchMedia`, Safe `useMediaQuery` | media-query 1.1.0 | 7/7 each | Pass, including MQ-5.b |
| Reown AppKit React Native `useDebounceCallback` | debounced-callback 1.0.0 | 7/7 | Pass |

The controls behave as each contract needs: a written-from-spec implementation and usehooks-ts 3.1.1 pass every new contract, and a plausible broken one fails. All outputs are in [runs/](runs/). Third-party sources are fetched at pinned commits by `node scripts/fetch-wild.mjs` and are not committed.

## Uniswap's web heartbeat leaks polling loops

[apps/web/src/lib/hooks/useInterval.ts](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/apps/web/src/lib/hooks/useInterval.ts) schedules each tick with `setTimeout` after awaiting the callback's promise. Its cleanup clears the current timeout, but a tick that is still awaiting a refresh does not know it was cleaned up. When the promise settles, it schedules the next tick anyway, on the old delay, forever.

The web app's [heartbeat](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/apps/web/src/lib/hooks/useHeartbeatCoordinator.ts) passes an async refresh and sets the delay to `null` while the tab is hidden, which is exactly IV-3.b:

```
Contract interval, rule IV-3, check IV-3.b: a null delay stops the calls even when a slow call settles afterwards
  1. mount in <StrictMode>: <Host callback=A delay=100>
  2. advance timers to 150 ms
  3. rerender: <Host callback=A delay=null>
  4. advance timers to 200 ms
  5. the first call's promise settles at 200 ms
  6. advance timers to 1000 ms
Mismatch in calls:
  expected: A at 100 ms
  observed: A at 100 ms, A at 300 ms, A at 400 ms, A at 500 ms, A at 600 ms, A at 700 ms, A at 800 ms, A at 900 ms, A at 1000 ms
```

[verify/uniswap-heartbeat.test.ts](verify/uniswap-heartbeat.test.ts) reproduces it without the harness: Uniswap's real file, real timers, no Strict Mode, driven like the heartbeat ([output](verify/output.txt)):

- Hiding the tab during a refresh: 4 ticks in the next 600 ms, where there should be none.
- Unmounting during a refresh: 4 ticks in the next 600 ms from a component that is gone.
- Three hide-and-show cycles during refreshes: 30.8 ticks per second, four times the rate of one loop.

A four-line repair, `stopped` set in the cleanup and checked before rescheduling (the three patches in [its tracking record](../../implementations/interval/wild/uniswap-interface-repaired/liquid.json)), passes 8/8. It keeps Uniswap's customizations: the leading call and waiting for the promise before the next tick. Uniswap's own three `useInterval` tests pass on both copies ([own-tests.sh](verify/own-tests.sh)). The mobile app's heartbeat uses the other copy, in `packages/utilities`, which uses `setInterval` and passes.

**Not verified:** a running Uniswap app. Whether each extra tick becomes a network request depends on the refresh functions the pages pass, which this experiment did not trace.

## wallet-adapter's useLocalStorage writes one key's value into another

[`useLocalStorage`](https://github.com/anza-xyz/wallet-adapter/blob/3663416165b9a1af734c451e588b40cacd7091c1/packages/core/react/src/useLocalStorage.ts) reads storage only in its `useState` initializer, and its write effect depends on `[value, key]`. When the key changes, the value stays the old key's, and the effect writes it under the new key:

```
Contract local-storage-state, rule LS-4, check LS-4.a
Mismatch in last committed value after the key change:
  expected: value: solflare
  observed: value: phantom
Mismatch in storage after the key change:
  expected: wallet-name:mainnet holds "phantom", wallet-name:devnet holds "solflare"
  observed: wallet-name:mainnet holds "phantom", wallet-name:devnet holds "phantom"
```

[verify/wallet-adapter-key-change.test.ts](verify/wallet-adapter-key-change.test.ts) reproduces it without Strict Mode or the harness. The hook is exported from `@solana/wallet-adapter-react`. `WalletProvider` uses it with its `localStorageKey` prop, so an app that keys the remembered wallet per cluster would see the last mainnet wallet copied over the devnet choice. A GitHub code search found one public caller with a changing key, blocosted/solidr (an invitation token per session). The impact there was not checked.

## Real bugs versus wrong checks

- **Real and reachable:** Uniswap web `useInterval` (the heartbeat passes async callbacks and toggles the delay) and wallet-adapter `useLocalStorage` (an exported hook, with a public caller that changes keys).
- **Real but latent:** CoW Swap and Lido show the old key's value after a key change, but don't write it, and every caller uses a constant key. Lido's updater reads a stale value when called twice in one event; its callers pass values. Uniswap's `useEvent` writes during render; this matters only for renders React discards.
- **Wrong check:** thirdweb's LS-3.a failure. Its setter's type accepts only a value, so the check passes something TypeScript forbids. The next release should let a record declare that the updater form is not offered, instead of failing.
- **Avoided by design:** CoW Swap and Aave's copy of use-local-storage-state deliberately write the initial value to storage on mount. A rule against that was drafted and dropped before the release, so the contract leaves it open.

## Most notable to the crypto community

1. **Uniswap's web heartbeat** can multiply its own polling: every hide-and-show during an in-flight refresh leaves one more loop behind, and none stop when the page unmounts. The repair is four lines, and the mobile app already uses a copy that is correct. This is the strongest story: one monorepo, two copies of the same helper, and only one of them correct, which is the divergence Liquid exists to catch.
2. **Solana wallet-adapter's exported `useLocalStorage`** silently overwrites stored state when its key changes. Its own test file never changes the key.
3. **The measurement dependencies are fine**, including `use-resize-observer` on React 19, whose peer range still says React 18. That is a small "contract evidence beats peer ranges" result.

## What the convention taught

- **Names don't identify contracts.** `useIsMounted` means three things across these repos: Uniswap's and ConnectKit's return a boolean that is false on the first render; RainbowKit's returns a getter. `usePrevious` means "previous render" in Uniswap and CoW but "previous distinct value" in ConnectKit. Rainbow's mobile `useInterval` is imperative. A contract has to be chosen by behaviour.
- **Adapters that choose an argument are a grey area.** Every `useInterval` with a `leading` or `immediate` flag got `false` from its adapter. That keeps the contract simple, but it also hides a development-only double leading call under Strict Mode in MetaMask, CoW and Sushi.
- **One npm `overrides` entry was needed** to install `use-resize-observer` next to React 19 in this repository, because of its peer range.
- **GPL code** (Uniswap, CoW, Safe) stays out of the repository. Uniswap's own test file is downloaded at run time by `own-tests.sh` for the same reason.
- **RainbowKit, wagmi, web3-react and AppKit** got no meaningful test: their small helpers either have no contract yet (`useIsMounted`, `useWindowSize`) or they have none to test.

## Reproduce

```sh
node scripts/fetch-wild.mjs                       # pinned third-party sources
node scripts/verify.mjs implementations/interval/wild/uniswap-interface
node scripts/verify.mjs implementations/local-storage-state/wild/solana-wallet-adapter
npx vitest run --root experiments/006-crypto/verify --environment happy-dom
bash experiments/006-crypto/verify/own-tests.sh   # needs network
```
