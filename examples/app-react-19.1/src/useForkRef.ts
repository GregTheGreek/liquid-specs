// The app's own ref helper: a memoized hook, written in the app's style.
import { useMemo, type Ref, type RefCallback } from "react";

export function useForkRef<T>(...refs: Array<Ref<T> | undefined>): RefCallback<T> {
  return useMemo(
    () => (node: T | null) => {
      let hasCleanup = false;
      const cleanups = refs.map((ref) => {
        if (typeof ref === "function") {
          const cleanup = ref(node);
          if (typeof cleanup === "function") hasCleanup = true;
          return cleanup;
        }
        if (ref) ref.current = node;
        return undefined;
      });
      if (!hasCleanup) return undefined;
      return () => {
        cleanups.forEach((cleanup, i) => {
          const ref = refs[i];
          if (typeof cleanup === "function") cleanup();
          else if (typeof ref === "function") ref(null);
          else if (ref) ref.current = null;
        });
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    refs,
  );
}
