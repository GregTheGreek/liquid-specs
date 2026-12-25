// Adapter for reown-com/appkit-react-native's useDebounceCallback (packages/appkit/src/hooks/useDebounceCallback.ts). It only changes the argument and return shape: an options object in, { debouncedCallback, abort } out.
import { useDebounceCallback as local } from "./src/useDebounceCallback.ts";

export const useDebouncedCallback = (fn: (...args: any[]) => void, wait: number): any => {
  const { debouncedCallback, abort } = local({ callback: fn, delay: wait });
  return Object.assign((arg?: unknown) => debouncedCallback(arg), { cancel: abort });
};
