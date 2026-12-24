// Adapter for strapi/design-system (packages/primitives/src/hooks/useCallbackRef.ts). It only changes names and argument shape.
import { useCallbackRef as local } from "./src/useCallbackRef.ts";

export const useLatestCallback = (...args: any[]): any => (local as any)(...args);
