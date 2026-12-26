# Experiment: async races

**Two real bugs, both reproduced outside the harness.** MetaMask extension's `useAsyncResult` lets an older request's response replace the current one. In the send flow, that can remove the "first time interacting with this address" alert. Konva's published `use-image` (422k weekly downloads) can end up showing the previous URL's image for the current URL, and it never corrects itself. Every other fetch hook passed. Two image hooks keep reporting the old image's status after `src` changes, until the new image settles.

Earlier contracts barely touched out-of-order async results. This experiment wrote two contracts for them, each with a fake loader that the checks settle in any order. It ran them against published packages and public copies, including five from crypto frontends. Below are the results, the bugs, what was a wrong check, and what async races taught about the convention.

## Two contracts, settled by fake loaders

- [image-status 1.0.0](../../contracts/image-status/SPEC.md) (IS-1 to IS-4, 8 checks). A fake `HTMLImageElement` records every `src` and loads nothing until the check fires `load` or `error` for a URL. It also controls when `decode()` finishes, because konva's hook reports `loaded` only after decoding.
- [async-result 1.0.0](../../contracts/async-result/SPEC.md) (AR-1 to AR-4, 7 checks). Each call of `load` returns a promise that the check resolves or rejects by token (`ETH`, `USDC`).

Both leave one render open: the first commit with a new `src` or `deps`, before effects run. Every effect-based hook shows the old result for that one commit. The rules check the state once that render has settled, which separates a one-commit lag from a result that stays wrong.

Element-size retargeting, the other shortlist item, needed no new contract. ES-3.a in element-size 1.0.0 already delivers a measurement for the old element after the move. Mantine's `useElementSize`, which delays each measurement to the next animation frame, passes 4/4. Its code cancels the pending frame when the ref moves; no check exercises that frame directly.

## Results

