// Adapter for XGHeaven/homebox (web/src/hooks.ts). It only changes names and argument shape.
import { useMediaQuery as local } from "./src/hooks.ts";

export const useMediaQuery = (...args: any[]): any => (local as any)(...args);
