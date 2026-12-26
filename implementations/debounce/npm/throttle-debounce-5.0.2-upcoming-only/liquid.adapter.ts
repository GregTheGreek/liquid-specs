// Adapter: throttle-debounce takes (delay, callback), and its cancel() turns the function
// off for good; cancel({ upcomingOnly: true }) is its documented way to discard only the
// pending call, which is what the contract calls cancel(). Only names and arguments change.
import { debounce as original } from "../throttle-debounce-5.0.2/index.ts";
export const debounce = (fn: (...args: any[]) => void, wait: number) => {
  const debounced = original(wait, fn);
  return Object.assign(function (this: unknown, ...args: any[]) {
    return debounced.apply(this, args);
  }, { cancel: () => debounced.cancel({ upcomingOnly: true }) });
};
