// Adapter for mantinedev/mantine (packages/@mantine/hooks/src/use-debounced-callback/use-debounced-callback.ts). It only changes names and argument shape.
import { useDebouncedCallback as local } from "./src/use-debounced-callback.ts";

export const useDebouncedCallback = (...args: any[]): any => (local as any)(...args);
