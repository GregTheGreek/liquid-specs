// Adapter: smooth-dnd's debounce takes a third `immediate` argument. Passing false keeps the
// trailing-edge behaviour the contract describes. Only the argument list changes.
import { debounce as original } from "./src/utils.ts";
export const debounce = (fn: (...args: any[]) => void, wait: number) => original(fn, wait, false);
