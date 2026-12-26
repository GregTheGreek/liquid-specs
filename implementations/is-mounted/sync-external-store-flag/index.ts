// A plausible wrong implementation, and the shape of hydration hooks such as remix-utils
// useHydrated: a shared flag through useSyncExternalStore. Uniswap's useIsMounted carries a
// comment warning against exactly this. It returns true on a client root's first render.
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

export function useIsMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
