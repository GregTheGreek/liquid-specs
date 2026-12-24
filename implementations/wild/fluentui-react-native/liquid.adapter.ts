// Adapter for microsoft/fluentui-react-native's composeRefs (packages/agentic/components/src/common/composeRefs.ts). It only changes the argument shape.
import { composeRefs as local } from "./src/composeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
