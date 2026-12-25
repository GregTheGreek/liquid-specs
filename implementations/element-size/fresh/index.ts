// Written from contracts/element-size/SPEC.md alone: a React 19 callback ref that
// observes its element and returns a cleanup that disconnects.
import { useCallback, useState, type RefCallback } from "react";

type Size = { width: number | undefined; height: number | undefined };

export function useElementSize(): [RefCallback<Element>, Size] {
  const [size, setSize] = useState<Size>({ width: undefined, height: undefined });
  const ref = useCallback((element: Element | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((previous) => (previous.width === width && previous.height === height ? previous : { width, height }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}
