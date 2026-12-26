# Experiment 008: usePrevious in ConnectKit, Uniswap and CoW Swap

**Uniswap's two copies and CoW Swap's pass previous-render 1.0.0 (3/3). ConnectKit's fails 1/3.** One of its failures is by design, because it means "the previous different value". The other is a latent defect under its own meaning: a render that suspends moves its stored value, so the next commit reports a value that was never on screen.

## The name means two things

- **Previous committed render** (Uniswap, 46 call sites in the web app and packages; CoW Swap). Effects compare it with the current value to act once on a change, as in Uniswap's `if (prevChainId !== accountChainId) setActiveChainId(accountChainId)`.
- **Previous distinct value** (ConnectKit). Its modal keeps the last *different* page and depth across unrelated rerenders to choose a transition direction.

The contract specifies the first meaning, which is the common one and the one React's documentation describes. The SPEC names the second as a different contract. Its "Not this contract" section explains why: used for change detection, the second meaning reports the same change on every rerender.

## Results

| Code | Result | Verdict |
| --- | --- | --- |
| [Uniswap `usePrevious`](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/packages/utilities/src/react/hooks.ts) | 3/3 | Pass |
| [Uniswap `usePreviousWithLayoutEffect`](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/packages/utilities/src/react/usePreviousWithLayoutEffect.ts) | 3/3 | Pass |
| [CoW Swap `usePrevious`](https://github.com/cowprotocol/cowswap/blob/aae4c0b5114b/libs/common-hooks/src/usePrevious.ts) | 3/3 | Pass. Its first render returns the current value although its type says `T \| null`; the SPEC leaves the first render open |
| [ConnectKit `usePrevious`](https://github.com/family/connectkit/blob/f429347c6dac45656b05be1cd2561ff2da333653/packages/connectkit/src/hooks/usePrevious.tsx) | 1/3: PR-2.a, PR-3.a | PR-2.a is by design (different meaning). PR-3.a is a real but latent defect |
| Written from the SPEC | 3/3 | Control |
| Ref swapped during render | 1/3: PR-2.a, PR-3.a | Plausible wrong version; fails the same way as ConnectKit |

Outputs are in [runs/](runs/).

## ConnectKit counts a render that never committed

ConnectKit updates its ref during render. When a render suspends, React throws that render away, but the ref has already moved:

```
Contract previous-render, rule PR-3, check PR-3.a: a render that suspends does not count
  2. rerender: value="base"
  3. rerender: value="arbitrum", and the render suspends
  4. rerender: value="base", no longer suspending
Mismatch in the last commit:
  expected: render 4 (value base): previous base
  observed: render 4 (value base): previous arbitrum
```

Under ConnectKit's own meaning, the answer should be `mainnet`, the last different value that was on screen. `arbitrum` never was. ConnectKit itself uses no Suspense and no React transitions (its `useTransition` comes from react-transition-state), so its modal reaches this only if an app suspends or interrupts a render around it. This is the same render-time write that experiment 004 found in six latest-callback libraries.

## What the convention taught

- **A shared name needed a choice of meaning, again.** As with `useIsMounted` in experiment 007, one contract cannot serve both meanings. A previous-distinct contract would share PR-1 and PR-3 and replace PR-2. It is the next contract to write if ConnectKit's meaning matters.
- **The adapter passes ConnectKit's optional initial value** the way its callers do. The SPEC leaves the first render open, so this changes no outcome.
- **usehooks-ts 3.1.1 has no `usePrevious`,** so there is no upstream package control this time.

## Reproduce

```sh
node scripts/fetch-wild.mjs previous-render/
for d in implementations/previous-render/wild/*; do node scripts/verify.mjs $d; done
```
