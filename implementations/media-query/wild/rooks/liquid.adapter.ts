// Adapter for imbhargav5/rooks (packages/rooks/src/hooks/useMediaMatch.ts). It only changes names and argument shape.
import { useMediaMatch as local } from "./src/useMediaMatch.ts";

export const useMediaQuery = (...args: any[]): any => (local as any)(...args);
