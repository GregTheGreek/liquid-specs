// A plausible broken implementation: sets pending on change, but every response lands, in arrival order.
import { useEffect, useState, type DependencyList } from "react";

type Result<T> = { status: "pending" } | { status: "success"; value: T } | { status: "error"; error: unknown };

export function useAsyncResult<T>(load: () => Promise<T>, deps: DependencyList): Result<T> {
  const [result, setResult] = useState<Result<T>>({ status: "pending" });
  useEffect(() => {
    setResult({ status: "pending" });
    load().then(
      (value) => setResult({ status: "success", value }),
      (error) => setResult({ status: "error", error }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return result;
}
