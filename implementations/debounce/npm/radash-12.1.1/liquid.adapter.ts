// Adapter: radash takes ({ delay }, func). Only the argument shape changes.
import { debounce as original } from "./index.ts";
export const debounce = (fn: (...args: any[]) => void, wait: number) => original({ delay: wait }, fn);
