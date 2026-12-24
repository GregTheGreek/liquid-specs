// Adapter for omnigent-ai/omnigent's composeRefs (web/src/lib/composeRefs.ts). It only changes the argument shape.
import { composeRefs as local } from "./src/composeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
