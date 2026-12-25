// Written from contracts/interval/SPEC.md alone. Waits for a returned promise before
// scheduling the next call, which the SPEC leaves open, and stops for good on cleanup.
import { useEffect, useLayoutEffect, useRef } from "react";

export function useInterval(callback: () => void | Promise<void>, delay: number | null): void {
  const latest = useRef(callback);
  useLayoutEffect(() => {
    latest.current = callback;
  });

  useEffect(() => {
    if (delay === null) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      await latest.current();
      if (!stopped) timer = setTimeout(run, delay);
    };
    timer = setTimeout(run, delay);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [delay]);
}
