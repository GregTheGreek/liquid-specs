# Experiment 007: useIsMounted in RainbowKit, ConnectKit and Uniswap

**All four real copies pass is-mounted 1.0.0 (5/5), and so does the contract's hydration check.** The contract earns its keep by telling apart hooks that share a name. Three plausible wrong versions each fail a different rule, and RainbowKit's hook turns out to answer a different question from the usehooks-ts hook of the same name.

Experiment 006 found that `useIsMounted` means different things in different crypto repos. This experiment wrote one contract for the meaning those three repos rely on: false on the first render so hydration matches the server, then true. It checks whether each repo's copy keeps that promise.

## Results

| Code | Result | Notes |
| --- | --- | --- |
| [Uniswap interface](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/packages/utilities/src/react/useIsMounted.ts) | 5/5 | A lint rule (`prefer-use-is-mounted`) pushes hand-rolled copies to this one |
| [ConnectKit](https://github.com/family/connectkit/blob/f429347c6dac45656b05be1cd2561ff2da333653/packages/connectkit/src/hooks/useIsMounted.tsx) | 5/5 | Same shape as Uniswap's |
| [RainbowKit package](https://github.com/rainbow-me/rainbowkit/blob/03360ee924cfa6af13ff1d623b356bf5a170348e/packages/rainbowkit/src/hooks/useIsMounted.ts) | 5/5 | Returns a getter; the adapter calls it during render, as every caller does |
| [RainbowKit docs site](https://github.com/rainbow-me/rainbowkit/blob/03360ee924cfa6af13ff1d623b356bf5a170348e/site/lib/useIsMounted.ts) | 5/5 | An identical copy |
| Written from the SPEC | 5/5 | Control |
| `typeof window !== "undefined"` | 1/5: IM-1.a, IM-1.b, IM-1.c, IM-2.a | Fails hydration: React reports "Hydration failed because the server rendered text didn't match the client" |
| `useSyncExternalStore(subscribe, () => true, () => false)` | 2/5: IM-1.a, IM-1.b, IM-2.a | Hydrates cleanly but is `true` on a client root's first render. Uniswap's own copy has a comment warning against this shape |
| usehooks-ts 3.1.1 `useIsMounted`, called during render | 4/5: IM-2.a | A live getter: reading it never triggers the rerender to `true` |

Outputs are in [runs/](runs/).

## The checks cover more than Uniswap's own tests

Uniswap's [own test file](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/packages/utilities/src/react/useIsMounted.test.ts) has three tests, which match IM-1.a, IM-2.a and IM-3.a. It has no hydration test and no test for a component that mounts later, although the hook's doc comment promises both. ConnectKit and RainbowKit have no tests for theirs. IM-1.b and IM-1.c are the checks that would catch a refactor to the `useSyncExternalStore` or `typeof window` shapes.

## Same name, different answers

RainbowKit's hook returns `useCallback(() => isMounted, [isMounted])`, so its getter reports the state from the render that created it. Called after unmount, it still says `true`. usehooks-ts's getter reads a ref and says `false` ([verify/rainbowkit-getter.test.ts](verify/rainbowkit-getter.test.ts), [output](verify/output.txt)):

```
rainbowkit: mounted true, after unmount true; usehooks-ts: mounted true, after unmount false
```

This is not a RainbowKit bug: all four of its callers call the getter during render, where it behaves as a boolean. But a developer who sees `isMounted()` and reaches for it to guard an async wallet callback gets the wrong answer. The SPEC's "Not this contract" section names both other meanings, so the contract says which promise it makes.

## What the convention taught

- **The adapter for RainbowKit calls the getter.** That goes past "only translate names and arguments", but it calls the getter exactly as RainbowKit's own callers do. A rule for adapters should probably say "may call the result the way the code's callers do".
- **The harness only mounts with `createRoot`,** so the hydration check builds its own `hydrateRoot` and reuses `act` through `t.act`. Its failure report still prints the harness's `react-dom/client createRoot` environment line, which is wrong for that check. A second contract that hydrates would justify a `t.hydrate` in the harness.
- **The hydration check assumes the server markup** instead of rendering it with `react-dom/server`. That keeps it independent of server rendering, which the SPEC does not cover.

## Reproduce

```sh
node scripts/fetch-wild.mjs is-mounted/
for d in implementations/is-mounted/wild/*; do node scripts/verify.mjs $d; done
npx vitest run --root experiments/007-is-mounted/verify --environment happy-dom
```
