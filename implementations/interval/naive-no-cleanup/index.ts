// A plausible broken implementation: starts an interval and never clears it.
import { useEffect } from "react";

export function useInterval(callback: () => void | Promise<void>, delay: number | null): void {
  useEffect(() => {
    if (delay === null) return;
    setInterval(callback, delay);
  }, [callback, delay]);
}
