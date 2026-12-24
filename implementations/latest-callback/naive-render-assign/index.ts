// A plausible broken implementation: the common "assign the ref during render" pattern.
import { useCallback, useRef } from "react";

export function useLatestCallback<A extends unknown[], R>(fn: (...args: A) => R) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args: A) => ref.current(...args), []);
}
