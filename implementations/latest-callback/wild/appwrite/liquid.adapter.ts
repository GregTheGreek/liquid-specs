// Adapter for appwrite/appwrite (apps/console/src/hooks/use-event-callback.ts). It only changes names and argument shape.
import { useEventCallback as local } from "./src/use-event-callback.ts";

export const useLatestCallback = (...args: any[]): any => (local as any)(...args);
