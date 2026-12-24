// Adapter for radix-ui/primitives (packages/react/use-callback-ref/src/use-callback-ref.tsx). It only changes names and argument shape.
import { useCallbackRef as local } from "./src/use-callback-ref.tsx";

export const useLatestCallback = (...args: any[]): any => (local as any)(...args);
