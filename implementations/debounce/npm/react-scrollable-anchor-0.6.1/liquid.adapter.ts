// Adapter: the third `immediate` argument is left out, which keeps the trailing edge. Only the argument list changes.
import { debounce as original } from "./index.ts";
export const debounce = (fn: (...args: any[]) => void, wait: number) => original(fn, wait);
