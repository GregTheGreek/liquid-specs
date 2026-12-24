// Adapter for DefGuard/client's mergeRefs (new-ui/src/shared/utils/mergeRefs.ts). It only changes the argument shape.
import { mergeRefs as local } from "./src/mergeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local([...refs]);
