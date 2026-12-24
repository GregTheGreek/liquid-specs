// Adapter for react-restart/hooks (src/useEventCallback.ts). It only changes names and argument shape.
import local from "./src/useEventCallback.ts";

export const useLatestCallback = (...args: any[]): any => (local as any)(...args);
