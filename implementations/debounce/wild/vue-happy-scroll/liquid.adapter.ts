// Adapter: vue-happy-scroll's debounce takes a third `immediate` argument. Leaving it out keeps the
// trailing-edge behaviour the contract describes. Only the argument list changes.
import { debounce as original } from "./src/util.js";
export const debounce = (fn: (...args: any[]) => void, wait: number) => original(fn, wait);
