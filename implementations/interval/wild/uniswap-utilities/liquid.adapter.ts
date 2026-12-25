// Adapter for Uniswap/interface's shared useInterval (packages/utilities/src/time/timing.ts), used by the mobile app's heartbeat. It only changes argument shape: immediateStart = false.
import { useInterval as local } from "./src/timing.ts";

export const useInterval = (callback: () => void, delay: number | null): void => local(callback, delay, false);
