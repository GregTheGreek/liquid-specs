// Translates the contract's mergeRefs(refs) to this team's composeRefs(...refs).
// Only the argument shape changes.
import type { Ref } from "react";
import { composeRefs } from "./src/composeRefs.ts";

export const mergeRefs = <T>(refs: ReadonlyArray<Ref<T> | null | undefined>) => composeRefs(...refs);
