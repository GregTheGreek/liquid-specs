// Adapter for WordPress/gutenberg's default (packages/compose/src/hooks/use-merge-refs/index.ts). It only changes the argument shape.
// This is a hook. The contract's checks call mergeRefs once per render of the same component, so calling it here keeps the rules of hooks.
import local from "./src/index.ts";

export const mergeRefs = (refs: readonly any[]): any => local([...refs]);
