// Adapter: sindresorhus/debounce names the operation clear(). Only the name changes.
import { debounce as original } from "./index.ts";
export const debounce = (fn: (...args: any[]) => void, wait: number) => {
  const debounced = original(fn, wait);
  return Object.assign(debounced, { cancel: debounced.clear });
};
