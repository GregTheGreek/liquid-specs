// Adapter for emilkowalski/vaul's composeRefs (src/use-composed-refs.ts). It only changes the argument shape.
import { composeRefs as local } from "./src/use-composed-refs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
