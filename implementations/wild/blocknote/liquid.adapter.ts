// Adapter for TypeCellOS/BlockNote's mergeRefs (packages/react/src/util/mergeRefs.ts). It only changes the argument shape.
import { mergeRefs as local } from "./src/mergeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local([...refs]);
