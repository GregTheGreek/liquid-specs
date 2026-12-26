// Adapter: throttle-debounce takes (delay, callback). Only the argument order changes.
import { debounce as original } from "./index.ts";
export const debounce = (fn: (...args: any[]) => void, wait: number) => original(wait, fn);
