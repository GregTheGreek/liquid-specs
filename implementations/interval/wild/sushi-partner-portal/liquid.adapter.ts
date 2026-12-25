// Adapter for sushiswap/sushi-partner-portal (src/hooks/useInterval.ts). It only changes argument shape: leading = false.
import local from "./src/useInterval.ts";

export const useInterval = (callback: () => void, delay: number | null): void => local(callback, delay, false);
