// A plausible broken implementation: observes every element it is given and never lets go.
import { useCallback, useState, type RefCallback } from "react";

type Size = { width: number | undefined; height: number | undefined };

export function useElementSize(): [RefCallback<Element>, Size] {
  const [size, setSize] = useState<Size>({ width: undefined, height: undefined });
  const ref = useCallback((element: Element | null) => {
    if (!element) return;
    new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height })).observe(element);
  }, []);
  return [ref, size];
}
