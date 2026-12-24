// Adapter for aymericzip/intlayer's composeRefs (packages/@intlayer/design-system/src/utils/composeRefs.ts). It only changes the argument shape.
import { composeRefs as local } from "./src/composeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
