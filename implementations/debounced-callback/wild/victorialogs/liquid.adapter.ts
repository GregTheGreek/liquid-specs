// Adapter for VictoriaMetrics/VictoriaLogs (app/vmui/packages/vmui/src/hooks/useDebounceCallback.ts). It only changes names and argument shape.
import { useDebounceCallback as local } from "./src/useDebounceCallback.ts";

export const useDebouncedCallback = (...args: any[]): any => (local as any)(...args);
