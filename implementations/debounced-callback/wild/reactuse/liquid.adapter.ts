// Adapter for siberiacancode/reactuse (packages/core/src/hooks/useDebounceCallback/useDebounceCallback.ts). It only changes names and argument shape.
import { useDebounceCallback as local } from "./src/useDebounceCallback.ts";

export const useDebouncedCallback = (...args: any[]): any => (local as any)(...args);
