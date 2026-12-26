// Adapter for Safe's useAsync (tx-builder copy; packages/utils has the same logic). [data, error, loading] renamed; clearData left at its default.
import useAsync from "./src/useAsync.ts";

export const useAsyncResult = (load: () => Promise<unknown>, deps: readonly unknown[]) => {
  const [data, error, loading] = useAsync(load, [...deps]);
  if (loading) return { status: "pending" as const };
  return error ? { status: "error" as const, error } : { status: "success" as const, value: data };
};
