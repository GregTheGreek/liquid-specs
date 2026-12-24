// Adapter for omgovich/react-colorful (src/hooks/useEventCallback.ts). It only changes names and argument shape.
import { useEventCallback as local } from "./src/useEventCallback.ts";

export const useLatestCallback = (...args: any[]): any => (local as any)(...args);
