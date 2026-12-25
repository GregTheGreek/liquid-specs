// Adapter for Uniswap/interface's composeRefs (packages/utilities/src/react/composeRefs.ts). It only changes the argument shape.
import { composeRefs as local } from "./src/composeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
