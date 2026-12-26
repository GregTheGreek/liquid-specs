# Experiment 009: useOnClickOutside in MetaMask, Metabase, Uniswap, SushiSwap, Argent X and Primer

**Three of seven public copies pass click-outside (10/10): Metabase, MetaMask's extension and Uniswap's web app. The other four fail, and each failure reproduces outside the harness. Primer Brand calls the handler twice for one tap. SushiSwap, Argent X and Uniswap's shared `packages/utilities` copy call it on every press while the ref holds no element. No caller found today sees a different result, because every affected handler is an idempotent close.**

## What callers rely on

Every call site read for this experiment closes something: `() => setOpen(false)`, `setQRFullScreen(false)`, `closeModal`, `setIsEditing(false); onCancel()`. Callers pass inline handlers, so the hook must use the latest one (OC-3). Menus and modals often render their element only while open, so the ref is often empty or swapped (OC-5, OC-6). On touch screens a tap is followed by compatibility mouse events, so a hook that listens to both `touchstart` and `mousedown` sees one tap twice (OC-1.b).

Two other jobs share the name and are named under "Not this contract" in the SPEC. One dismisses on any interaction, including keyboard focus leaving the element (`focusin`; Primer listens to it as well). The other is dismissal by React tree, where portalled content counts as inside. The contract is about presses and the DOM element `ref` holds.

## Results

