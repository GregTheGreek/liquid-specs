// Team Legacy: copied from react-merge-refs 2.1.1 (MIT, Copyright (c) 2020 Greg Bergé)
// and changed locally:
// - logs attach and detach through refLog, labelled per call site;
// - when React 19 arrived, collects cleanups returned by callback refs and hands them to React;
// - releases every entry through that cleanup, since React then skips the null call (merge-refs 1.1.0, MR-5.b).
import type { Ref, RefCallback, RefObject } from "react";
import { logRef } from "./refLog.ts";

export function mergeRefs<T>(refs: Array<Ref<T> | undefined | null>, label = "anonymous"): RefCallback<T> {
  return (value) => {
    logRef(label, value === null ? "detach" : "attach", refs.length);
    const cleanups: Array<() => void> = [];
    refs.forEach((ref) => {
      if (typeof ref === "function") {
        const cleanup = ref(value);
        cleanups.push(typeof cleanup === "function" ? cleanup : () => ref(null));
      } else if (ref != null) {
        (ref as RefObject<T | null>).current = value;
        cleanups.push(() => {
          (ref as RefObject<T | null>).current = null;
        });
      }
    });
    return () => {
      logRef(label, "detach", refs.length);
      cleanups.forEach((cleanup) => cleanup());
    };
  };
}
