// Adapter for ckeditor/ckeditor5-react's mergeRefs (src/utils/mergeRefs.ts). It only changes the argument shape.
import { mergeRefs as local } from "./src/mergeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
