// Adapter for floating-ui/floating-ui's useMergeRefs (packages/react/src/hooks/useMergeRefs.ts). It only changes the argument shape.
// This is a hook. The contract's checks call mergeRefs once per render of the same component, so calling it here keeps the rules of hooks.
import { useMergeRefs as local } from "./src/useMergeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local([...refs]);
