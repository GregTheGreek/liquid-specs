// Adapter for cloudscape-design/components (src/internal/hooks/use-debounce-callback/index.ts). It only changes names and argument shape.
import { useDebounceCallback as local } from "./src/index.ts";

export const useDebouncedCallback = (...args: any[]): any => (local as any)(...args);
