// Translates the contract's mergeRefs(refs) to this app's useForkRef(...refs).
import { useForkRef } from "./src/useForkRef.ts";

export const mergeRefs = (refs: readonly any[]): any => useForkRef(...refs);
