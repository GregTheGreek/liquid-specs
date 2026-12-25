// Adapter for MetaMask/metamask-mobile (app/components/hooks/useInterval.ts). It only changes argument shape: an options object, immediate = false.
import local from "./src/useInterval.ts";

export const useInterval = (callback: () => void, delay: number | null): void => local(callback, { delay, immediate: false });