| Code | Contract | Result | Verdict |
| --- | --- | --- | --- |
| [MetaMask extension `useAsyncResult`](https://github.com/MetaMask/metamask-extension/blob/ff6f1fdd765dff42975b9e877aac3b201332fd0c/ui/hooks/useAsync.ts) | async-result | 4/7: AR-2.a, AR-2.b, AR-2.c | **Real bug**, reproduced outside the harness. 30 call sites |
| [MetaMask Mobile `useAsyncResult`](https://github.com/MetaMask/metamask-mobile/blob/f2b2ad28312eaa2076b13f7a6cd120bdf9cebdfa/app/components/hooks/useAsyncResult.ts) | async-result | 7/7 | Pass. The same hook name; this copy has a `cancelled` flag |
| [Safe `useAsync`](https://github.com/safe-global/safe-wallet-monorepo/blob/e5ca31b738f75b8d5e65521cccad4d88975d8faa/apps/tx-builder/src/hooks/useAsync.ts) | async-result | 7/7 | Pass |
| react-use 17.6.1 `useAsync` | async-result | 7/7 | Pass. Keeps the old value while loading, which the SPEC allows |
| react-async-hook 4.0.0 `useAsync` | async-result | 7/7 | Pass |
| use-image 1.1.4 (konva) | image-status | 7/8: IS-2.c | **Real bug**, reproduced outside the harness, and worse than the check shows |
| @restart/hooks 0.6.2 `useImage` | image-status | 5/8: IS-2.c, IS-3.a, IS-3.b | Real divergence: the old image and old error stay until the new image settles |
| [Sui explorer `useImage`](https://github.com/MystenLabs/sui-explorer/blob/a3157f924dcc49e682899531fcbf794c63324095/apps/explorer/src/hooks/useImage.ts) | image-status | 5/8: IS-2.c, IS-3.a, IS-3.b | Real divergence, cosmetic: no loading state on a new NFT image |
| [ENS manager `useDecodedNftImage`](https://github.com/ensdomains/apps-monorepo/blob/c44d3024cec0d770b836ea2347c159209d48916b/apps/manager/src/features/migration/components/success/useNftArtworkLoading.ts) | image-status | 8/8 | Pass, including the first render: it derives the status during render |
| [Chakra UI v2 `useImage`](https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/image/use-image.ts) | image-status | 8/8 | Pass. adaptui, gilbarbara/components and agile-ui copy it |
| [rsuite `useImage`](https://github.com/rsuite/rsuite/blob/0e0d14e358b15c619844ec0a2fbf777bac532f7e/src/Avatar/useImage.ts) | image-status | 8/8 | Pass |
| [react-render-image `useImage`](https://github.com/jameslnewell/react-render-image/blob/3ee6b02e9a4e224edb4d0bd20ea4f73da5bd6d78/src/useImage.ts) | image-status | 8/8 | Pass |
| Mantine `useElementSize` | element-size 1.0.0 | 4/4 | Pass |
| Written from each SPEC | both | 8/8, 7/7 | Controls |
| No stale guard (resets, but accepts every response) | both | 6/8, 4/7 | Plausible wrong versions; they fail only IS-2 and AR-2 |

Outputs are in [runs/](runs/). Third-party sources are fetched at pinned commits by `node scripts/fetch-wild.mjs` and are not committed. MetaMask's two repositories are source-available but not open source, Safe is GPL-3.0, and react-render-image and the Sui explorer state no license.

## MetaMask's send flow can lose its first-time-interaction alert

The extension's `useAsyncResult` sets the result from every promise its `execute` starts, as long as the component is mounted. Nothing ties a response to the deps that started it:

```
Contract async-result, rule AR-2, check AR-2.a: an old request that resolves last does not replace the current value
  1. mount in <StrictMode>: <Host token=ETH>
  2. rerender: <Host token=USDC>
  3. the USDC request resolves with 1.00
  4. the ETH request resolves with 3200
Mismatch in commits after the ETH request resolves:
  expected: (nothing)
  observed: USDC: success 3200
```

Most of its 30 callers key the request to one confirmation, so their deps rarely change mid-request. [`useFirstTimeInteractionSendAlert`](https://github.com/MetaMask/metamask-extension/blob/ff6f1fdd765dff42975b9e877aac3b201332fd0c/ui/pages/confirmations/hooks/send/alerts/useFirstTimeInteractionSendAlert.tsx) is the exception. Its deps are the recipient the user is typing or pasting, and the alert it drives is a defence against address poisoning. [verify/metamask-first-time-alert.test.ts](verify/metamask-first-time-alert.test.ts) runs MetaMask's real file with real timers and no Strict Mode ([output](verify/output.txt)). The recipient changes from A, an address already used, to B, a new one, while A's lookup is slow:

```
extension: after B's answer "0xB: first-time alert shown", after A's late answer "0xB: no alert"
mobile:    after B's answer "0xB: first-time alert shown", after A's late answer "0xB: first-time alert shown"
```

The repair is the mobile copy's: a `cancelled` flag set in the effect's cleanup. **Not verified:** the running extension, and how often `checkFirstTimeInteraction` for one address can answer after the next address's lookup.

## Konva's use-image can show the previous image for good

`use-image` waits for `img.decode()` before it reports `loaded`. Its cleanup removes the `load` listener, but a decode that has already started still runs its `.finally`, which stores the old image and status. IS-2.c catches this when the old decode finishes while the new image is pending. [verify/konva-use-image.test.ts](verify/konva-use-image.test.ts) runs the published package with data URLs that happy-dom loads for real. It stubs only `decode()`, so the 1×1 image A decodes more slowly than the 2×1 image B, as a larger image does in a browser:

```
renders: A: loading -, B: loading -, B: loaded 2×1, B: loaded 1×1
```

The hook shows B's image, then replaces it with A's for good. A Konva canvas would draw the previous URL's image. **The contract cannot see this ordering:** the status is `loaded` before and after, and image-status checks only the status. A check would need the image itself, which Chakra, rsuite and most others do not return.

## Real bugs versus wrong checks

- **Real and reachable:** MetaMask extension `useAsyncResult` (a send-flow alert keyed to user input) and use-image 1.1.4 (any canvas that switches URLs).
- **Real divergences:** @restart/hooks keeps returning the previous `{ image, error }` until the new image settles. For a canvas that is arguably keep-previous, but a failed image's error is still reported for the next URL. The Sui explorer shows no loading state, and keeps the failed state, until a new NFT image settles.
- **Wrong check, fixed before the release:** IS-2.c first reported @restart/hooks' failure as a decode race, although it never calls `decode()`. The check now also asserts the status right after the `src` change, so the report names the real cause.
- **Wrong setup, not wrong checks:** rsuite first failed IS-1.b because my fetch patch replaced its internal `useEventCallback` with an identity stub, which crashed when no `onError` was passed. rsuite's hook returns a stable no-op in that case, and with that stub rsuite passes 8/8. The from-spec async control first failed AR-3.a because it switched requests in an effect without rerendering. The check was right.

## What async races taught about the convention

- **The rule has to say when a result counts.** Every effect-based hook shows the old result for one commit after the input changes. A rule that said "never" would fail them all and demand state derived during render, which only ENS and the from-spec controls do. Both SPECs leave that commit open and check the settled state. This is the async counterpart of experiment 004's render-time-write question.
- **Fake loaders need to control every await in the path, not just the request.** `decode()` was the second await in konva's hook, and the bug lived there. A check that settled only `load` and `error` passed konva. Before writing such checks, read the code for every await between the input and the state update.
- **The observable decides what a contract can catch.** Status-only checks found the decode race in one ordering but not the worse one, which shows the wrong image as `loaded`. A record should be able to declare that its hook also returns the loaded resource, so the checks can compare it, much like the declaration experiment 006 wanted for the updater form.
- **Same name, different guarantees, again.** MetaMask's extension and mobile apps both export `useAsyncResult`. Only the mobile copy guards against stale responses, as with Uniswap's two `useInterval` copies in experiment 006.
- **Fetch-latest is well solved upstream.** react-use, react-async-hook, Safe and MetaMask Mobile all pass. The bug appears in a hand-written copy built from a manual `execute` callback, where the stale guard has no natural place to live.
- **Adapters for status-shaped hooks choose a mapping.** @restart/hooks has no status, so its adapter derives one from `{ image, error }`. Patches that stub a sibling import, as for Sui's moderation query and rsuite's internals, are setup the convention does not yet describe. The rsuite mistake shows they can create false failures.

## Changes outside this directory

No harness, verifier or shared config changes. The experiment added the two contracts, their controls under `implementations/image-status/` and `implementations/async-result/`, public-copy records under their `wild/` directories, and a Mantine record under `implementations/element-size/wild/mantine`. The published packages install into [verify/](verify/) with their own `package.json` and `.npmrc` (`legacy-peer-deps`), so React comes from the repository root and the root lockfile is unchanged. The root README's contract and experiment lists are not updated, to avoid conflicts with parallel experiments.

## Reproduce

```sh
node scripts/fetch-wild.mjs image-status/ && node scripts/fetch-wild.mjs async-result/ && node scripts/fetch-wild.mjs element-size/wild/mantine
(cd experiments/async-races/verify && npm ci)
for d in implementations/{image-status,async-result}/* implementations/{image-status,async-result}/wild/* experiments/async-races/verify/packages/*; do
  [ -f $d/liquid.json ] && node scripts/verify.mjs $d
done
npx vitest run --root experiments/async-races/verify --environment happy-dom
```
