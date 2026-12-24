// Adapter for fluxerapp/fluxer's useMergeRefs (fluxer_app/src/features/app/hooks/useMergeRefs.ts). It only changes the argument shape.
// This is a hook. The contract's checks call mergeRefs once per render of the same component, so calling it here keeps the rules of hooks.
import { useMergeRefs as local } from "./src/useMergeRefs.ts";

export const mergeRefs = (refs: readonly any[]): any => local([...refs]);
