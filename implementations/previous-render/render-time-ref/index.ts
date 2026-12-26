// A plausible wrong implementation: swaps the ref during render, so a render that never
// commits still moves it.
import { useRef } from "react";

export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<{ current: T | undefined; previous: T | undefined }>({ current: undefined, previous: undefined });
  if (!Object.is(ref.current.current, value)) {
    ref.current.previous = ref.current.current;
    ref.current.current = value;
  }
  return ref.current.previous;
}
