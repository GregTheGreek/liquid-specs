// Adapter for Uniswap/interface (apps/web/src/lib/hooks/useInterval.ts). It only changes argument shape: leading = false, as the heartbeat passes it.
import { useInterval as local } from "./src/useInterval.ts";

export const useInterval = (callback: () => void | Promise<void>, delay: number | null): void => local(callback, delay, false);
