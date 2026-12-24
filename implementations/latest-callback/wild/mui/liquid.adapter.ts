// Adapter for mui/material-ui (packages/mui-utils/src/useEventCallback/useEventCallback.ts). It only changes names and argument shape.
import local from "./src/useEventCallback.ts";

export const useLatestCallback = (...args: any[]): any => (local as any)(...args);
