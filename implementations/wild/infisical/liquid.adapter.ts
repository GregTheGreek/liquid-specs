// Adapter for Infisical/infisical's composeRefs (frontend/src/components/v3/generic/DataGrid/compose-refs.ts). It only changes the argument shape.
import { composeRefs as local } from "./src/compose-refs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
