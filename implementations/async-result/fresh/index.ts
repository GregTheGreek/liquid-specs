// Written from contracts/async-result/SPEC.md alone: each result is tagged with the deps it was loaded for.
import { useEffect, useState, type DependencyList } from "react";

type Result<T> = { status: "pending" } | { status: "success"; value: T } | { status: "error"; error: unknown };

const same = (a: DependencyList, b: DependencyList) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

export function useAsyncResult<T>(load: () => Promise<T>, deps: DependencyList): Result<T> {
  const [state, setState] = useState<{ deps: DependencyList; result: Result<T> } | null>(null);
  useEffect(() => {
    let current = true;
    load().then(
      (value) => current && setState({ deps, result: { status: "success", value } }),
      (error) => current && setState({ deps, result: { status: "error", error } }),
    );
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state && same(state.deps, deps) ? state.result : { status: "pending" };
}
