// Adapter: debounce-fn takes (fn, { wait }). Only the argument shape changes.
import { debounceFn } from "./index.ts";
export const debounce = (fn: (...args: any[]) => void, wait: number) => debounceFn(fn, { wait });
