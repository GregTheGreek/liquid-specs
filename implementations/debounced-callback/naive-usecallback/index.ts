// A plausible broken implementation: a new timer closure whenever fn changes.
import { useCallback, useRef } from "react";

export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, wait: number) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const debounced = useCallback(
    (...args: A) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => fn(...args), wait);
    },
    [fn, wait],
  );
  return Object.assign(debounced, { cancel: () => clearTimeout(timer.current) });
}
