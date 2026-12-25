// Adapter for Uniswap/interface's useEvent (packages/utilities/src/react/hooks.ts). It only changes the name.
import { useEvent as local } from "./src/hooks.ts";

export const useLatestCallback = (...args: any[]): any => (local as any)(...args);
