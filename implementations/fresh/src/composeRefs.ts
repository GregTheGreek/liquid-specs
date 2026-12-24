// Team Fresh: written from contracts/merge-refs/SPEC.md (release 1.0.0) without
// looking at another implementation. The team prefers variadic arguments.
import type { Ref, RefCallback } from "react";

/**
 * Points every ref at the same element. Needs React 19: the returned callback
 * hands React a cleanup that releases each ref the way that ref expects.
 */
export function composeRefs<T>(...refs: Array<Ref<T> | null | undefined>): RefCallback<T> {
  return (node) => {
    const releases: Array<() => void> = [];
    for (const ref of refs) {
      if (ref == null) continue;
      if (typeof ref === "function") {
        const cleanup = ref(node);
        releases.push(typeof cleanup === "function" ? cleanup : () => ref(null));
      } else {
        ref.current = node;
        releases.push(() => {
          ref.current = null;
        });
      }
    }
    // Release in reverse order, like unwinding a stack. The contract leaves the order open.
    return () => {
      for (let i = releases.length - 1; i >= 0; i--) releases[i]();
    };
  };
}
