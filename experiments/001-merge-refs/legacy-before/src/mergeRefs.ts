// Team Legacy: copied from react-merge-refs 2.1.1 (MIT, Copyright (c) 2020 Greg Bergé)
// and changed locally:
// - logs attach and detach through refLog, labelled per call site;
// - when React 19 arrived, collects cleanups returned by callback refs and hands them to React.
import type { Ref, RefCallback, RefObject } from "react";
import { logRef } from "./refLog.ts";

export function mergeRefs<T>(refs: Array<Ref<T> | undefined | null>, label = "anonymous"): RefCallback<T> {
  return (value) => {
    logRef(label, value === null ? "detach" : "attach", refs.length);
    const cleanups: Array<() => void> = [];
    refs.forEach((ref) => {
      if (typeof ref === "function") {
        const cleanup = ref(value);
        if (typeof cleanup === "function") cleanups.push(cleanup);
      } else if (ref != null) {
        (ref as RefObject<T | null>).current = value;
      }
    });
    if (cleanups.length > 0) {
      return () => {
        logRef(label, "detach", refs.length);
        cleanups.forEach((cleanup) => cleanup());
      };
    }
  };
}
