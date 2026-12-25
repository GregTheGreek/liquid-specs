// Adapter for cowprotocol/cowswap (libs/common-hooks/src/useInterval.ts). It only changes argument shape: leading = false.
import { useInterval as local } from "./src/useInterval.ts";

export const useInterval = (callback: () => void, delay: number | null): void => local(callback, delay, false);
