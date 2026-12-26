// Adapter for MetaMask Mobile useAsyncResult: { pending, value, error } renamed.
import { useAsyncResult as local } from "./src/useAsyncResult.ts";

export const useAsyncResult = (load: () => Promise<unknown>, deps: readonly unknown[]) => {
  const r = local(load, [...deps]);
  if (r.pending) return { status: "pending" as const };
  return r.error ? { status: "error" as const, error: r.error } : { status: "success" as const, value: r.value };
};
