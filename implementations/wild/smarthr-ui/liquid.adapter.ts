// Adapter for kufu/smarthr-ui's useMergeRefs (packages/smarthr-ui/src/hooks/client/useMergeRefs/useMergeRefs.ts). It only changes the argument shape.
// This is a hook. The contract's checks call mergeRefs once per render of the same component, so calling it here keeps the rules of hooks.
import { useMergeRefs as local } from "./src/useMergeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local(...refs);