| Code | Result | Verdict |
| --- | --- | --- |
| Written from the SPEC (`fresh`, `pointerdown`, capture phase) | 10/10 | Control |
| usehooks-ts 3.1.1 `useOnClickOutside` (`mousedown`) | 10/10 | Upstream control |
| Handler captured once per ref (`naive-stale-handler`) | 9/10: OC-3.a | Plausible wrong version; fails the intended rule |
| [Metabase `useOnClickOutside`](https://github.com/metabase/metabase/blob/8c4079576356df284b5e385f0e3a748e17a1dabc/frontend/src/metabase/common/hooks/use-on-click-outside.ts) | 10/10 | Pass |
| [MetaMask extension `useOnClickOutside`](https://github.com/MetaMask/metamask-extension/blob/ff6f1fdd765dff42975b9e877aac3b201332fd0c/ui/hooks/useClickOutside.ts) | 10/10 | Pass (adapter: options object, `active: true`) |
| [Uniswap web `useOnClickOutside`](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/apps/web/src/hooks/useOnClickOutside.ts) | 10/10 | Pass. Its bounding-rectangle fallback is never exercised, because happy-dom reports 0×0 rectangles |
| [Primer Brand `useOnClickOutside`](https://github.com/primer/brand/blob/d00ead5b08f6c54c9f47df8a4b1059f8bbfa9ff4/packages/react/src/hooks/useOnClickOutside.ts) | 9/10: OC-1.b | Real defect: one tap calls the handler twice. Reachable on every tap; every caller's handler is an idempotent close, so nothing visible happens |
| [SushiSwap `useOnClickOutside`](https://github.com/sushi-labs/sushiswap/blob/87d271775e1045ba62b39fbef2e8a4f352d4ca44/packages/hooks/src/use-on-click-outside.ts) | 8/10: OC-6.a, OC-6.b | Real defect under OC-6: a press with no element calls the handler. Its callers always render the element, so they cannot reach it |
| [Argent X `useOnClickOutside`](https://github.com/argentlabs/argent-x/blob/e3545daa417d6b60332b6112816d5e3b13c34358/packages/extension/src/ui/services/useOnClickOutside.ts) | 8/10: OC-6.a, OC-6.b | Same as SushiSwap: the same code, and both callers always render the element |
| [Uniswap `packages/utilities` `useOnClickOutside`](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/packages/utilities/src/react/hooks.ts) | 8/10: OC-6.a, OC-6.b | Same defect. Reachable from `RecentlyConnectedModal` on mobile web, where a reducer guard makes it a no-op |

The records pin 1.0.0. The 1.0.1 patch only rewords OC-1, and the Primer run under `--latest` gives the same result ([runs/primer-brand.latest.txt](runs/primer-brand.latest.txt)). All outputs are in [runs/](runs/).

## Primer Brand: one tap, two calls

Primer's hook listens to `mousedown`, `touchstart` and `focusin` on `document`. After a tap, the browser sends `touchstart` and then the compatibility `mousedown` to the same target, so the listener runs twice:

```
Contract click-outside, rule OC-1, check OC-1.b: a tap outside calls the handler once
  1. mount in <StrictMode>: <Host handler=A><div id="menu" ref><span id="menu-item"/></div>
  2. press 1: a tap on #page
Mismatch in calls:
  expected: handler A during press 1
  observed: handler A during press 1, handler A during press 1
```

[verify/tap-twice.test.ts](verify/tap-twice.test.ts) reproduces it with Primer's file, no Strict Mode and no harness: 2 calls for one tap, against 1 for usehooks-ts ([output](verify/output.txt)). Primer's three call sites, `ActionMenu` (`() => setShowMenu(false)`), `SubNav`'s `closeNarrowMenu` and `SubdomainNavBar`'s `handleClose`, all set state to `false`, so the second call changes nothing. A handler that toggles, tracks a dismissal or calls `onCancel` would run twice per tap. The defect depends on the browser sending compatibility mouse events, which every mainstream mobile browser does unless a touch listener calls `preventDefault()`. Primer registers its `touchstart` listener as passive, so it cannot suppress them itself.

## SushiSwap, Argent X, Uniswap utilities: no element, still a call

These three copies return early only when `node.current?.contains(target)` is true. With no element, that expression is `undefined`, so every press counts as outside:

```
Contract click-outside, rule OC-6, check OC-6.b: presses after the element is removed do not call the handler
  1. mount in <StrictMode>: <Host handler=A><div id="menu" ref><span id="menu-item"/></div>
  2. rerender: <Host handler=A>
  3. press 1: a mouse press on #page
  4. press 2: a tap on #page
Mismatch in calls:
  expected: (nothing)
  observed: handler A during press 1, handler A during press 2
```

[verify/no-element.test.ts](verify/no-element.test.ts) reproduces it with each real file, no Strict Mode and no harness. A component shaped like Uniswap's `RecentlyConnectedModal` renders nothing while closed and keeps passing its close handler. Each of the three copies calls the handler on both presses (one before the first open, one after closing). Metabase's copy, the control, calls it on neither ([output](verify/output.txt)).

Reachability:

- **Uniswap.** [`RecentlyConnectedModal`](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/apps/web/src/features/wallet/components/Web3Status/RecentlyConnectedModal.tsx) imports the utilities copy and passes `handler: onClose` unconditionally. On mobile web (`media.sm`) it returns `null` while closed. So every tap anywhere in the app dispatches `setCloseModal(RecentlyConnectedModal)`. The [reducer](https://github.com/Uniswap/interface/blob/675b2c959406a7b92ba025888fe19bd09c9b7dfe/apps/web/src/state/application/reducer.ts) clears `openModal` only when that modal is the open one, so another open modal is not closed. The effect is a no-op Redux dispatch per tap. The other utilities callers (`Coachmark`, `ContextMenu.web`) pass `handler: undefined` while closed, which avoids the problem.
- **SushiSwap.** The one live caller, the FAQ `SearchBox`, always renders the element. The landing-page caller is commented out.
- **Argent X.** Both callers, `QrCode` and `AccountEditName`, always render the element.

These copies could be read as a different meaning: with nothing attached, everything is outside. OC-6 is a rule because most copies (usehooks-ts, Metabase, MetaMask, Primer and Uniswap's own web copy) do not call, and because a call when nothing is open is what an `onCancel`-style handler would get wrong. No caller found relies on the other reading.

## Contract conflicts

No failure in public code was a contract conflict. One conflict turned up while re-reading the SPEC against the checks after 1.0.0. OC-1 said the call comes "before the press's last event has been dispatched", but the checks attribute a call to a press whenever it is recorded before the next press starts, inside the same `act()`. The SPEC text was stricter than the checks, so a hook that called the handler in a microtask would pass while breaking the text. 1.0.1 rewrites OC-1 to match the checks and lists the listener-or-microtask choice as left open. No check changed.

## What was awkward

- **The release table has no row for "SPEC text fixed to match the checks".** The patch row covers a check fixed to match the text, and "clearer wording" is a minor. 1.0.1 is a patch because no outcome changes. It could be argued to be a minor.
- **The verdicts did not fit three boxes.** The OC-6 failures are reproducible and break a rule, but each code base could claim "no element means everything is outside". They are reported as defects that no caller reaches today, along with that caveat.
- **The harness has no event helper.** The check file builds the mouse-press and tap sequences itself, which the task allows. A second contract about DOM events would want them in the harness.
- **happy-dom lays nothing out.** `getBoundingClientRect()` is always 0×0, so Uniswap web's rectangle fallback, its portal workaround, never runs. A rectangle-based hook that misjudged presses would pass here.
- **Adapters cast ref types.** Most copies type the ref as `RefObject<HTMLElement>` or `RefObject<HTMLDivElement>`, so the adapters cast the contract's `RefObject<Element | null>`. That is a type translation only.
- **`npm run typecheck` skips `wild/`,** so the adapters and these verify files were typechecked with a throwaway config instead.

## Reproduce

```sh
node scripts/fetch-wild.mjs click-outside/
for d in implementations/click-outside/{fresh,usehooks-ts-3.1.1,naive-stale-handler} implementations/click-outside/wild/*; do node scripts/verify.mjs $d; done
npx vitest run --root experiments/009-click-outside/verify --environment happy-dom
```
